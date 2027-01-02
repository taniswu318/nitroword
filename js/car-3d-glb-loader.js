/**
 * car-3d-glb-loader.js — 通用 GLB 展车懒加载、自动缩放贴地与四轮独立拆分模块
 *
 * 统一处理 flow：
 *   1. 使用 GLTFLoader 加载成品 GLB，控制台打印完整节点树、原始 Box3 与归一化 Box3。
 *   2. 自动归一化缩放至展厅统一车长（默认 4.72m），对齐车头朝向（+X），将 box.min.y 精确贴合 y = 0。
 *   3. 优先按常见节点名匹配四个车轮节点；针对按材质合并的 Sketchfab GLB，按指定轮毂材质
 *      （rimMaterialName）四象限几何中心精确拆分四组旋转轮组，旋转中心校正至 (0,0,0) 并保持卡钳静止。
 *   4. 保留原厂贴图与材质，开启阴影并按材质规则微调 envMapIntensity 融合 RoomEnvironment。
 *   5. 挂载兼容「氮气尾焰」「车轮飞驰」等通用开关的双层等离子尾焰组与 PointLight。
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DEFAULT_TARGET_LENGTH = 4.72;

// 全车队模型已换为 meshopt 几何压缩 + 高质量 WebP 贴图版（同名覆盖上传）。
// 模型 URL 带缓存版本，避免浏览器继续用覆盖前的旧模型缓存；
// 今后再批量覆盖模型文件时递增此版本即可。
export const MODEL_CACHE_VERSION = 'meshopt-hq1';
// 单车模型覆盖更新时只递增该车缓存号，避免全车队重新下载。
// RTR uvfix2：从 livery01 原几何重建，修复拉花 UV 拖影（旧版减面 weld 损坏 UV 接缝）。
const MODEL_CACHE_OVERRIDES = { 'ford_mustang_rtr_spec_5-fd.glb': 'rtr-uvfix2', 'koenigsegg_jesko_absolut.glb': 'jesko-absolut-wheel2' };
export function modelUrlWithCacheVersion(url) {
  if (!url || !/\.glb($|\?)/i.test(url) || /[?&]v=/.test(url)) return url;
  const file = url.split('/').pop().split('?')[0];
  const v = MODEL_CACHE_OVERRIDES[file] || MODEL_CACHE_VERSION;
  return `${url}${url.includes('?') ? '&' : '?'}v=${v}`;
}

// meshopt 解码器（29KB）单例懒加载：所有 GLB 统一启用，
// 未压缩模型不受影响，压缩模型（EXT_meshopt_compression）可直接加载。
let meshoptDecoderPromise = null;
export async function attachMeshoptDecoder(loader) {
  if (!meshoptDecoderPromise) {
    meshoptDecoderPromise = import('./vendor/meshopt_decoder.mjs')
      .then(async ({ MeshoptDecoder }) => {
        await MeshoptDecoder.ready;
        return MeshoptDecoder;
      });
  }
  loader.setMeshoptDecoder(await meshoptDecoderPromise);
  return loader;
}

/**
 * 只统计可见网格的包围盒。Box3.setFromObject 不看 visible：模型自带
 * 辉光条（lights_position）等被隐藏的非车体件若伸出车身，会把归一化
 * 车长算大、真车身压小且偏心（Furai/Apollo/LaFerrari 实测可见车长
 * 只有 3.74–3.97m，其余车 4.72m，儿子反馈三辆明显偏小）。
 */
function visibleBox3(root, precise = false) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    let p = obj;
    while (p) { if (!p.visible) return; p = p.parent; }
    if (!precise) { box.expandByObject(obj); return; }
    // 精确顶点包围盒：expandByObject 用几何 AABB 八角变换，旋转+非均匀/
    // 负缩放节点（如狂野飙车系 RTR）会把包围盒撑大数倍，导致车偏小、
    // 悬空离地、尾焰锚点相对车身漂移。逐顶点变换才是真尺寸。
    const pos = obj.geometry?.attributes?.position;
    if (!pos) { box.expandByObject(obj); return; }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      box.expandByPoint(v);
    }
  });
  return box;
}

/**
 * 灯组黑底贴图加色混合（Unity Particle Additive 等价）：个别模型灯组
 * 贴图是 RGB 无 alpha、黑底灯带（Battista Material.003、LaFerrari
 * Material.006）。近黑 discard 阈值边缘会留黑边；改 AdditiveBlending
 * 后黑色像素相加为零天然透明、灯体颜色直接叠加，无阈值无黑边。
 * 用 emissiveMap 承载贴图使灯体不受光照压暗，diffuse 置黑避免双重叠加。
 */
function applyAdditiveGlow(material, threshold = 0.22) {
  if (material.map && 'emissiveMap' in material) {
    material.emissiveMap = material.map;
    material.emissive?.setRGB(1, 1, 1);
    material.emissiveIntensity = 1.15;
    material.color?.setRGB(0, 0, 0);
    material.map = null;
  }
  // 软阈值扣除贴图暗灰底（辉光面雾感），灯体颜色线性保留、无硬边
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       totalEmissiveRadiance = max(totalEmissiveRadiance - vec3(${threshold.toFixed(3)}), vec3(0.0)) * ${(1.3 / Math.max(0.3, 1 - threshold)).toFixed(3)};`
    );
  };
  material.customProgramCacheKey = () => `nw-additive-glow-${threshold}`;
  if ('metalness' in material) material.metalness = 0;
  if ('roughness' in material) material.roughness = 1;
  material.envMapIntensity = 0;
  material.transparent = true;
  material.blending = THREE.AdditiveBlending;
  material.depthWrite = false;
  material.side = THREE.DoubleSide;
  material.needsUpdate = true;
}


/* ------------------------------------------------------------------ */
/* 损坏贴图剔除：部分 Sketchfab 导出/减面 GLB 内含空贴图（全零字节）、 */
/* PNG CRC 损坏或截断 JPEG，GLTFLoader 会逐张 console.error 且材质    */
/* 贴图失效。加载前校验内嵌图片完整性，把引用损坏贴图的材质字段摘掉， */
/* 视觉与失效状态一致但零报错；完好模型原样 parse。                    */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes, start, end) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function isImageIntact(bytes, start, length, mimeType) {
  const end = start + length;
  if (length < 8) return false;
  // PNG：逐 chunk 校验 CRC 且必须有 IEND
  if (bytes[start] === 0x89 && bytes[start + 1] === 0x50) {
    let p = start + 8;
    let seenIend = false;
    while (p + 8 <= end) {
      const chunkLen = (bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3];
      if (chunkLen < 0 || p + 12 + chunkLen > end) return false;
      const stored = ((bytes[p + 8 + chunkLen] << 24) | (bytes[p + 9 + chunkLen] << 16)
        | (bytes[p + 10 + chunkLen] << 8) | bytes[p + 11 + chunkLen]) >>> 0;
      if (crc32(bytes, p + 4, p + 8 + chunkLen) !== stored) return false;
      if (bytes[p + 4] === 0x49 && bytes[p + 5] === 0x45) seenIend = true; // IEND
      p += 12 + chunkLen;
    }
    return seenIend;
  }
  // JPEG：必须以 EOI (FF D9) 结尾
  if (bytes[start] === 0xff && bytes[start + 1] === 0xd8) {
    return bytes[end - 2] === 0xff && bytes[end - 1] === 0xd9;
  }
  // 声明为 PNG/JPEG 却无对应魔数（如全零字节）即损坏；KTX2/WebP 不校验
  if (mimeType === 'image/png' || mimeType === 'image/jpeg') return false;
  return true;
}

// GLB 下载健壮性：模型 3–13MB，GitHub Pages 跨境网络易抖动/截断，
/* 旧实现 fetch 一次失败（或截断后 parse 失败）就直接报「加载失败」。
   现在：最多 3 次重试（退避 0.8s/2s，重试强制绕缓存）、单次 60s 超时、
   校验 HTTP 状态与 Content-Length 截断、全局最多 2 个 GLB 并发下载
   （快速切车时排队，避免带宽互抢全部超时）。 */
let glbFetchActive = 0;
const glbFetchQueue = [];
function acquireGlbSlot() {
  if (glbFetchActive < 2) { glbFetchActive++; return Promise.resolve(); }
  return new Promise((resolve) => glbFetchQueue.push(resolve));
}
function releaseGlbSlot() {
  const next = glbFetchQueue.shift();
  if (next) next(); else glbFetchActive--;
}
async function fetchGlbBuffer(url, logTag) {
  await acquireGlbSlot();
  try {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 60000);
        const res = await fetch(modelUrlWithCacheVersion(url), {
          signal: ctrl.signal,
          // 首试 no-cache 强制向服务器校验（ETag 未变走 304 不重下），
          // 保证同名覆盖上传的压缩模型不会被旧缓存挡住；重试绕缓存。
          cache: attempt === 0 ? 'no-cache' : 'reload',
        }).finally(() => clearTimeout(timer));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const declared = Number(res.headers.get('content-length') || 0);
        if (declared && buf.byteLength < declared) {
          throw new Error(`truncated ${buf.byteLength}/${declared}`);
        }
        if (buf.byteLength < 20) throw new Error('empty GLB');
        return buf;
      } catch (err) {
        lastErr = err;
        console.warn(`${logTag} GLB fetch attempt ${attempt + 1}/3 failed:`, err?.message || err);
        if (attempt < 2) await new Promise((r) => setTimeout(r, attempt === 0 ? 800 : 2000));
      }
    }
    throw lastErr;
  } finally {
    releaseGlbSlot();
  }
}

async function loadGltfSanitized(loader, url, logTag) {
  try {
    const buf = await fetchGlbBuffer(url, logTag);
    const view = new DataView(buf);
    if (buf.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) {
      return loader.parseAsync(buf, '');
    }
    const jsonLen = view.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
    const binStart = 20 + jsonLen + 8;
    const bytes = new Uint8Array(buf);
    const badTextures = new Set();
    (json.textures || []).forEach((tex, i) => {
      const img = (json.images || [])[tex.source];
      if (!img || img.bufferView === undefined) return;
      const bv = json.bufferViews[img.bufferView];
      const start = binStart + (bv.byteOffset || 0);
      if (!isImageIntact(bytes, start, bv.byteLength, img.mimeType)) badTextures.add(i);
    });
    if (!badTextures.size) return loader.parseAsync(buf, '');
    // 通用兜底：baseColor 贴图被剔除且材质无 baseColorFactor 时默认纯白
    // （白胎/白件事故源头），按材质名给合理底色；完好版重传后自动恢复贴图。
    const fallbackFactor = (name) => {
      const n = (name || '').toLowerCase();
      if (/tire|tyre/.test(n)) return [0.035, 0.035, 0.035, 1];
      if (/carbon|black|interior|misc|skin|grille|diffuser/.test(n)) return [0.12, 0.12, 0.12, 1];
      if (/wheel|rim|brake|brembo|calliper|caliper/.test(n)) return [0.25, 0.25, 0.27, 1];
      if (/light|lamp|glass/.test(n)) return [0.75, 0.78, 0.82, 1];
      return [0.45, 0.45, 0.47, 1];
    };
    for (const mat of json.materials || []) {
      const pbr = mat.pbrMetallicRoughness;
      if (pbr?.baseColorTexture && badTextures.has(pbr.baseColorTexture.index)
        && !pbr.baseColorFactor) {
        pbr.baseColorFactor = fallbackFactor(mat.name);
      }
    }
    const strip = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      for (const [key, value] of Object.entries(obj)) {
        if (value && typeof value === 'object' && badTextures.has(value.index)
          && key.toLowerCase().includes('texture')) {
          delete obj[key];
        } else {
          strip(value);
        }
      }
    };
    for (const mat of json.materials || []) strip(mat);
    console.log(`${logTag} Stripped ${badTextures.size} corrupt texture(s):`, [...badTextures]);
    const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
    const jsonPadded = Math.ceil(jsonBytes.length / 4) * 4;
    const binLen = buf.byteLength - binStart;
    const out = new ArrayBuffer(20 + jsonPadded + 8 + binLen);
    const outView = new DataView(out);
    const outBytes = new Uint8Array(out);
    outView.setUint32(0, 0x46546c67, true);
    outView.setUint32(4, 2, true);
    outView.setUint32(8, out.byteLength, true);
    outView.setUint32(12, jsonPadded, true);
    outView.setUint32(16, 0x4e4f534a, true); // JSON
    outBytes.fill(0x20, 20, 20 + jsonPadded);
    outBytes.set(jsonBytes, 20);
    outView.setUint32(20 + jsonPadded, binLen, true);
    outView.setUint32(24 + jsonPadded, 0x004e4942, true); // BIN\0
    outBytes.set(bytes.subarray(binStart), 28 + jsonPadded);
    return loader.parseAsync(out, '');
  } catch (err) {
    console.warn(`${logTag} Sanitized load failed, falling back:`, err);
    const buf = await fetchGlbBuffer(url, logTag);
    return loader.parseAsync(buf, '');
  }
}

function getMaterialName(material) {
  if (!material) return '';
  if (Array.isArray(material)) return material.map((m) => m?.name || '').join(',');
  return material.name || '';
}

function formatVec3(v) {
  return `(${v.x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})`;
}

function logNodeTree(logTag, root) {
  const lines = [];
  const walk = (node, depth = 0) => {
    const indent = '  '.repeat(depth);
    let line = `${indent}- ${node.name || '(unnamed)'} [${node.type}]`;
    if (node.isMesh) {
      const matName = getMaterialName(node.material) || 'none';
      const verts = node.geometry?.attributes?.position?.count ?? 0;
      line += ` mat=${matName} verts=${verts}`;
    }
    lines.push(line);
    for (const child of node.children) {
      walk(child, depth + 1);
    }
  };
  walk(root, 0);
  console.log(`${logTag} Node Tree (${lines.length} nodes):\n${lines.join('\n')}`);
}

function logBox3(logTag, label, box) {
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  console.log(
    `${logTag} ${label}: min=${formatVec3(box.min)} max=${formatVec3(box.max)} size=${formatVec3(size)} center=${formatVec3(center)}`
  );
  return { size, center };
}

function findNamedWheelNodes(root) {
  const wheelCandidates = [];
  const pattern = /(wheel|tire|tyre|rim)[_\-\s]*(fl|fr|rl|rr|front_left|front_right|rear_left|rear_right)/i;
  root.traverse((obj) => {
    if (obj.name && pattern.test(obj.name)) {
      wheelCandidates.push(obj);
    }
  });
  return wheelCandidates.length === 4 ? wheelCandidates : null;
}

function splitMeshTrianglesToWheels(mesh, carRootInvMatrix, wheelSpecs, mode, staticUvRule = null) {
  const srcGeo = mesh.geometry;
  const posAttr = srcGeo.attributes.position;
  const normAttr = srcGeo.attributes.normal;
  const uvAttr = srcGeo.attributes.uv;
  const indexAttr = srcGeo.index;

  const meshToRoot = new THREE.Matrix4().multiplyMatrices(carRootInvMatrix, mesh.matrixWorld);
  const normalMat = new THREE.Matrix3().getNormalMatrix(meshToRoot);

  const hasNorm = Boolean(normAttr);
  const hasUv = Boolean(uvAttr);

  const buckets = {};
  for (const w of wheelSpecs) {
    buckets[w.id] = { positions: [], normals: [], uvs: [], triCount: 0 };
  }
  const keepBody = { positions: [], normals: [], uvs: [], triCount: 0 };

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const n0 = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  const triVertexCount = indexAttr ? indexAttr.count : posAttr.count;
  const readIdx = (k) => (indexAttr ? indexAttr.getX(k) : k);

  const pushVertex = (bucket, v, n, uvX, uvY, offset) => {
    if (offset) {
      bucket.positions.push(v.x - offset.x, v.y - offset.y, v.z - offset.z);
    } else {
      bucket.positions.push(v.x, v.y, v.z);
    }
    if (hasNorm) {
      bucket.normals.push(n.x, n.y, n.z);
    }
    if (hasUv) {
      bucket.uvs.push(uvX, uvY);
    }
  };

  const classifyVertexToWheel = (v) => {
    for (const w of wheelSpecs) {
      if (v.z >= w.tireMinZ && v.z <= w.tireMaxZ) {
        const dr = Math.hypot(v.x - w.cx, v.y - w.cy);
        if (dr <= w.tireOuterR) return w;
      }
    }
    return null;
  };

  const nearestWheelByQuadrant = (v) => {
    const wantFront = v.x >= 0;
    const wantRight = v.z >= 0;
    for (const w of wheelSpecs) {
      if ((w.cx >= 0) === wantFront && (w.cz >= 0) === wantRight) {
        return w;
      }
    }
    return wheelSpecs[0];
  };

  for (let i = 0; i + 2 < triVertexCount; i += 3) {
    const i0 = readIdx(i);
    const i1 = readIdx(i + 1);
    const i2 = readIdx(i + 2);

    v0.fromBufferAttribute(posAttr, i0).applyMatrix4(meshToRoot);
    v1.fromBufferAttribute(posAttr, i1).applyMatrix4(meshToRoot);
    v2.fromBufferAttribute(posAttr, i2).applyMatrix4(meshToRoot);

    if (hasNorm) {
      n0.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMat).normalize();
      n1.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMat).normalize();
      n2.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMat).normalize();
    }

    const u0x = hasUv ? uvAttr.getX(i0) : 0;
    const u0y = hasUv ? uvAttr.getY(i0) : 0;
    const u1x = hasUv ? uvAttr.getX(i1) : 0;
    const u1y = hasUv ? uvAttr.getY(i1) : 0;
    const u2x = hasUv ? uvAttr.getX(i2) : 0;
    const u2y = hasUv ? uvAttr.getY(i2) : 0;

    let targetWheel = null;
    // 轮毂与蓝卡钳共用材质合并网格（MC20 Misc1）：卡钳三角按 UV 落在
    // 贴图蓝色卡钳区识别，留静态车身不进旋转组，否则卡钳随轮转
    const isStaticUv = staticUvRule && hasUv
      && getMaterialName(mesh.material) === staticUvRule.material
      && ((u0x + u1x + u2x) / 3) >= staticUvRule.uMin && ((u0x + u1x + u2x) / 3) <= staticUvRule.uMax
      && ((u0y + u1y + u2y) / 3) >= staticUvRule.vMin && ((u0y + u1y + u2y) / 3) <= staticUvRule.vMax;
    if (isStaticUv) {
      targetWheel = null;
    } else if (mode === 'pure-wheel') {
      centroid.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);
      targetWheel = nearestWheelByQuadrant(centroid);
    } else {
      const w0 = classifyVertexToWheel(v0);
      const w1 = classifyVertexToWheel(v1);
      const w2 = classifyVertexToWheel(v2);
      if (w0 && w0 === w1 && w1 === w2) {
        targetWheel = w0;
      }
    }

    if (targetWheel) {
      const bucket = buckets[targetWheel.id];
      const offset = targetWheel.center;
      pushVertex(bucket, v0, n0, u0x, u0y, offset);
      pushVertex(bucket, v1, n1, u1x, u1y, offset);
      pushVertex(bucket, v2, n2, u2x, u2y, offset);
      bucket.triCount++;
    } else if (mode === 'tire-subset') {
      pushVertex(keepBody, v0, n0, u0x, u0y, null);
      pushVertex(keepBody, v1, n1, u1x, u1y, null);
      pushVertex(keepBody, v2, n2, u2x, u2y, null);
      keepBody.triCount++;
    }
  }

  const buildGeo = (data) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    if (hasNorm && data.normals.length) {
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
    } else {
      geo.computeVertexNormals();
    }
    if (hasUv && data.uvs.length) {
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
    }
    return geo;
  };

  if (mode === 'pure-wheel' || keepBody.triCount === 0) {
    // 全部三角面已拆入旋转轮组时必须隐藏原网格，否则静态副本与旋转轮重叠
    // （Demon 轮毂两材质全在包络内，曾出现一个转一个不转的双层内轮）。
    mesh.visible = false;
  } else if (keepBody.triCount > 0) {
    const rootToMeshLocal = meshToRoot.clone().invert();
    const bodyGeo = buildGeo(keepBody);
    bodyGeo.applyMatrix4(rootToMeshLocal);
    mesh.geometry = bodyGeo;
  }

  const result = {};
  for (const w of wheelSpecs) {
    const b = buckets[w.id];
    if (b.triCount > 0) {
      result[w.id] = { geometry: buildGeo(b), triCount: b.triCount };
    }
  }
  return result;
}

function computeWheelSpecsFromRims(rimMeshes, carRootInvMatrix, config) {
  const outerMargin = config.tireMarginOuter ?? 0.065;
  const innerMargin = config.tireMarginInner ?? 0.115;
  const outerExtra = config.tireOuterExtra ?? 0.018;

  const quads = {
    FL: { id: 'FL', xMin: Infinity, xMax: -Infinity, yMin: Infinity, yMax: -Infinity, zMin: Infinity, zMax: -Infinity, count: 0 },
    FR: { id: 'FR', xMin: Infinity, xMax: -Infinity, yMin: Infinity, yMax: -Infinity, zMin: Infinity, zMax: -Infinity, count: 0 },
    RL: { id: 'RL', xMin: Infinity, xMax: -Infinity, yMin: Infinity, yMax: -Infinity, zMin: Infinity, zMax: -Infinity, count: 0 },
    RR: { id: 'RR', xMin: Infinity, xMax: -Infinity, yMin: Infinity, yMax: -Infinity, zMin: Infinity, zMax: -Infinity, count: 0 },
  };

  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();

  for (const mesh of rimMeshes) {
    m.multiplyMatrices(carRootInvMatrix, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      const id = `${v.x >= 0 ? 'F' : 'R'}${v.z >= 0 ? 'R' : 'L'}`;
      const q = quads[id];
      if (v.x < q.xMin) q.xMin = v.x;
      if (v.x > q.xMax) q.xMax = v.x;
      if (v.y < q.yMin) q.yMin = v.y;
      if (v.y > q.yMax) q.yMax = v.y;
      if (v.z < q.zMin) q.zMin = v.z;
      if (v.z > q.zMax) q.zMax = v.z;
      q.count++;
    }
  }

  return Object.values(quads)
    .filter((q) => q.count > 0)
    .map((q) => {
      const cx = (q.xMin + q.xMax) * 0.5;
      const cy = (q.yMin + q.yMax) * 0.5;
      const cz = (q.zMin + q.zMax) * 0.5;
      const rRim = (q.xMax - q.xMin) * 0.5;
      const isRight = cz >= 0;
      const tireMinZ = isRight ? q.zMin - innerMargin : q.zMin - outerMargin;
      const tireMaxZ = isRight ? q.zMax + outerMargin : q.zMax + innerMargin;
      return {
        id: q.id,
        cx,
        cy,
        cz,
        center: new THREE.Vector3(cx, cy, cz),
        rRim,
        tireOuterR: cy + outerExtra,
        tireMinZ,
        tireMaxZ,
      };
    });
}

function tuneMaterialForStudio(material, envMapRules, defaultIntensity, colorScaleRules, materialTintRules) {
  if (!material) return;
  const list = Array.isArray(material) ? material : [material];
  for (const mat of list) {
    if (!mat || typeof mat !== 'object') continue;
    const name = mat.name || '';
    if ('envMapIntensity' in mat) {
      mat.envMapIntensity = Object.prototype.hasOwnProperty.call(envMapRules, name)
        ? envMapRules[name]
        : defaultIntensity;
    }
    if (colorScaleRules && mat.color && Object.prototype.hasOwnProperty.call(colorScaleRules, name)) {
      mat.color.multiplyScalar(colorScaleRules[name]);
    }
    // 材质染色（如 Jesko Sadair's Spear 轮辐改青铜棕）：乘色保留贴图明暗，
    // 可选同步金属度/粗糙度做出金属质感
    if (materialTintRules && mat.color && Object.prototype.hasOwnProperty.call(materialTintRules, name)) {
      const rule = materialTintRules[name];
      if (rule.color !== undefined) mat.color.set(rule.color);
      // 狂野飙车系模型 metallicRoughness 贴图通道打包与 glTF 不兼容
      // （B≈255/G≈80 → 全车镜面铬），需摘除贴图改用标量金属度/粗糙度；
      // specularIntensityMap 同为云斑遮罩（Raesr 主车漆原厂白看不出，
      // 换色后环境反射斑斑点点），一并摘除，details/carpaint 全覆盖
      if (rule.stripPbrMaps) {
        mat.metalnessMap = null; mat.roughnessMap = null;
        if ('specularIntensityMap' in mat) mat.specularIntensityMap = null;
        if ('specularColorMap' in mat) mat.specularColorMap = null;
      }
      // 狂野飙车系 carpaint_02 的 baseColor 贴图实为仅蓝通道的云斑遮罩，
      // 原厂靠近黑 baseColorFactor 压住；一旦上漆乘色就满身斑点，须摘除
      if (rule.stripBaseMap) mat.map = null;
      // alphaMode BLEND 但实际不透明的车漆/细节（Akylone/21C）：透明排序
      // 让远侧面透过近侧面，读作深度/法线错误，强制不透明写深度
      if (rule.opaque) { mat.transparent = false; mat.opacity = 1; mat.depthWrite = true; }
      // emissiveTexture 与 baseColor 同图（Akylone 导出错误）：全车自发光
      // 洗掉明暗、法线感全无，摘除自发光
      if (rule.stripEmissive) { mat.emissiveMap = null; if (mat.emissive) mat.emissive.setHex(0x000000); }
      if (rule.metalness !== undefined && 'metalness' in mat) mat.metalness = rule.metalness;
      if (rule.roughness !== undefined && 'roughness' in mat) mat.roughness = rule.roughness;
      if (rule.specularIntensity !== undefined && 'specularIntensity' in mat) mat.specularIntensity = rule.specularIntensity;
      if (rule.envMapIntensity !== undefined && 'envMapIntensity' in mat) mat.envMapIntensity = rule.envMapIntensity;
      if (rule.neutralTone !== undefined) applyNeutralTone(mat, rule.neutralTone);
      if (rule.opacity !== undefined) { mat.transparent = true; mat.opacity = rule.opacity; }
      if (rule.depthWrite !== undefined) mat.depthWrite = rule.depthWrite;
      // 胎侧面是整圆盘三角扇（MC20 Tires，Pirelli 贴图圆盘）：圆盘中心
      // 盖住轮毂辐条/蓝卡钳/刹车盘。按枢轴局部半径挖掉圆盘中心，只留
      // 胎侧环（Pirelli/P ZERO 字样在环上）与胎面
      if (rule.discardInnerRadius !== undefined && !mat.userData.nwDiscardInner) {
        mat.userData.nwDiscardInner = rule.discardInnerRadius;
        const prev = mat.onBeforeCompile;
        mat.onBeforeCompile = (shader, renderer) => {
          if (prev) prev(shader, renderer);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vNwLocalPos;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNwLocalPos = position;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vNwLocalPos;')
            .replace('#include <map_fragment>', `#include <map_fragment>
              if (length(vNwLocalPos.xy) < ${rule.discardInnerRadius.toFixed(3)}) discard;`);
        };
        const prevKey = mat.customProgramCacheKey?.bind(mat);
        mat.customProgramCacheKey = () => `nw-discard-inner-${rule.discardInnerRadius}|${prevKey ? prevKey() : ''}`;
      }
      // 车轮改白色但轮胎保持黑（Codalunga 单材质含胎+毂）：按轮枢轴
      // 局部半径把内圈（轮毂/刹车盘）中性像素提白，外圈轮胎不动
      if (rule.whiteInnerRadius !== undefined && !mat.userData.nwWhiteInner) {
        mat.userData.nwWhiteInner = rule.whiteInnerRadius;
        const prev = mat.onBeforeCompile;
        mat.onBeforeCompile = (shader, renderer) => {
          if (prev) prev(shader, renderer);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vNwLocalPos;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNwLocalPos = position;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vNwLocalPos;')
            .replace('#include <map_fragment>', `#include <map_fragment>
              {
                float nwR = length(vNwLocalPos.xy);
                float nwW = 1.0 - smoothstep(${(rule.whiteInnerRadius - 0.025).toFixed(3)}, ${rule.whiteInnerRadius.toFixed(3)}, nwR);
                float nwLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55 + nwLum * 0.55), nwW * 0.92);
              }`)
            // 轮面法线朝内（Codalunga）：漫反射吃不到光，白色走自发光通道
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              {
                float nwR2 = length(vNwLocalPos.xy);
                float nwW2 = 1.0 - smoothstep(${(rule.whiteInnerRadius - 0.025).toFixed(3)}, ${rule.whiteInnerRadius.toFixed(3)}, nwR2);
                totalEmissiveRadiance += vec3(0.32) * nwW2;
              }`);
        };
        const prevKey2 = mat.customProgramCacheKey?.bind(mat);
        mat.customProgramCacheKey = () => `nw-white-inner-${rule.whiteInnerRadius}|${prevKey2 ? prevKey2() : ''}`;
      }
    }
    mat.needsUpdate = true;
  }
}

/**
 * 近白中性像素压暗：狂野飙车系贴图把银色轮毂/银灰车尾画成近白，
 * 原 PBR 是全金属低粗糙靠环境反射显银灰；摘除 PBR 贴图后漫反射
 * 被影棚强光顶成纯白。只压低饱和亮像素，彩色拉花/灯组不受影响。
 */
function applyNeutralTone(material, factor) {
  if (material.userData.nwNeutralTone) return;
  material.userData.nwNeutralTone = factor;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        vec3 nwC = diffuseColor.rgb;
        float nwMax = max(nwC.r, max(nwC.g, nwC.b));
        float nwMin = min(nwC.r, min(nwC.g, nwC.b));
        float nwSat = nwMax > 0.001 ? (nwMax - nwMin) / nwMax : 0.0;
        float nwW = smoothstep(0.10, 0.42, nwMax) * (1.0 - smoothstep(0.10, 0.38, nwSat));
        diffuseColor.rgb = nwC * mix(1.0, ${factor.toFixed(3)}, nwW);
      }`
    );
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `nw-neutral-tone-${factor}|${prevKey ? prevKey() : ''}`;
  material.needsUpdate = true;
}

/**
 * 金色保留压黑：贴图轮毂（如 Devel Sixteen 白银轮辐 + 金色点缀）按像素
 * 判断——金色像素（R>G>B 且 R-B 差大）保留原色，其余压到近黑。
 * 只注入 fragment，不改材质 color，涂装/原厂快照不受影响。
 */
function applyGoldKeepDarken(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float goldness = smoothstep(0.05, 0.22, c.r - c.b)
          * step(c.b, c.g) * step(c.g, c.r + 0.02);
        diffuseColor.rgb = c * mix(0.035, 1.0, goldness);
      }`
    );
  };
  material.customProgramCacheKey = () => 'gold-keep-darken';
  if ('metalness' in material) material.metalness = Math.min(material.metalness, 0.25);
  if ('roughness' in material) material.roughness = Math.max(material.roughness, 0.42);
  material.needsUpdate = true;
}

function isMeshShadowCaster(mesh, noCastShadowMaterials) {
  const mat = mesh.material;
  if (!mat) return false;
  const list = Array.isArray(mat) ? mat : [mat];
  if (noCastShadowMaterials && list.some((m) => noCastShadowMaterials.has(m?.name || ''))) {
    return false;
  }
  return list.some((m) => !m.transparent || m.opacity > 0.3);
}

function buildGlbFlames(materials, finalBox, prefix, flameCfg) {
  const flamesGroup = new THREE.Group();
  flamesGroup.name = `${prefix}_Flames`;
  const flamePlumes = [];

  const createPlumeGeometry = (baseR, length) => {
    const geo = new THREE.CylinderGeometry(0.002, baseR, length, 16, 12, true);
    geo.rotateZ(Math.PI * 0.5);
    geo.translate(-length * 0.5, 0, 0);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const t = THREE.MathUtils.clamp(-px / length, 0, 1);
      const envelope = Math.sin(Math.pow(t, 0.58) * Math.PI) * 1.12 + (1 - t) * 0.56;
      const curR = Math.hypot(py, pz) || 1e-5;
      const targetR = baseR * envelope * (1 - t * 0.72);
      const scale = targetR / curR;
      pos.setY(i, py * scale);
      pos.setZ(i, pz * scale);
      uv.setXY(i, t, uv.getY(i));
    }
    pos.needsUpdate = true;
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const nozzleOffsets = flameCfg.nozzleOffsets(finalBox);
  const plumeScale = nozzleOffsets.length > 2 ? 0.78 : 1;
  const outerPlumeGeo = createPlumeGeometry((flameCfg.outerRadius ?? 0.032) * plumeScale, flameCfg.outerLength ?? 0.56);
  const innerPlumeGeo = createPlumeGeometry((flameCfg.innerRadius ?? 0.015) * plumeScale, flameCfg.innerLength ?? 0.34);
  const shockRingGeo = new THREE.RingGeometry(0.005, flameCfg.shockRadius ?? 0.018, 20);
  shockRingGeo.rotateY(-Math.PI * 0.5);

  nozzleOffsets.forEach((nozzlePos, idx) => {
    const unit = new THREE.Group();
    unit.position.copy(nozzlePos);
    // 顶出排气（如 918）管口朝后上方，火焰绕 Z 轴上倾（-X 向 +Y 抬）
    if (flameCfg.tiltDeg) unit.rotation.z = -THREE.MathUtils.degToRad(flameCfg.tiltDeg);

    const outerMesh = new THREE.Mesh(outerPlumeGeo, materials.flameOuter);
    outerMesh.frustumCulled = false;
    outerMesh.renderOrder = 10;
    unit.add(outerMesh);

    const innerMesh = new THREE.Mesh(innerPlumeGeo, materials.flameInner);
    innerMesh.frustumCulled = false;
    innerMesh.renderOrder = 11;
    unit.add(innerMesh);

    const shock1 = new THREE.Mesh(shockRingGeo, materials.flameShock);
    shock1.position.x = -0.08;
    shock1.renderOrder = 12;
    unit.add(shock1);

    const shock2 = new THREE.Mesh(shockRingGeo, materials.flameShock);
    shock2.position.x = -0.18;
    shock2.scale.setScalar(0.65);
    shock2.renderOrder = 12;
    unit.add(shock2);

    flamesGroup.add(unit);
    flamePlumes.push({
      unit,
      outerMesh,
      innerMesh,
      shock1,
      shock2,
      phase: idx * 1.45,
    });
  });

  const flameLight = new THREE.PointLight(flameCfg.lightColor ?? 0xf59e0b, 1.15, 2.4, 2.0);
  flameLight.position.copy(flameCfg.lightPos(finalBox));

  return { flamesGroup, flamePlumes, flameLight };
}

function computeNodesBoundsInRootSpace(nodes, carRootInvMatrix) {
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  let foundMesh = false;

  for (const node of nodes) {
    node.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      foundMesh = true;
      m.multiplyMatrices(carRootInvMatrix, obj.matrixWorld);
      const pos = obj.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        box.expandByPoint(v);
      }
    });
  }
  return foundMesh ? box : null;
}

function attachNamedWheelGroups(gltfScene, carRoot, wheelNodeGroups, prefix, logTag) {
  const nodeMap = new Map();
  gltfScene.traverse((obj) => {
    // GLTFLoader 会把节点名里的空格改成下划线（如 'Wheel_(2)_107' -> 'Wheel_(2)_107'），
    // 两种写法都登记，避免配置里写原始名时匹配不到（Raptor 三个轮子曾因此没绑上）。
    if (obj.name && !nodeMap.has(obj.name)) nodeMap.set(obj.name, obj);
    const spaced = obj.name?.replace(/_\(/g, ' (');
    if (spaced && !nodeMap.has(spaced)) nodeMap.set(spaced, obj);
  });

  const carRootInvMatrix = carRoot.matrixWorld.clone().invert();
  const wheelSpinGroups = [];
  const logSummary = [];
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();

  for (const grp of wheelNodeGroups) {
    const matched = grp.nodeNames.map((n) => nodeMap.get(n)).filter(Boolean);
    if (!matched.length) continue;

    const bounds = computeNodesBoundsInRootSpace(matched, carRootInvMatrix);
    if (!bounds) continue;

    bounds.getCenter(center);
    bounds.getSize(size);

    const pivot = new THREE.Group();
    pivot.name = `${prefix}_Wheel_${grp.id}`;
    pivot.position.copy(center);
    carRoot.add(pivot);
    carRoot.updateMatrixWorld(true);

    for (const node of matched) {
      pivot.attach(node);
    }
    wheelSpinGroups.push(pivot);
    logSummary.push({
      name: pivot.name,
      center: formatVec3(center),
      radius: Number((Math.max(size.x, size.y) * 0.5).toFixed(3)),
      nodes: matched.map((n) => n.name),
    });
  }

  console.log(`${logTag} Wheel Pivots (attached):`, logSummary);
  return wheelSpinGroups;
}

/**
 * 蒙皮模型轮骨骼绑定（如 Fenomeno）：轮网格权重绑在 Wheel_* 骨骼上，
 * 卡钳是独立骨骼。把轮骨骼 attach 到以骨骼原点（轮心）为枢轴的组，
 * 旋转枢轴即带动蒙皮轮网格绕轮心转，卡钳骨骼不动保持静止。
 */
function attachWheelBones(gltfScene, carRoot, wheelBonePatterns, prefix, logTag) {
  const carRootInvMatrix = carRoot.matrixWorld.clone().invert();
  const wheelSpinGroups = [];
  const logSummary = [];
  for (const grp of wheelBonePatterns) {
    let bone = null;
    gltfScene.traverse((obj) => {
      if (!bone && obj.isBone && grp.patterns.some((re) => re.test(obj.name || ''))) bone = obj;
    });
    if (!bone) continue;
    const worldPos = new THREE.Vector3();
    bone.getWorldPosition(worldPos);
    const center = worldPos.applyMatrix4(carRootInvMatrix);
    const pivot = new THREE.Group();
    pivot.name = `${prefix}_Wheel_${grp.id}`;
    pivot.position.copy(center);
    carRoot.add(pivot);
    carRoot.updateMatrixWorld(true);
    pivot.attach(bone);
    wheelSpinGroups.push(pivot);
    logSummary.push({ name: pivot.name, center: formatVec3(center), bone: bone.name });
  }
  console.log(`${logTag} Wheel Bone Pivots:`, JSON.stringify(logSummary));
  return wheelSpinGroups;
}

/**
 * 无独立轮组节点的模型（F1 的 WHEELS 子节点群 / F80 按材质散布的轮件）：
 * 收集候选节点（指定父节点下、或指定材质的网格），按归一化包围盒中心
 * 四象限归组 attach 到轮心枢轴；卡钳材质排除保持静止。象限内用中位
 * 中心过滤离群节点（如 F80 原点附近的杂散 RIMM 小件），避免枢轴偏移。
 */
function attachQuadrantWheelNodes(gltfScene, carRoot, cfg, prefix, logTag) {
  const carRootInvMatrix = carRoot.matrixWorld.clone().invert();
  const exclude = new Set(cfg.excludeMaterials || []);
  const materials = cfg.materials ? new Set(cfg.materials) : null;
  const parentNames = cfg.parentNames || (cfg.parentName ? [cfg.parentName] : null);
  const scopes = parentNames
    ? parentNames.map((n) => gltfScene.getObjectByName(n)).filter(Boolean)
    : [gltfScene];
  const candidates = [];
  const collect = (obj) => {
    if (scopes.includes(obj) && parentNames) {
      for (const child of obj.children) collect(child);
      return;
    }
    if (materials) {
      if (obj.isMesh && materials.has(getMaterialName(obj.material))) candidates.push(obj);
      for (const child of obj.children) collect(child);
      return;
    }
    // 父节点模式：按网格节点收集（直接子节点可能是整轮子组如 F1 的
    // group2/group3，不能整组归象限），卡钳材质网格排除保持静止
    obj.traverse((o) => {
      if (o.isMesh && !exclude.has(getMaterialName(o.material))) candidates.push(o);
    });
  };
  for (const scope of scopes) collect(scope);

  const quads = { FL: [], FR: [], BL: [], BR: [] };
  for (const node of candidates) {
    const bounds = computeNodesBoundsInRootSpace([node], carRootInvMatrix);
    if (!bounds) continue;
    const center = bounds.getCenter(new THREE.Vector3());
    const id = `${center.x >= 0 ? 'F' : 'B'}${center.z >= 0 ? 'R' : 'L'}`;
    quads[id].push({ node, bounds, center });
  }

  const wheelSpinGroups = [];
  const logSummary = [];
  for (const [id, items] of Object.entries(quads)) {
    if (!items.length) continue;
    const median = (vals) => {
      const sorted = [...vals].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    };
    const med = new THREE.Vector3(
      median(items.map((i) => i.center.x)),
      median(items.map((i) => i.center.y)),
      median(items.map((i) => i.center.z)),
    );
    const kept = items.filter((i) => i.center.distanceTo(med) <= 0.65);
    const union = new THREE.Box3();
    for (const i of kept) union.union(i.bounds);
    const center = union.getCenter(new THREE.Vector3());
    // 指定枢轴材质（如轮毂）时以其包围盒中心为真轮心 x/y：
    // 轮胎包围盒中心会因胎面/减面偏差几毫米，转动时肉眼可见摆动
    if (cfg.pivotMaterial) {
      const ref = kept.find((i) => getMaterialName(i.node.material) === cfg.pivotMaterial);
      if (ref) { center.x = ref.center.x; center.y = ref.center.y; }
    }
    // 圆拟合轮心（499P 实测）：轮毂包围盒中心与胎面真圆心差约 2mm，
    // 枢轴偏心转动时整轮绕圈摆动。以胎面外圈顶点代数圆拟合求真圆心。
    if (cfg.pivotFitMaterial) {
      const ref = kept.find((i) => getMaterialName(i.node.material) === cfg.pivotFitMaterial);
      if (ref) {
        const pts = [];
        const m = new THREE.Matrix4();
        const v = new THREE.Vector3();
        ref.node.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
          m.multiplyMatrices(carRootInvMatrix, obj.matrixWorld);
          const pos = obj.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m);
            pts.push([v.x, v.y]);
          }
        });
        if (pts.length > 20) {
          const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
          const cx0 = (Math.min(...xs) + Math.max(...xs)) / 2;
          const cy0 = (Math.min(...ys) + Math.max(...ys)) / 2;
          const rMax = Math.max(...pts.map((p) => Math.hypot(p[0] - cx0, p[1] - cy0)));
          const outer = pts.filter((p) => Math.hypot(p[0] - cx0, p[1] - cy0) > rMax * 0.92);
          // 代数圆拟合 x²+y² = 2cx·x + 2cy·y + c（3x3 正规方程）
          let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
          for (const [x, y] of outer) {
            const z = x * x + y * y;
            sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
            sxz += x * z; syz += y * z; sz += z;
          }
          const n = outer.length;
          const A = [[4 * sxx, 4 * sxy, 2 * sx], [4 * sxy, 4 * syy, 2 * sy], [2 * sx, 2 * sy, n]];
          const B = [2 * sxz, 2 * syz, sz];
          const det = (a) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1])
            - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0])
            + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
          const D = det(A);
          if (Math.abs(D) > 1e-12) {
            const rep = (col) => A.map((row, r) => row.map((val, c) => (c === col ? B[r] : val)));
            const fitX = det(rep(0)) / D; const fitY = det(rep(1)) / D;
            if (Math.hypot(fitX - cx0, fitY - cy0) < 0.02) { center.x = fitX; center.y = fitY; }
          }
        }
      }
    }
    // 逐部件圆化+对齐（499P 实测）：胎面/轮毂/刹车盘各自椭圆率不同
    // （半径随角度差 4/8/15mm）且刹车盘圆心偏离轮心 ~7mm，单一枢轴
    // 或父级非均匀缩放无法同时校正，转动必抖。把每个部件顶点在
    // carRoot 空间按材质系数缩放成圆、圆拟合中心平移到轮心。
    if (cfg.wheelCircularize) {
      carRoot.updateMatrixWorld(true);
      for (const i of kept) {
        i.node.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
          const scale = cfg.wheelCircularize[getMaterialName(obj.material)];
          if (!scale) return;
          obj.geometry = obj.geometry.clone();
          const m = new THREE.Matrix4().multiplyMatrices(carRootInvMatrix, obj.matrixWorld);
          const mInv = m.clone().invert();
          const pos = obj.geometry.attributes.position;
          const v = new THREE.Vector3();
          const pts = [];
          for (let k = 0; k < pos.count; k++) {
            v.fromBufferAttribute(pos, k).applyMatrix4(m);
            pts.push([v.x, v.y]);
          }
          // 部件自身中心：顶点包围盒中心（圆拟合会被盘面钻孔/辐条分布带偏）
          let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity;
          for (const [x, y] of pts) {
            mnx = Math.min(mnx, x); mxx = Math.max(mxx, x);
            mny = Math.min(mny, y); mxy = Math.max(mxy, y);
          }
          let fx = (mnx + mxx) / 2; let fy = (mny + mxy) / 2;
          if (Math.hypot(fx - center.x, fy - center.y) >= 0.03) { fx = center.x; fy = center.y; }
          for (let k = 0; k < pos.count; k++) {
            v.fromBufferAttribute(pos, k).applyMatrix4(m);
            v.x = center.x + (v.x - fx) * scale[0];
            v.y = center.y + (v.y - fy) * scale[1];
            v.applyMatrix4(mInv);
            pos.setXYZ(k, v.x, v.y, v.z);
          }
          pos.needsUpdate = true;
          obj.geometry.computeBoundingBox();
          obj.geometry.computeBoundingSphere();
        });
      }
      carRoot.updateMatrixWorld(true);
    }
    const size = union.getSize(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.name = `${prefix}_Wheel_${id}`;
    if (cfg.wheelEllipseScale) {
      // 模型轮胎本身是椭圆（499P 竖半径比横半径大 ~3mm，非均匀缩放烘焙），
      // 绕真圆心转也会上下抖。父级非均匀缩放把椭圆校正成圆（缩放不随
      // 枢轴旋转），枢轴本地原点即轮心，race 悬挂补偿以 0 为基准。
      const wrap = new THREE.Group();
      wrap.name = `${prefix}_WheelWrap_${id}`;
      wrap.position.copy(center);
      wrap.scale.set(cfg.wheelEllipseScale.x, cfg.wheelEllipseScale.y, 1);
      carRoot.add(wrap);
      wrap.add(pivot);
    } else {
      pivot.position.copy(center);
      carRoot.add(pivot);
    }
    carRoot.updateMatrixWorld(true);
    for (const i of kept) pivot.attach(i.node);
    wheelSpinGroups.push(pivot);
    logSummary.push({
      name: pivot.name, center: formatVec3(center),
      radius: Number((Math.max(size.x, size.y) * 0.5).toFixed(3)),
      nodes: kept.length, dropped: items.length - kept.length,
    });
  }
  console.log(`${logTag} Quadrant Wheel Pivots:`, JSON.stringify(logSummary));
  return wheelSpinGroups;
}

/**
 * 通用 GLB 展车加载器
 */
export async function loadShowroomGlbModel(materials, config) {
  const logTag = config.logTag || '[GLB Model]';
  const prefix = config.prefix || 'GlbCar';
  const targetLength = config.targetLength ?? DEFAULT_TARGET_LENGTH;
  const rotationY = config.rotationY ?? Math.PI * 0.5;
  const pureWheelMaterials = config.pureWheelMaterials || new Set();
  const tireSubsetMaterials = config.tireSubsetMaterials || new Set();
  const envMapRules = config.envMapRules || {};
  const colorScaleRules = config.colorScaleRules || null;
  const defaultEnvMapIntensity = config.defaultEnvMapIntensity ?? 0.88;
  const noCastShadowMaterials = config.noCastShadowMaterials || null;

  const loader = new GLTFLoader();
  await attachMeshoptDecoder(loader);
  const gltf = await loadGltfSanitized(loader, config.url, logTag);
  // 隐藏模型自带灯光辉光面等非车体件（如 lights_position 长条辉光面）
  if (config.hideNodeIncludes?.length || config.hideNodePatterns?.length) {
    gltf.scene.traverse((obj) => {
      if (config.hideNodeIncludes?.some((s) => obj.name?.includes(s))) obj.visible = false;
      if (config.hideNodePatterns?.some((re) => re.test(obj.name || ''))) obj.visible = false;
    });
  }
  // 车身与轮盖等共用同一材质时，按节点克隆出独立车漆材质（Czinger），
  // 否则涂装会连轮盖一起变色
  if (config.materialCloneRules?.length) {
    for (const rule of config.materialCloneRules) {
      let cloned = null;
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (!rule.nodePatterns.some((re) => re.test(obj.name || ''))) return;
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        const idx = list.findIndex((m) => m?.name === rule.from);
        if (idx < 0) return;
        if (!cloned) { cloned = list[idx].clone(); cloned.name = rule.to; }
        if (Array.isArray(obj.material)) obj.material[idx] = cloned;
        else obj.material = cloned;
      });
    }
  }
  gltf.scene.updateMatrixWorld(true);

  // 1. 控制台打印完整节点树与原始包围盒（只算可见件，见 visibleBox3）
  logNodeTree(logTag, gltf.scene);
  const rawBox = visibleBox3(gltf.scene, config.preciseBounds);
  const { size: rawSize } = logBox3(logTag, 'Raw Box3', rawBox);

  // 2. 自动归一化缩放、车头朝向（+X）与精确贴地（y = 0）
  const carRoot = new THREE.Group();
  carRoot.name = config.rootName || `${prefix}Hypercar`;

  const chassisGroup = new THREE.Group();
  chassisGroup.name = `${prefix}_Chassis`;
  carRoot.add(chassisGroup);

  const modelAnchor = new THREE.Group();
  modelAnchor.name = `${prefix}_ModelAnchor`;
  modelAnchor.add(gltf.scene);
  chassisGroup.add(modelAnchor);

  const rawLength = Math.max(rawSize.x, rawSize.z) || 1;
  const scale = targetLength / rawLength;
  modelAnchor.scale.setScalar(scale);
  modelAnchor.rotation.y = rotationY;

  carRoot.updateMatrixWorld(true);
  const alignedBox = visibleBox3(modelAnchor, config.preciseBounds);
  modelAnchor.position.x -= (alignedBox.min.x + alignedBox.max.x) * 0.5;
  modelAnchor.position.z -= (alignedBox.min.z + alignedBox.max.z) * 0.5;
  modelAnchor.position.y -= alignedBox.min.y;

  carRoot.updateMatrixWorld(true);
  const finalBox = visibleBox3(modelAnchor, config.preciseBounds);
  logBox3(logTag, 'Normalized Box3 (min.y=0)', finalBox);

  // 3. 绑定独立四轮旋转枢轴
  let wheelSpinGroups = [];
  const namedWheels = Array.isArray(config.wheelNodeGroups) && config.wheelNodeGroups.length
    ? null
    : findNamedWheelNodes(gltf.scene);

  if (Array.isArray(config.wheelNodeGroups) && config.wheelNodeGroups.length) {
    wheelSpinGroups = attachNamedWheelGroups(
      gltf.scene,
      carRoot,
      config.wheelNodeGroups,
      prefix,
      logTag
    );
  } else if (Array.isArray(config.wheelNodePatterns) && config.wheelNodePatterns.length) {
    const groups = config.wheelNodePatterns.map((g) => {
      const names = [];
      gltf.scene.traverse((obj) => {
        if (!obj.name || obj.isMesh) return;
        if (!g.patterns.some((re) => re.test(obj.name))) return;
        // 只取最上层匹配节点，避免父子重复 attach
        let p = obj.parent, nested = false;
        while (p) { if (g.patterns.some((re) => re.test(p.name || ''))) { nested = true; break; } p = p.parent; }
        if (!nested) names.push(obj.name);
      });
      return { id: g.id, nodeNames: [...new Set(names)] };
    });
    wheelSpinGroups = attachNamedWheelGroups(gltf.scene, carRoot, groups, prefix, logTag);
  } else if (Array.isArray(config.wheelBonePatterns) && config.wheelBonePatterns.length) {
    wheelSpinGroups = attachWheelBones(gltf.scene, carRoot, config.wheelBonePatterns, prefix, logTag);
  } else if (config.wheelQuadrantNodes) {
    wheelSpinGroups = attachQuadrantWheelNodes(
      gltf.scene, carRoot, config.wheelQuadrantNodes, prefix, logTag
    );
  } else if (namedWheels) {
    console.log(`${logTag} Using named wheel nodes:`, namedWheels.map((w) => w.name));
    wheelSpinGroups.push(...namedWheels);
  } else if (Array.isArray(config.manualWheelSpecs) && config.manualWheelSpecs.length) {
    // 合并网格模型（无独立轮节点/轮材质）：按归一化坐标手工标定四轮圆柱包络，
    // 把包络内三角面从车身拆到旋转枢轴（tire-subset 模式，包络外保留车身）
    const carRootInvMatrix = carRoot.matrixWorld.clone().invert();
    const wheelSpecs = config.manualWheelSpecs.map((w) => ({
      ...w,
      center: new THREE.Vector3(w.cx, w.cy, w.cz),
      tireOuterR: w.r,
      tireMinZ: w.cz - w.halfWidth,
      tireMaxZ: w.cz + w.halfWidth,
    }));
    const wheelGroupMap = {};
    const wheelTriCounts = {};
    for (const w of wheelSpecs) {
      const pivot = new THREE.Group();
      pivot.name = `${prefix}_Wheel_${w.id}`;
      pivot.position.copy(w.center);
      carRoot.add(pivot);
      wheelGroupMap[w.id] = pivot;
      wheelSpinGroups.push(pivot);
    }
    const excludeMats = config.manualWheelExcludeMaterials || new Set();
    const meshes = [];
    gltf.scene.traverse((obj) => {
      // 卡钳等静止件按材质排除，不进旋转组
      if (obj.isMesh && !excludeMats.has(getMaterialName(obj.material))) meshes.push(obj);
    });
    for (const mesh of meshes) {
      const splitResult = splitMeshTrianglesToWheels(mesh, carRootInvMatrix, wheelSpecs, 'tire-subset', config.manualWheelStaticUv || null);
      const castShadow = isMeshShadowCaster(mesh, noCastShadowMaterials);
      for (const [wheelId, entry] of Object.entries(splitResult)) {
        const partMesh = new THREE.Mesh(entry.geometry, mesh.material);
        partMesh.name = `${mesh.name}_${wheelId}`;
        partMesh.castShadow = castShadow;
        partMesh.receiveShadow = castShadow;
        wheelGroupMap[wheelId].add(partMesh);
        wheelTriCounts[wheelId] = (wheelTriCounts[wheelId] || 0) + entry.triCount;
      }
    }
    console.log(`${logTag} Manual Wheel Pivots:`, wheelSpecs.map((w) => ({
      name: `${prefix}_Wheel_${w.id}`, center: formatVec3(w.center),
      r: w.r, tris: wheelTriCounts[w.id] || 0,
    })));
  } else if (config.rimMaterialName) {
    const carRootInvMatrix = carRoot.matrixWorld.clone().invert();
    const rimMeshes = [];
    const pureWheelMeshes = [];
    const tireSubsetMeshes = [];

    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const matName = getMaterialName(obj.material);
      if (matName === config.rimMaterialName) rimMeshes.push(obj);
      if (pureWheelMaterials.has(matName)) pureWheelMeshes.push(obj);
      else if (tireSubsetMaterials.has(matName)) tireSubsetMeshes.push(obj);
    });

    const wheelSpecs = computeWheelSpecsFromRims(rimMeshes, carRootInvMatrix, config);
    const wheelGroupMap = {};
    const wheelTriCounts = { FL: 0, FR: 0, RL: 0, RR: 0 };

    for (const w of wheelSpecs) {
      const pivot = new THREE.Group();
      pivot.name = `${prefix}_Wheel_${w.id}`;
      pivot.position.copy(w.center);
      carRoot.add(pivot);
      wheelGroupMap[w.id] = pivot;
      wheelSpinGroups.push(pivot);
    }

    const processSplit = (mesh, mode) => {
      const splitResult = splitMeshTrianglesToWheels(mesh, carRootInvMatrix, wheelSpecs, mode);
      const castShadow = isMeshShadowCaster(mesh, noCastShadowMaterials);
      for (const [wheelId, entry] of Object.entries(splitResult)) {
        const partMesh = new THREE.Mesh(entry.geometry, mesh.material);
        partMesh.name = `${mesh.name}_${wheelId}`;
        partMesh.castShadow = castShadow;
        partMesh.receiveShadow = castShadow;
        wheelGroupMap[wheelId].add(partMesh);
        wheelTriCounts[wheelId] = (wheelTriCounts[wheelId] || 0) + entry.triCount;
      }
    };

    for (const mesh of pureWheelMeshes) processSplit(mesh, 'pure-wheel');
    for (const mesh of tireSubsetMeshes) processSplit(mesh, 'tire-subset');

    console.log(
      `${logTag} Wheel Pivots:`,
      wheelSpecs.map((w) => ({
        name: `${prefix}_Wheel_${w.id}`,
        center: formatVec3(w.center),
        rRim: Number(w.rRim.toFixed(3)),
        tireOuterR: Number(w.tireOuterR.toFixed(3)),
        tris: wheelTriCounts[w.id],
      }))
    );
  }

  // 3b. 轮组内混入的静止件（如 McLaren W1 的 brake 卡钳节点挂在 tire 组下）
  // 摘出旋转组挂回 carRoot 保持静止，刹车盘 brake_disc 留在组内随轮转
  if (config.staticWheelChildPatterns?.length && wheelSpinGroups.length) {
    carRoot.updateMatrixWorld(true);
    const statics = [];
    for (const grp of wheelSpinGroups) {
      grp.traverse((obj) => {
        if (obj !== grp && config.staticWheelChildPatterns.some((re) => re.test(obj.name || ''))) {
          statics.push(obj);
        }
      });
    }
    // 只摘最上层匹配节点，避免父子重复 attach
    const top = statics.filter((o) => !statics.some((p) => p !== o && p.children?.length && (() => { let q = o.parent; while (q) { if (q === p) return true; q = q.parent; } return false; })()));
    // 静止件内混挂的碟盘等旋转件（如 W1 brake 节点下的 brake_disc）先留回轮组
    if (config.keepWheelChildPatterns?.length) {
      for (const node of top) {
        let grp = node.parent;
        while (grp && !wheelSpinGroups.includes(grp)) grp = grp.parent;
        if (!grp) continue;
        const keeps = [];
        node.traverse((o) => {
          if (o !== node && config.keepWheelChildPatterns.some((re) => re.test(o.name || ''))) keeps.push(o);
        });
        for (const k of keeps) grp.attach(k);
      }
    }
    for (const node of top) carRoot.attach(node);
    if (top.length) console.log(`${logTag} Static wheel children detached:`, top.map((n) => n.name));
  }

  // 4. 绑定独立尾翼节点（若模型存在独立尾翼）
  let spoilerGroup = new THREE.Group();
  if (config.spoilerNodeName) {
    const foundWing = gltf.scene.getObjectByName(config.spoilerNodeName);
    if (foundWing) {
      spoilerGroup = foundWing;
      console.log(`${logTag} Bound spoiler node:`, foundWing.name);
    } else {
      console.warn(`${logTag} Spoiler node not found:`, config.spoilerNodeName);
    }
  }

  // 5. 保留原厂贴图与材质，开启阴影并温和微调 envMapIntensity 融合影棚光影
  const seenMaterials = new Set();
  const nodeColorRules = config.nodeMaterialColorScaleRules || [];
  carRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    const cast = isMeshShadowCaster(obj, noCastShadowMaterials);
    obj.castShadow = cast;
    obj.receiveShadow = cast;
    // 按节点克隆材质压色（如轮组刹车盘与车身共用材质时只压轮组）
    for (const rule of nodeColorRules) {
      if (!obj.name.includes(rule.nodeIncludes)) continue;
      const applyRule = (mat) => {
        if (!mat || mat.name !== rule.material) return mat;
        const cloned = mat.clone();
        if (cloned.color) cloned.color.multiplyScalar(rule.scale);
        return cloned;
      };
      obj.material = Array.isArray(obj.material)
        ? obj.material.map(applyRule)
        : applyRule(obj.material);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat && !seenMaterials.has(mat)) {
        seenMaterials.add(mat);
        tuneMaterialForStudio(mat, envMapRules, defaultEnvMapIntensity, colorScaleRules, config.materialTintRules);
        if (config.goldKeepDarkenMaterials?.includes(mat.name)) applyGoldKeepDarken(mat);
        if (config.additiveGlowMaterials?.[mat.name] !== undefined) { applyAdditiveGlow(mat, config.additiveGlowMaterials[mat.name]); obj.castShadow = false; obj.receiveShadow = false; obj.renderOrder = 10; }
        if (config.doubleSideMaterials?.includes(mat.name)) { mat.side = THREE.DoubleSide; mat.needsUpdate = true; }
      }
    }
    // 镜像侧车轮光照异常整轮浅银色（ID.R z+ 侧，z- 侧正常深色；翻法线
    // 无效，根源是镜像件法线/绕序与影棚环境反射叠加）：该侧轮组材质
    // 全部克隆压暗并降金属度/环境反射，与正常侧对齐。此前误压 z- 侧。
    if (config.wheelSideTune && config.doubleSideMaterials?.length && !obj.userData.nwSideTuned) {
      const names = (Array.isArray(obj.material) ? obj.material : [obj.material]).map((m) => m?.name);
      if (names.some((n) => config.doubleSideMaterials.includes(n))) {
        obj.userData.nwSideTuned = true;
        const c = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
        if (Math.sign(c.z) === config.wheelSideTune.zSign) {
          const tune = (m) => {
            if (!m || !config.doubleSideMaterials.includes(m.name)) return m;
            const cl = m.clone();
            cl.color?.multiplyScalar(typeof config.wheelSideTune.colorScale === 'object'
              ? (config.wheelSideTune.colorScale[m.name] ?? 0.32)
              : config.wheelSideTune.colorScale);
            cl.envMapIntensity = config.wheelSideTune.envMapIntensity;
            if ('metalness' in cl) cl.metalness = config.wheelSideTune.metalness;
            if (config.wheelSideTune.roughness !== undefined && 'roughness' in cl) cl.roughness = config.wheelSideTune.roughness;
            cl.side = config.wheelSideTune.frontSideMaterials?.includes(m.name)
              ? THREE.BackSide : THREE.DoubleSide;
            const rd = config.wheelSideTune.radialDarken;
            if (rd && m.name === rd.material) {
              // 轮毂桶身外圈浅色环按局部半径压暗，辐条（内圈）保留
              cl.onBeforeCompile = (shader) => {
                shader.vertexShader = shader.vertexShader
                  .replace('#include <common>', '#include <common>\nvarying vec3 vNwLocalPos;')
                  .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNwLocalPos = position;');
                shader.fragmentShader = shader.fragmentShader
                  .replace('#include <common>', '#include <common>\nvarying vec3 vNwLocalPos;')
                  .replace('#include <map_fragment>', `#include <map_fragment>
                    diffuseColor.rgb *= mix(1.0, ${rd.factor.toFixed(3)},
                      smoothstep(${rd.inner.toFixed(3)}, ${rd.outer.toFixed(3)}, length(vNwLocalPos.yz)));`);
              };
              cl.customProgramCacheKey = () => 'nw-wheel-radial-darken';
            }
            cl.needsUpdate = true;
            return cl;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(tune) : tune(obj.material);
        }
      }
    }
  });

  // 6. 挂载通用等离子尾焰
  const { flamesGroup, flamePlumes, flameLight } = buildGlbFlames(
    materials,
    finalBox,
    prefix,
    config.flames
  );
  chassisGroup.add(flamesGroup);
  chassisGroup.add(flameLight);

  return {
    carRoot,
    chassisGroup,
    spoilerGroup,
    flamesGroup,
    flamePlumes,
    flameLight,
    wheelSpinGroups,
    isGlb: true,
    bounds: finalBox,
  };
}

/**
 * 加载 NIO EP9 成品 GLB 模型（assets/models/nio_ep9.glb）
 */
export function loadNioEp9GlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/nio_ep9.glb',
    logTag: '[NIO EP9 GLB]',
    rootName: 'NioEp9Hypercar',
    prefix: 'NioEp9',
    targetLength: DEFAULT_TARGET_LENGTH,
    rotationY: Math.PI * 0.5,
    rimMaterialName: 'nio_ep9_wheel',
    pureWheelMaterials: new Set([
      'nio_ep9_wheel',
      'nio_ep9_tire',
      'nio_ep9_tread',
      'nio_ep9_disc',
    ]),
    tireSubsetMaterials: new Set(),
    noCastShadowMaterials: new Set([
      'nio_ep9_badges',
      'generic_windows_2',
      'nio_ep9_lightglass',
    ]),
    envMapRules: {
      generic_windows_2: 1.35,
      nio_ep9_lightglass: 1.35,
      nio_ep9_paint: 1.15,
      nio_ep9_paint_carbon: 1.15,
      nio_ep9_chassis_carbon: 1.15,
      nio_ep9_wheel: 1.22,
      nio_ep9_disc: 1.22,
      nio_ep9_tire: 0.65,
      nio_ep9_tread: 0.65,
    },
    defaultEnvMapIntensity: 0.85,
    flames: {
      outerRadius: 0.036,
      outerLength: 0.62,
      innerRadius: 0.016,
      innerLength: 0.38,
      shockRadius: 0.020,
      lightColor: 0x4d79d6,
      nozzleOffsets: (box) => {
        return []; // 纯电无排气管，不喷尾焰（保留氮气辉光）
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.30, 0.28, 0),
    },
  });
}

/**
 * 加载 Pagani Zonda R 成品 GLB 模型（assets/models/pagani_zonda_r.glb）
 */
export function loadPaganiZondaRModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/pagani_zonda_r.glb',
    logTag: '[Zonda R GLB]',
    rootName: 'PaganiZondaRHypercar',
    prefix: 'ZondaR',
    targetLength: DEFAULT_TARGET_LENGTH,
    rotationY: Math.PI * 0.5,
    rimMaterialName: 'Paint1Mtl',
    pureWheelMaterials: new Set([
      'Paint1Mtl',
      'Rr1Mtl',
      'Union5Mtl',
      'Union6Mtl',
      'Union7Mtl',
      'Union8Mtl',
    ]),
    tireSubsetMaterials: new Set(['Meshpart3Mtl']),
    envMapRules: {
      Meshpart2Mtl: 1.45,
      Paint1Mtl: 1.28,
      Union6Mtl: 1.28,
      Meshpart4Mtl: 1.12,
      Meshpart26Mtl: 1.12,
      Meshpart1Mtl: 1.12,
      Meshpart18Mtl: 1.12,
      Meshpart3Mtl: 1.12,
    },
    defaultEnvMapIntensity: 0.88,
    flames: {
      outerRadius: 0.032,
      outerLength: 0.56,
      innerRadius: 0.015,
      innerLength: 0.34,
      shockRadius: 0.018,
      lightColor: 0xf59e0b,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.08;
        const cy = box.max.y * 0.43;
        return [
          new THREE.Vector3(x, cy + 0.048, -0.048),
          new THREE.Vector3(x, cy + 0.048, 0.048),
          new THREE.Vector3(x, cy - 0.048, -0.048),
          new THREE.Vector3(x, cy - 0.048, 0.048),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.26, box.max.y * 0.43, 0),
    },
  });
}

/**
 * 加载 Koenigsegg Jesko Attack 成品 GLB 模型（assets/models/koenigsegg_jesko_attack.glb）
 */
export function loadJeskoAttackGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/koenigsegg_jesko_attack.glb',
    logTag: '[Jesko Attack GLB]',
    rootName: 'JeskoAttackHypercar',
    prefix: 'JeskoAttack',
    targetLength: DEFAULT_TARGET_LENGTH,
    // 原始模型车头朝 -Z，绕 Y 轴旋 -90° 对齐展厅车头朝向 +X
    rotationY: -Math.PI * 0.5,
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['wheelFL', 'wheelFL_tire'] },
      { id: 'FR', nodeNames: ['wheelFR', 'wheelFR_tire'] },
      { id: 'RL', nodeNames: ['wheelBL', 'wheelBL_tire'] },
      { id: 'RR', nodeNames: ['wheelBR', 'wheelBR_tire'] },
    ],
    spoilerNodeName: 'detach_wing_10',
    noCastShadowMaterials: new Set([
      'glass.002',
      'glass_lens.001',
      'tiled_grid',
    ]),
    colorScaleRules: {
      // 将未指定 baseColorFactor 的 100% 纯白车漆回调至真实珍珠白物理反照率，防止高光裁平
      'carpaint.002': 0.84,
      'carpaint_custom01.002': 0.84,
      'carpaint_custom02.002': 0.84,
      'carpaint_custom03.002': 0.84,
    },
    envMapRules: {
      'carpaint.002': 0.78,
      carpaint02: 0.90,
      'carpaint_custom01.002': 0.78,
      'carpaint_custom02.002': 0.78,
      'carpaint_custom03.002': 0.78,
      details_stripe: 1.05,
      'glass.002': 1.15,
      'glass_lens.001': 1.15,
      'rims.002': 1.15,
      'tiled_carbon.002': 1.0,
      tiled_carbon_interior: 1.0,
      'details.002': 1.0,
      'details_normal.002': 1.0,
      'tires.002': 0.65,
    },
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: 0.036,
      outerLength: 0.64,
      innerRadius: 0.016,
      innerLength: 0.38,
      shockRadius: 0.020,
      lightColor: 0x22c55e,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.14;
        return [
          new THREE.Vector3(x, 0.60, -0.11),
          new THREE.Vector3(x, 0.60, 0.11),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.30, 0.52, 0),
    },
  });
}

/**
 * 加载乐高机械组 42212 法拉利 FXX K 成品 GLB 模型（assets/models/lego_technic_ferrari_fxx_k_42212.glb）
 */
export function loadLegoFxxkGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/lego_technic_ferrari_fxx_k_42212.glb',
    logTag: '[LEGO FXX K GLB]',
    rootName: 'LegoFxxkHypercar',
    prefix: 'LegoFxxk',
    targetLength: DEFAULT_TARGET_LENGTH,
    // 原始模型车头朝 +Z，绕 Y 轴旋 +90° 对齐展厅车头朝向 +X
    rotationY: Math.PI * 0.5,
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['wheelFL', 'wheelFL_tire'] },
      { id: 'FR', nodeNames: ['wheelFR', 'wheelFR_tire'] },
      { id: 'RL', nodeNames: ['wheelBL', 'wheelBL_tire'] },
      { id: 'RR', nodeNames: ['wheelBR', 'wheelBR_tire'] },
    ],
    spoilerNodeName: 'detach_wing_20',
    noCastShadowMaterials: new Set([
      'glass.008',
      'emissive_ID_rear.008',
      'emiss_breaks',
      'details_stickers.001',
    ]),
    envMapRules: {
      'carpaint.008': 1.15,
      'carpaint_black.001': 1.15,
      carpaint_white: 1.15,
      'rims.008': 1.05,
      'tires.008': 0.62,
      'glass.008': 1.0,
      'details_stickers.001': 1.0,
    },
    defaultEnvMapIntensity: 0.9,
    flames: {
      outerRadius: 0.036,
      outerLength: 0.60,
      innerRadius: 0.016,
      innerLength: 0.36,
      shockRadius: 0.020,
      lightColor: 0xef4444,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.24;
        return [
          new THREE.Vector3(x, 0.38, -0.64),
          new THREE.Vector3(x, 0.38, 0.64),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.30, 0.38, 0),
    },
  });
}

/**
 * 加载乐高机械组 42123 迈凯伦塞纳 GTR 成品 GLB 模型（assets/models/lego_technic_mclaren_senna_gtr_42123.glb）
 */
export function loadLegoSennaGtrGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/lego_technic_mclaren_senna_gtr_42123.glb',
    logTag: '[LEGO Senna GTR GLB]',
    rootName: 'LegoSennaGtrHypercar',
    prefix: 'LegoSennaGtr',
    targetLength: DEFAULT_TARGET_LENGTH,
    // 原始模型车头朝 +Z，绕 Y 轴旋 +90° 对齐展厅车头朝向 +X
    rotationY: Math.PI * 0.5,
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['wheelFL', 'wheelFL_tire'] },
      { id: 'FR', nodeNames: ['wheelFR', 'wheelFR_tire'] },
      { id: 'RL', nodeNames: ['wheelBL', 'wheelBL_tire'] },
      { id: 'RR', nodeNames: ['wheelBR', 'wheelBR_tire'] },
    ],
    noCastShadowMaterials: new Set([
      'licenseplate',
      'emissive_ID_rear',
      'glass_lens',
    ]),
    envMapRules: {
      carpaint: 1.05,
      details: 1.0,
      details_normal: 1.0,
      tires: 0.62,
      glass_lens: 1.1,
      licenseplate: 0.85,
    },
    defaultEnvMapIntensity: 0.9,
    flames: {
      outerRadius: 0.036,
      outerLength: 0.60,
      innerRadius: 0.016,
      innerLength: 0.36,
      shockRadius: 0.020,
      lightColor: 0x0ea5e9,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.55; // 车尾上部中置双出蓝口（儿子红圈）
        return [
          new THREE.Vector3(x, 0.76, -0.30),
          new THREE.Vector3(x, 0.76, 0.30),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.10, 0.30, 0),
    },
  });
}

/**
 * 加载特斯拉 Cybertruck 成品 GLB 模型（assets/models/tesla_cybertruck.glb）
 */
export function loadTeslaCybertruckGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/tesla_cybertruck.glb',
    logTag: '[Tesla Cybertruck GLB]',
    rootName: 'TeslaCybertruckHypercar',
    prefix: 'Cybertruck',
    targetLength: DEFAULT_TARGET_LENGTH,
    // 原始模型车头朝 -Z，绕 Y 轴旋 -90° 对齐展厅车头朝向 +X
    rotationY: -Math.PI * 0.5,
    // Rotor 碟盘随轮转；Caliper 卡钳是 Brake_* 下的独立节点，不入组保持静止
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['Wheel_LF_190', 'Rotor_Std_F_LF_200'] },
      { id: 'FR', nodeNames: ['Wheel_RF_192', 'Rotor_Std_F_RF_203'] },
      { id: 'RL', nodeNames: ['Wheel_LR_194', 'Rotor_Std_R_LR_206'] },
      { id: 'RR', nodeNames: ['Wheel_RR_196', 'Rotor_Std_R_RR_209'] },
    ],
    noCastShadowMaterials: new Set([
      'Glass_Interior',
      'GlassSkybox',
      'Glass_Rough',
      'Glass_Interior_Tinted',
      'GlassTintedFadeSkybox',
      'Glass_Lights',
      'decals',
      'Cybertruck_Logo',
      'Glass_Tinted_Skybox_Fade',
      'Glass_Rough_Fade',
      'Glass_Interior_Tinted_Fade',
      'Glass_Interior_Fade',
      'Glass_Skybox_Fade',
      'Glass_Tinted_Rough',
      'Cybertruck_lamps_emissive',
    ]),
    envMapRules: {
      Stainless_Steel: 1.08,
      Stainless_Steel_Exterior: 1.05,
      Stainless_Steel_16: 1.0,
      Stainless_Steel_Rough: 0.9,
      Chrome: 1.15,
      GlassSkybox: 1.25,
      GlassTintedFadeSkybox: 1.2,
      Glass_Interior: 1.15,
      Black_Glass: 1.15,
      Premium_Wheel: 1.05,
      Premium_Tire: 0.62,
      Rubber_Exterior: 0.65,
      Rubber_Exterior_Fade: 0.65,
    },
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: 0.038,
      outerLength: 0.62,
      innerRadius: 0.017,
      innerLength: 0.36,
      shockRadius: 0.020,
      lightColor: 0x38bdf8,
      nozzleOffsets: (box) => {
        return []; // 纯电无排气管，不喷尾焰（保留氮气辉光）
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.30, 0.36, 0),
    },
  });
}

/**
 * 加载 W Motors Lykan HyperSport 成品 GLB 模型（assets/models/lykan_hypersport.glb）
 * 作者 amogusstrikesback2（Sketchfab）· CC-BY 4.0；Neon Edition 黑蓝霓虹涂装。
 * 与 Jesko 同源 FBX 结构：wheelFL/FR/BL/BR + 独立 _tire / _caliper 节点，
 * 卡钳不进旋转组保持静止；车头朝 -Z，绕 Y 轴旋 -90° 对齐 +X。
 */
export function loadLykanHyperSportGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/lykan_hypersport.glb',
    logTag: '[Lykan HyperSport GLB]',
    rootName: 'LykanHyperSportHypercar',
    prefix: 'LykanHyperSport',
    targetLength: DEFAULT_TARGET_LENGTH,
    rotationY: -Math.PI * 0.5,
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['wheelFL', 'wheelFL_tire'] },
      { id: 'FR', nodeNames: ['wheelFR', 'wheelFR_tire'] },
      { id: 'RL', nodeNames: ['wheelBL', 'wheelBL_tire'] },
      { id: 'RR', nodeNames: ['wheelBR', 'wheelBR_tire'] },
    ],
    spoilerNodeName: 'detach_wing_25',
    noCastShadowMaterials: new Set([
      'glass',
      'glass_lens',
      'tiled_grid',
      'emissive_ID_rear',
      'emissive_ID_thirdlight',
    ]),
    envMapRules: {
      carpaint: 1.1,
      carpaint02: 0.95,
      carpaint_custom01: 1.15,
      details: 1.0,
      details_02: 1.0,
      details_normal: 1.0,
      details_normal_02: 1.0,
      tiled_carbon: 1.0,
      glass: 1.2,
      glass_lens: 1.15,
      rims: 0.7,
      rims_colour: 0.7,
      wheel_neon: 1.2,
      calipers_garage: 1.0,
      tires: 0.62,
    },
    // Tanis 要求：轮毂白色部分改黑色（保留蓝色霓虹圈 wheel_neon 与轮胎原样）
    colorScaleRules: {
      rims: 0.06,
      rims_colour: 0.06,
      calipers_garage: 0.08,
    },
    nodeMaterialColorScaleRules: [
      { nodeIncludes: 'wheel', material: 'details_normal', scale: 0.08 },
    ],
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: 0.034,
      outerLength: 0.6,
      innerRadius: 0.015,
      innerLength: 0.36,
      shockRadius: 0.019,
      lightColor: 0x38bdf8,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.12; // 斜切六边形排气口（儿子红圈）
        return [
          new THREE.Vector3(x, 0.44, -0.30),
          new THREE.Vector3(x, 0.44, 0.30),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.3, 0.32, 0),
    },
  });
}

/**
 * 加载 2005 Ford Mustang GT 成品 GLB（assets/models/2005_ford_mustang_gt.glb）
 * 作者 Ricy（Sketchfab）· CC-BY 4.0；黑色 S197 车身、白色内饰。
 * 独立轮节点 FrdPerofrmcRim* + tire*（前轴 z=+1.32、后轴 z=-1.16）；
 * 车头朝 +Z，绕 Y 轴旋 +90° 对齐展厅 +X。统一车长 4.72m（AGENTS 规范）。
 */
export function loadFordMustangGtGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/2005_ford_mustang_gt.glb',
    logTag: '[Ford Mustang GT GLB]',
    rootName: 'FordMustangGtHypercar',
    prefix: 'MustangGt',
    targetLength: DEFAULT_TARGET_LENGTH,
    rotationY: Math.PI * 0.5,
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['FrdPerofrmcRim003', 'tire003'] },
      { id: 'FR', nodeNames: ['FrdPerofrmcRim', 'tire'] },
      { id: 'RL', nodeNames: ['FrdPerofrmcRim002', 'tire002'] },
      { id: 'RR', nodeNames: ['FrdPerofrmcRim001', 'tire001'] },
    ],
    noCastShadowMaterials: new Set([
      'Glass_Clear', 'redglass', 'tintedglass', 'Material_1039', 'Material_1052', 'Material_300',
    ]),
    envMapRules: {
      Carpaint_Flakes_Ruby: 1.05,
      Material_205: 1.1,
      Aluminium_Clean2: 1.05,
      Glass_Clear: 1.2,
      rubbr1: 0.62,
      rubbr2: 0.65,
    },
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: 0.036,
      outerLength: 0.6,
      innerRadius: 0.016,
      innerLength: 0.36,
      shockRadius: 0.02,
      lightColor: 0xf97316,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.28;
        return [
          new THREE.Vector3(x, 0.30, -0.55),
          new THREE.Vector3(x, 0.30, 0.55),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.3, 0.3, 0),
    },
  });
}

/**
 * 加载 Dodge Challenger Demon 成品 GLB（assets/models/dodge_challenger_demon__free_model.glb）
 * 作者 javadbayat（Sketchfab）· CC-BY 4.0；暗红宽体车身。
 * materialmerger 合并网格、无独立轮节点：按几何实测轮心标定四轮包络拆分旋转。
 * 轮心由轮辋外圈（pCube156SG2）与轮胎（pCylinder13SG）包围盒中心实测：
 * 前轴 x=1.489、后轴 x=-1.375、cy=0.331（胎径 0.663，胎底贴地 y=0），
 * 左右胎面中心 z=-0.739/+0.705（模型左右不对称）。旧标定偏 4~6cm 且
 * 半径 0.282 截断胎顶，导致旋转轴偏心摆动，2026-12-29 按实测修正。
 * 车头朝 -Z，绕 Y 轴旋 -90° 对齐 +X。
 */
export function loadDodgeChallengerDemonGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/dodge_challenger_demon__free_model.glb',
    logTag: '[Dodge Challenger Demon GLB]',
    rootName: 'DodgeChallengerDemonHypercar',
    prefix: 'ChallengerDemon',
    targetLength: DEFAULT_TARGET_LENGTH,
    rotationY: -Math.PI * 0.5,
    // pCube156SG2 是轮辋外圈，材质无 baseColor 默认纯白，看着像白边胎；
    // Demon 原厂轮毂为黑色，压暗到近黑。
    colorScaleRules: { pCube156SG2: 0.07 },
    // pCube156SG 为红色卡钳，排除出旋转组保持静止
    manualWheelExcludeMaterials: new Set(['pCube156SG']),
    manualWheelSpecs: [
      { id: 'FL', cx: 1.489, cy: 0.331, cz: -0.739, r: 0.345, halfWidth: 0.17 },
      { id: 'FR', cx: 1.489, cy: 0.331, cz: 0.705, r: 0.345, halfWidth: 0.17 },
      { id: 'RL', cx: -1.375, cy: 0.331, cz: -0.739, r: 0.345, halfWidth: 0.17 },
      { id: 'RR', cx: -1.375, cy: 0.331, cz: 0.705, r: 0.345, halfWidth: 0.17 },
    ],
    envMapRules: {
      pCube157SG: 1.05,
      pPipe1SG: 0.62,
      pCylinder13SG: 0.7,
    },
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: 0.038,
      outerLength: 0.62,
      innerRadius: 0.017,
      innerLength: 0.37,
      shockRadius: 0.021,
      lightColor: 0xef4444,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.22;
        return [
          new THREE.Vector3(x, 0.26, -0.53),
          new THREE.Vector3(x, 0.26, 0.53),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.3, 0.28, 0),
    },
  });
}

/**
 * 加载 2018 Ford F-150 Raptor 成品 GLB（assets/models/2018_ford_f-150_raptor.glb）
 * 作者 Galaxy Car Showroom（Sketchfab）· CC-BY 4.0；蓝色猛禽皮卡。
 * 独立轮组 Wheel_98 / Wheel (1..3)（前轴 z=-1.72、后轴 z=+1.72）；
 * 车头朝 -Z，绕 Y 轴旋 -90° 对齐 +X。统一车长 4.72m（AGENTS 规范，
 * 与其他展车同比例；真实车长 5.9m 在赛道上会过宽，故不放大）。
 */
export function loadFordF150RaptorGlbModel(materials, options = {}) {
  return loadShowroomGlbModel(materials, {
    url: options.url || './assets/models/2018_ford_f-150_raptor.glb',
    logTag: '[Ford F-150 Raptor GLB]',
    rootName: 'FordF150RaptorHypercar',
    prefix: 'F150Raptor',
    targetLength: DEFAULT_TARGET_LENGTH,
    rotationY: -Math.PI * 0.5,
    wheelNodeGroups: [
      { id: 'FL', nodeNames: ['Wheel_98'] },
      { id: 'FR', nodeNames: ['Wheel_(2)_107'] },
      { id: 'RL', nodeNames: ['Wheel_(1)_116'] },
      { id: 'RR', nodeNames: ['Wheel_(3)_125'] },
    ],
    // F-150_Rim 无 baseColor 默认纯白，原厂为机加工银灰，压到银灰
    colorScaleRules: { 'F-150_Rim': 0.42 },
    noCastShadowMaterials: new Set([
      'Glass_Parts', 'Red_Glass', 'glass_18',
    ]),
    envMapRules: {
      'F-150_Paint': 1.05,
      Chrome: 1.15,
      Glass_Parts: 1.2,
      Offroad_Tires: 0.62,
      'F-150_Rim': 1.05,
      'F-150_Rim_1': 1.0,
    },
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: 0.04,
      outerLength: 0.62,
      innerRadius: 0.018,
      innerLength: 0.37,
      shockRadius: 0.022,
      lightColor: 0x38bdf8,
      nozzleOffsets: (box) => {
        const x = box.min.x + 0.20;
        return [
          new THREE.Vector3(x, 0.35, -0.60),
          new THREE.Vector3(x, 0.35, 0.60),
        ];
      },
      lightPos: (box) => new THREE.Vector3(box.min.x - 0.3, 0.36, 0),
    },
  });
}

/* ------------------------------------------------------------------ */
/* 2026-12-29 儿子清单第一批 12 辆（面数友好）：配置驱动通用加载        */
/* ------------------------------------------------------------------ */

// 注意：卡钳是 wheelFL_caliper 这样的同级节点，旧正则 ^wheelFL([._]|$)
// 会把 _caliper 一起匹配进旋转组（标致/FXX K/Nilu27/Jesko/Devel 五辆
// 卡钳跟着转，儿子反馈后全车审计定位）。只认轮组与轮胎的精确节点名。
const STD_WHEELS = ['FL', 'FR', 'BL', 'BR'].map((id) => ({
  id,
  patterns: [new RegExp(`^wheel[_]?${id}$`, 'i'), new RegExp(`^wheel[_]?${id}_tire$`, 'i')],
}));
const BONE_WHEELS = ['FL', 'FR', 'BL', 'BR'].map((id) => ({
  id,
  patterns: [new RegExp(`^wheel[_]?${id}([._]?\\d+)?$`, 'i')],
}));

export const GENERIC_GLB_CARS = {
  'peugeot-inception': { url: './assets/models/2023_peugeot_inception_concept.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: STD_WHEELS, exhaust: [] }, // 纯电无排气
  // Furai/Apollo/LaFerrari 尾焰锚点按可见包围盒归一化后的新尺寸重标
  // （旧锚点是辉光条撑大包围盒、车身压小时标的，按比例换算）
  'mazda-furai': { url: './assets/models/mazda_furai.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: BONE_WHEELS, exhaust: [[-2.18,0.55,0]], flameRadius: 0.055 }, // 单根大口径中置排气（儿子红圈）
  'ford-gt': { url: './assets/models/2017_ford_gt.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: [{id:'FL',patterns:[/^Wheel_105$/]},{id:'FR',patterns:[/^Wheel[ _]\(1\)_118$/]},{id:'BL',patterns:[/^Rear[ _]Wheels_131$/]},{id:'BR',patterns:[/^Rear[ _]Wheels[ _]\(1\)_144$/]}], exhaust: [[-2.24,0.65,-0.14],[-2.24,0.65,0.14]], },
  'de-tomaso-p72': { url: './assets/models/de_tomaso_p72.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: BONE_WHEELS, exhaust: [[-2.14,0.32,-0.46],[-2.14,0.32,0.46]], },
  'porsche-918-asphalt': { url: './assets/models/2026_porsche_918_spyder_asphalt_edition.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('rims_wheel'+id+'_UV1_rims'),new RegExp('tires_wheel'+id+'_tire')]})), exhaust: [[-1.02,1.065,-0.30],[-1.02,1.065,0.30]], flameTiltDeg: 20 }, // 顶出排气：发动机盖双小圆管（儿子红圈），火焰上倾20°
  // Material.012 是 tiled_carbon 饰件（侧裙/前铲/鳍片/车顶条），与车身共用
  // 银白贴图且不在涂装清单内，原厂橙下呈白色；儿子要求白色部分改黑（车轮
  // Material.014/.009 不动），压暗为碳纤黑，涂装换色时饰件保持黑
  'apollo-evo': { url: './assets/models/apollo_project_evo.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: BONE_WHEELS, colorScaleRules: { 'Material.012': 0.07 }, exhaust: [[-2.19,0.74,-0.13],[-2.19,0.74,0.13],[-2.19,0.60,0]], }, // 三出品字形（儿子红圈）
  // Material.006 全是 lights_*_glows 辉光面，加色混合仍在尾灯处留半透明
  // 薄片（Tanis 反馈）；同 Battista 直接隐藏辉光面，尾灯本体不受影响
  'ferrari-laferrari': { url: './assets/models/ferrari_laferrari.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: BONE_WHEELS, hideNodeIncludes: ['glows'], exhaust: [[0.28,-0.78],[0.28,-0.64],[0.28,0.64],[0.28,0.78]], },
  'mclaren-w1': { url: './assets/models/mclaren_w1.glb', rotationY: -Math.PI * 0.5, staticWheelChildPatterns: [/^brake\d*$/i], keepWheelChildPatterns: [/^brake_disc\d*$/i], wheelNodePatterns: ['tire','tire001','tire003','tire004'].map((n,i)=>({id:['FL','FR','BL','BR'][i],patterns:[new RegExp('^'+n+'$')]})), exhaust: [[-2.24,0.60,-0.13],[-2.24,0.60,0.13]], },
  // underside.007 未设 baseColorFactor 纯白（同族车车底全深色），压暗为深灰
  'ferrari-fxxk-real': { url: './assets/models/ferrari_fxx-k.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: STD_WHEELS, colorScaleRules: { 'underside.007': 0.08 }, exhaust: [[-2.14,0.37,-0.66],[-2.14,0.37,0.66]], },
  'nilu27': { url: './assets/models/2024_nilu_27_3000th_model.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: STD_WHEELS, exhaust: [[-2.20,0.88,-0.09],[-2.20,0.88,0.09],[-2.20,0.76,0]], },
  // Jesko Sadair's Spear 轮胎贴图已重传恢复（2026-12-30 核验 8/8 完好），
  // 显示轮胎原色/胎纹，不再压黑。
  'jesko-sadairs-spear': {
    url: './assets/models/koenigsegg_sadairs_spear.glb', rotationY: -Math.PI * 0.5,
    wheelNodePatterns: STD_WHEELS,
    // 儿子指定：轮辐改照片里的深青铜棕金属色（与车身同色系），碳纤轮唇保留
    materialTintRules: { rims: { color: 0x5e3a21, metalness: 0.85, roughness: 0.42, envMapIntensity: 1.15 } },
    exhaust: [[-2.22,0.55,-0.10],[-2.22,0.55,0.10]],
  },
  // Devel Sixteen：儿子要求轮毂除金色部分外改黑（白银轮辐压黑、金色点缀保留）
  'devel-sixteen': {
    url: './assets/models/devel_sixteen.glb', rotationY: -Math.PI * 0.5,
    wheelNodePatterns: STD_WHEELS, goldKeepDarkenMaterials: ['rims.001'],
    nodeMaterialColorScaleRules: [{ nodeIncludes: 'wheel', material: 'details_normal.001', scale: 0.08 }],
    exhaust: [[-2.24,0.58,-0.28],[-2.24,0.58,0.28]], flameRadius: 0.05,
  },
  /* 第二批 5 辆（2026-12-30）：替换最后 4 个虚构槽位 + 新增 F80 */
  // Fenomeno 为蒙皮模型：轮网格绑 Wheel_* 骨骼（车头 +Z），卡钳独立骨骼静止
  'lamborghini-fenomeno': {
    url: './assets/models/2026_lamborghini_fenomeno.glb', rotationY: Math.PI * 0.5,
    wheelBonePatterns: [
      { id: 'FL', patterns: [/^Wheel[ _]Front[ _]L/] },
      { id: 'FR', patterns: [/^Wheel[ _]Front[ _]R/] },
      { id: 'BL', patterns: [/^Wheel[ _]Rear[ _]L/] },
      { id: 'BR', patterns: [/^Wheel[ _]Rear[ _]R/] },
    ],
    noCastShadowMaterials: ['GlassMtl', 'GlassRed'],
    exhaust: [[-2.22,0.73,-0.13],[-2.22,0.73,0.13]],
  },
  // Ddiaz 两台：3DWheel Front/Rear L/R 独立轮组，Calliper 组独立静止（车头 +Z）
  'bugatti-tourbillon': {
    url: './assets/models/2026_bugatti_tourbillon.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: [
      { id: 'FL', patterns: [/^3DWheel[ _]Front[ _]L$/] },
      { id: 'FR', patterns: [/^3DWheel[ _]Front[ _]R$/] },
      { id: 'BL', patterns: [/^3DWheel[ _]Rear[ _]L$/] },
      { id: 'BR', patterns: [/^3DWheel[ _]Rear[ _]R$/] },
    ],
    exhaust: [[-2.20,0.50,-0.52],[-2.20,0.50,-0.72],[-2.20,0.50,0.52],[-2.20,0.50,0.72]],
  },
  'pagani-huayra-r-evo': {
    url: './assets/models/2025_pagani_huayra_r_evo_roadster.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: [
      { id: 'FL', patterns: [/^3DWheel[ _]Front[ _]L$/] },
      { id: 'FR', patterns: [/^3DWheel[ _]Front[ _]R$/] },
      { id: 'BL', patterns: [/^3DWheel[ _]Rear[ _]L$/] },
      { id: 'BR', patterns: [/^3DWheel[ _]Rear[ _]R$/] },
    ],
    exhaust: [[-2.24,0.50,-0.065],[-2.24,0.50,0.065],[-2.24,0.41,-0.065],[-2.24,0.41,0.065]],
  },
  // McLaren F1：WHEELS 下散布 polySurface，按象限归组；BREMBO 卡钳静止，
  // BREAKS 刹车盘随轮转；轮胎贴图已重传恢复（25/25 完好），显示原色（车头 +Z）
  'mclaren-f1': {
    url: './assets/models/1993_mclaren_f1.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { parentName: 'WHEELS', excludeMaterials: ['BREMBO'] },
    exhaust: [[-2.16,0.33,-0.20],[-2.16,0.33,-0.07],[-2.16,0.33,0.07],[-2.16,0.33,0.20]],
  },
  // Ferrari F80：车长沿 X、车头 -X，绕 Y 旋 180°；轮件按材质象限归组
  // （RIMM 轮毂 + Wheel1A 轮胎，卡钳 CLAIP/CalliperGloss 不入组静止），
  // 贴图已随完好原模减面恢复（6/6 完好），轮胎/格栅显示原色；
  // 隐藏原点杂散 RIMM 小件（在车身下方）
  'ferrari-f80': {
    url: './assets/models/ferrari_f80.glb', rotationY: Math.PI,
    wheelQuadrantNodes: {
      materials: ['RIMM', 'Ferrari_LaFerrariAperta70thAnniversary_2017_Wheel1A_3D_3DWheel1A_Material'],
    },
    hideNodePatterns: [/^polySurface(27|248|260|466|535|678)_RIMM/],
    exhaust: [[-2.24,0.50,-0.11],[-2.24,0.50,0.11]],
  },
  /* 2026-12-30 儿子清单第二波 10 辆（面数友好，探针实测） */
  'toyota-ae86': {
    url: './assets/models/1985_toyota_sprinter_trueno_ae86_project_d.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['truenoMAT_Tire_Hub_073', 'tireMAT_Tyre_0014', 'truenoMAT_Tire_Disk_089'] },
    exhaust: [[-2.32, 0.22, -0.55]],
  },
  'mercedes-silver-lightning': {
    url: './assets/models/2011_mercedes-benz_silver_lightning_concept.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^LUV1wheel'+id+'__')]})),
    exhaust: [],
  },
  'vencer-sarthe': {
    url: './assets/models/2013_vencer_sarthe.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('wheel'+id+'_(tire|rims|details)')]})),
    exhaust: [[-2.24,0.34,-0.70],[-2.24,0.34,0.70]],
  },
  'apollo-ie': {
    url: './assets/models/2017-2020_apollo_intensa_emozione.glb', rotationY: -Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^WHEEL_'+id+'_LOD_A_(ROTOR|TYRE|WHEEL)_')]})),
    exhaust: [[-2.30,0.62,-0.13],[-2.30,0.62,0.13],[-2.30,0.50,0]],
  },
  'vw-idr': {
    url: './assets/models/2019_volkswagen_id.r.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['2019_volkswagen_idr_wheel.etc.png', 'car_tyre_tread.etc.png', 'car_rotor_03.etc.png'] },
    // z+ 侧前后轮镜像件光照异常整轮浅银色：双面渲染 + 该侧材质压暗对齐
    wheelSideTune: { zSign: 1, colorScale: { '2019_volkswagen_idr_wheel.etc.png': 0.42, 'car_tyre_tread.etc.png': 0.10, 'car_rotor_03.etc.png': 0.35 }, envMapIntensity: 0.05, metalness: 0.0, roughness: 0.95, frontSideMaterials: ['2019_volkswagen_idr_wheel.etc.png'], radialDarken: { material: '2019_volkswagen_idr_wheel.etc.png', inner: 0.185, outer: 0.212, factor: 0.22 } },
    doubleSideMaterials: ['2019_volkswagen_idr_wheel.etc.png', 'car_tyre_tread.etc.png', 'car_rotor_03.etc.png'],
    exhaust: [],
  },
  'byd-yangwang-u9': {
    url: './assets/models/2024_byd_yangwang_u9.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['MAT_Tire_Hub', 'MAT_Tire_Disk', 'Lamborghini_HuracanPerformanteSpyder_2019_Wheel1A_3D_3DWheel1A_Material'] },
    exhaust: [],
  },
  'lamborghini-temerario': {
    url: './assets/models/2025_lamborghini_temerario.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['Lamborghini_LB634_2024_Wheel1A_3D_3DWheel1A_Material'] },
    exhaust: [[-2.30,0.78,-0.14],[-2.30,0.78,0.14]],
  },
  'pininfarina-battista': {
    url: './assets/models/automobili_pininfarina_battista.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation$')]})),
    // Material.003 全是辉光面（lights_*_glows），加色混合仍留淡淡薄片；
    // 直接隐藏辉光面，灯带本体是其他材质不受影响
    hideNodeIncludes: ['glows'],
    exhaust: [],
  },
  'lamborghini-countach-lpi': {
    url: './assets/models/lamborghini_countach_lpi_800-4.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation$')]})),
    colorScaleRules: { 'detach_door_L_55_pivot_Plastic__0': 0.25 },
    exhaust: [[-2.32,0.32,-0.13],[-2.32,0.32,0.13]],
  },
  'lamborghini-temerario-gt3': {
    url: './assets/models/lamborghini_temerario_gt3.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: [
      { id: 'FL', patterns: [/^WHEEL_LF_/, /^DISC_LF_/] },
      { id: 'FR', patterns: [/^WHEEL_RF_/, /^DISC_RF_/] },
      { id: 'BL', patterns: [/^WHEEL_LR_/, /^DISC_LR_/] },
      { id: 'BR', patterns: [/^WHEEL_RR_/, /^DISC_RR_/] },
    ],
    exhaust: [[-2.26,0.72,-0.11],[-2.26,0.72,0.11]],
  },
  /* 2026-12-30 第二波减面 3 辆 */
  'nissan-gtr-r35': {
    url: './assets/models/2017_nissan_gt-r_r35.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['NNissan_GTRNismoNRewardRecycled_2017_Wheel1A_3D_3DWheel1_d95be4f1', 'wM_RimBadge_Max1', 'wM_Rim_NoTint_Max1', 'wM_Rim_Main_Max1', 'wM_Rim_Secondary_Max1'] },
    exhaust: [[-2.30,0.30,-0.68],[-2.30,0.30,-0.52],[-2.30,0.30,0.52],[-2.30,0.30,0.68]],
  },
  'ferrari-499p': {
    url: './assets/models/ferrari_499p.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['EXT_Tyre.001', 'Wheels.001', 'RIMS.001', 'brake_disk.001'], pivotFitMaterial: 'EXT_Tyre.001',
      // 逐部件圆化系数（半径随角度实测：胎面差4mm/轮毂差8mm，刹车盘偏心对齐）
      wheelCircularize: { 'EXT_Tyre.001': [1.0049, 0.9948], 'RIMS.001': [1.0134, 0.9866], 'brake_disk.001': [1, 1], 'Wheels.001': [1, 1] } },
    exhaust: [[-2.30,0.55,-0.12],[-2.30,0.55,0.12]],
  },
  'rimac-nevera-r': {
    url: './assets/models/2025_rimac_nevera_r.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: [
      { id: 'FL', patterns: [/^3DWheel[ _]Front[ _]L/] },
      { id: 'FR', patterns: [/^3DWheel[ _]Front[ _]R/] },
      { id: 'BL', patterns: [/^3DWheel[ _]Rear[ _]L/] },
      { id: 'BR', patterns: [/^3DWheel[ _]Rear[ _]R/] },
    ],
    exhaust: [],
  },
  // Mustang RTR Spec 5-FD 漂移赛车：纯色/livery01 双皮肤同几何，骨骼轮组。
  // 狂野飙车系贴图打包：metallicRoughness 贴图 B≈255/G≈80、specular 贴图纯白，
  // 按 glTF 解读全车变镜面铬（透明翻面灾难）；摘除 PBR 贴图改标量 + 双面渲染。
  'ford-mustang-rtr': {
    url: './assets/models/ford_mustang_rtr_spec_5-fd.glb', rotationY: Math.PI * 0.5,
    // 节点带负缩放+旋转，几何 AABB 膨胀数倍，必须逐顶点算真包围盒，
    // 否则车偏小、悬空 0.125m、尾焰离车尾很远（2026-12-30 实测）
    preciseBounds: true,
    wheelNodePatterns: ['FL', 'FR', 'BL', 'BR'].map((id) => ({ id, patterns: [new RegExp('^bone_wheel_' + id + '_rotation(_\\d+)?$')] })),
    materialTintRules: Object.fromEntries([
      ['car_Ford_Mustang_RTR_Spec_5-FD_details', { metalness: 0.35, roughness: 0.36, color: 0x959595, neutralTone: 0.42 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_details_normal', { metalness: 0.35, roughness: 0.36, color: 0x959595, neutralTone: 0.42 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_carpaint', { metalness: 0.15, roughness: 0.35 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_carpaint_02', { metalness: 0.1, roughness: 0.5 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_stripes', { metalness: 0.1, roughness: 0.5 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_stickers', { metalness: 0.1, roughness: 0.5 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_tiled_carbon', { metalness: 0.2, roughness: 0.5 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_tiled_grid', { metalness: 0.1, roughness: 0.7 }],
      ['car_Ford_Mustang_RTR_Spec_5-FD_glass', { metalness: 0.0, roughness: 0.15 }],
      ['shared_tires_racing', { metalness: 0.0, roughness: 0.9 }],
      ['shared_calipers_01', { metalness: 0.3, roughness: 0.5 }],
      ['shared_licenseplate', { metalness: 0.0, roughness: 0.6 }],
      ['shared_underside_chassis', { metalness: 0.1, roughness: 0.85 }],
    ].map(([name, rule]) => [name, { stripPbrMaps: true, specularIntensity: 0.25, envMapIntensity: 0.45, ...rule }])),
    colorScaleRules: { shared_tires_racing: 0.3 },
    doubleSideMaterials: [
      'car_Ford_Mustang_RTR_Spec_5-FD_details',
      'car_Ford_Mustang_RTR_Spec_5-FD_details_normal',
      'car_Ford_Mustang_RTR_Spec_5-FD_carpaint',
      'car_Ford_Mustang_RTR_Spec_5-FD_carpaint_02',
      'car_Ford_Mustang_RTR_Spec_5-FD_stripes',
      'car_Ford_Mustang_RTR_Spec_5-FD_stickers',
      'car_Ford_Mustang_RTR_Spec_5-FD_tiled_carbon',
      'car_Ford_Mustang_RTR_Spec_5-FD_tiled_grid',
      'car_Ford_Mustang_RTR_Spec_5-FD_glass',
      'shared_underside_chassis',
      // 负缩放节点绕序翻转，轮胎/卡钳/刹车盘单面渲染法线反了（胎面发亮穿帮）
      'shared_tires_racing',
      'shared_calipers_01',
      'car_Ford_Mustang_RTR_Spec_5-FD_emissive_mesh_brakesonly',
      'shared_licenseplate',
    ],
    exhaust: [[-2.34, 0.35, -0.63], [-2.34, 0.35, -0.51], [-2.34, 0.35, 0.51], [-2.34, 0.35, 0.63]],
  },
  /* 2026-12-31 儿子惦记的 10 辆（meshopt HQ 压缩，Tuatara 225k->90k 减面） */
  'mazda-rx7': { url: './assets/models/2002_mazda_rx-7_spirit-r.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['Vehicle_Exterior_mm_wheel','Vehicle_Exterior_mm_tyre','Vehicle_Exterior_mm_rotor'] }, exhaust: [[-2.28,0.32,0.55]] },
  'nissan-r34': { url: './assets/models/nissan_skyline_r34_gt-r.glb', rotationY: Math.PI * 0.5, rimMaterialName: 'Material.012', pureWheelMaterials: ['Material.012','Material.010'], tireSubsetMaterials: ['Material.003'], exhaust: [[-2.28,0.32,0.55]] }, // 合并网格：轮毂.012/轮胎.010 纯轮拆分，.003 含轮拱只拆包络内，红卡钳.015 不进旋转组
  'mercedes-g63': { url: './assets/models/2015_mercedes-benz_g-class_g_63_amg.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^3DWheel[ _]'+(id[0]=='F'?'Front':'Rear')+'[ _]'+id[1]+'$')]})), exhaust: [[-2.28,0.35,-0.55],[-2.28,0.35,0.55]] },
  'porsche-911-gt3rs': { url: './assets/models/porsche_911_gt3_rs_991.1_16.glb', rotationY: Math.PI * 0.5, rimMaterialName: 'Rim1Mtl', pureWheelMaterials: ['Rim1Mtl','Tyre1Mtl','Rotor1Mtl'], exhaust: [[-2.28,0.35,-0.18],[-2.28,0.35,0.18]] }, // 合并网格按材质拆四轮，Caliper1Mtl 不进旋转组（旧象限归组把整组轮挂单枢轴乱飞）
  'ferrari-sf90': { url: './assets/models/2020_ferrari_sf90_stradale.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^3DWheel[ _]'+(id[0]=='F'?'Front':'Rear')+'[ _]'+id[1]+'$')]})), staticWheelChildPatterns: [/SM_Brake_(FL|FR|RL|RR)/], exhaust: [[-2.28,0.72,-0.22],[-2.28,0.72,0.22]] }, // 卡钳 SM_Brake_* 摘出轮组静止，Disk/Hub 随轮转
  'lamborghini-revuelto': { url: './assets/models/free_lamborghini_revuelto.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^Wheel_'+id+'$')]})), staticWheelChildPatterns: [/_Caliper_\d+$/], exhaust: [[-2.28,0.78,-0.20],[-2.28,0.78,0.20]] }, // 卡钳 Wheel_*_Caliper_0 摘出轮组静止，Brake_rotor 随轮转
  'czinger-21c': { url: './assets/models/asphalt_8_czinger_21c.glb', rotationY: Math.PI * 0.5, materialTintRules: { 'Material.006': { opaque: true }, 'Material.003': { color: 0x4a4f55, metalness: 0.65, roughness: 0.42 }, 'wheelBL_dcarbone_fiber__0': { color: 0x35393f, metalness: 0.5, roughness: 0.45 } }, materialCloneRules: [{ from: 'wheelBL_dcarbone_fiber__0', to: 'czinger_carpaint', nodePatterns: [/^chassis_/, /^detach_door/] }], wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation$')]})), exhaust: [[-2.28,0.55,-0.15],[-2.28,0.55,0.15]] },
  'rimac-nevera': { url: './assets/models/2021_rimac_nevera.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^wheel_'+id+'$')]})), staticWheelChildPatterns: [/BRAKE_CALIPER/], exhaust: [] },
  'bugatti-bolide': { url: './assets/models/2021_bugatti_bolide.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^wheel_'+id+'$')]})), staticWheelChildPatterns: [/BRAKE_CALIPER/], exhaust: [[-2.28,0.55,0]], flameRadius: 0.07 },
  'ssc-tuatara': { url: './assets/models/2019_ssc_tuatara.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { parentNames: ['Combined_Wheels_3D_','Combined_Wheels_3D_Carbon1'] }, exhaust: [[-2.28,0.55,-0.18],[-2.28,0.55,0.18]] },
  'aspark-owl': { url: './assets/models/aspark_owl.glb', rotationY: Math.PI * 0.5, rimMaterialName: 'TREAD', pureWheelMaterials: ['TREAD','TWALL','DISC','material'], exhaust: [] },
  'ferrari-daytona-sp3': { url: './assets/models/ferrari_daytona_sp3.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['Ferrari_DaytonaSP3_2022_Wheel1A_3D_3DWheel1A_Material'] }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'minecraft-minecart': { url: './assets/models/minecraft_minecart.glb', rotationY: 0, targetLength: 2.0, wheelNodePatterns: [], exhaust: [] },
  'benz-patent-motorwagen': { url: './assets/models/erster_dreirad-motorwagen_von_carl_benz.glb', rotationY: Math.PI * 0.5, targetLength: 2.8, wheelNodePatterns: [{id:'FL',patterns:[/^Wheel_front/]},{id:'BL',patterns:[/^Wheel_left/]},{id:'BR',patterns:[/^Wheel_right/]}], exhaust: [] },
  'hongqi-s9': { url: './assets/models/hongqi_s9.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['S9MAT_Tire_Hub1','S9MAT_Tire_Disk1','neuma'] }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'aston-valkyrie-amr-pro': { url: './assets/models/aston_martin_valkyrie_amr_pro.glb', rotationY: Math.PI * 0.5, preciseBounds: true, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'lotus-evija': { url: './assets/models/lotus_evija.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [] },
  'lotus-evija-x': { url: './assets/models/lotus_evija_x.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['wheel','tire','rotor'] }, exhaust: [] },
  'lotus-e-r9': { url: './assets/models/lotus_e-r9_concept.glb', rotationY: -Math.PI * 0.5, manualWheelSpecs: [{id:'FL',cx:1.422,cy:0.345,cz:-0.992,r:0.36,halfWidth:0.17},{id:'FR',cx:1.422,cy:0.345,cz:0.993,r:0.36,halfWidth:0.17},{id:'RL',cx:-1.42,cy:0.361,cz:-0.984,r:0.37,halfWidth:0.18},{id:'RR',cx:-1.42,cy:0.361,cz:0.985,r:0.37,halfWidth:0.18}], manualWheelExcludeMaterials: ['chassis.0','left_front_light','right_front_light','right_rear_light','misc.4','misc.5','misc.6','misc.7','primary','wheel_lb.1','windscreen_ok.0'], exhaust: [] }, // 车头反了翻180°；四轮合并在整车跨度节点里，象限归组会把整组车底挂单枢轴一起转，改三角拆分四轮。轮心按 wheel_lb.0/.2+hub_lb.0 顶点分象限实测包围盒中心（旧标定 cx/cy/cz 偏约0.35，旋转绕错轴摆动）
  'lamborghini-scv12': { url: './assets/models/lamborghini_essenza_scv12.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'tushek-aeon-e': { url: './assets/models/tushek_aeon_e.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: STD_WHEELS, exhaust: [] },
  'tushek-aeon-r': { url: './assets/models/tushek_aeon_r_concept.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['wheel_tire_opaque','brake_rotor_opaque','wheel_rim_tint','wheel_carbon_opaque','wheel_rim_notint'] }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'koenigsegg-jesko-absolut': { url: './assets/models/koenigsegg_jesko_absolut.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { parentNames: ['Combined_Wheels_3D_','Combined_Wheels_3D_Carbon1'] }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'mclaren-senna': { url: './assets/models/mclaren_senna.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['2019_mclaren_senna_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'] }, doubleSideMaterials: ['2019_mclaren_senna_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'], wheelSideTune: { zSign: 1, colorScale: { '2019_mclaren_senna_wheel.etc.png': 0.42, 'car_tyre_tread.etc.png': 0.10, 'car_rotor_03.etc.png': 0.35 }, envMapIntensity: 0.05, metalness: 0.0, roughness: 0.95 }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'mclaren-senna-gtr': { url: './assets/models/mclaren_senna_gtr.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['2020_mclaren_senna_gtr_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'] }, doubleSideMaterials: ['2020_mclaren_senna_gtr_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'], wheelSideTune: { zSign: 1, colorScale: { '2020_mclaren_senna_gtr_wheel.etc.png': 0.42, 'car_tyre_tread.etc.png': 0.10, 'car_rotor_03.etc.png': 0.35 }, envMapIntensity: 0.05, metalness: 0.0, roughness: 0.95 }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'porsche-mission-r': { url: './assets/models/mission_r_2023.glb', rotationY: -Math.PI * 0.5, wheelQuadrantNodes: { materials: ['Vehicle_Exterior_mm_wheel','Vehicle_Exterior_mm_tyre','Vehicle_Exterior_mm_rotor'] }, exhaust: [] },
  'toyota-gr-gt': { url: './assets/models/toyota_gr_gt_prototype.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['Rims','Rims_1','Rims_2','Rims_3','Tires','Tires_1','Tires_2','Tires_3','Discs','Discs_1','Discs_2','Discs_3'] }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'hennessey-venom-f5': { url: './assets/models/hennessey_venom_f5.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['Hennessey_VenomF5_2021_Wheel1A_3D_3DWheel1A_Material'] }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'hennessey-venom-f5-revolution': { url: './assets/models/hennessey_venom_f5_revolution_coupe.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^3DWheel[ _]'+(id[0]=='F'?'Front':'Rear')+'[ _]'+id[1]+'$')]})), exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'vanda-dendrobium': { url: './assets/models/vanda_electrics_dendrobium.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [] },
  'koenigsegg-chimera': { url: './assets/models/koenigsegg_chimera.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^k:?wheel'+id+'(__|_tire__)')]})), exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'arash-imperium': { url: './assets/models/arash_imperium.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','RL','RR'].map((id,i)=>({id:['FL','FR','BL','BR'][i],patterns:[new RegExp('^(rim|Rim|Tire)_'+id+'$')]})), exhaust: [] },
  'raesr-tartarus': { url: './assets/models/raesr_tartarus.glb', rotationY: Math.PI * 0.5, preciseBounds: true,
    materialTintRules: Object.fromEntries([
      ['car_RAESR_Tartarus_details', { metalness: 0.35, roughness: 0.36, color: 0x959595, neutralTone: 0.42 }],
      ['car_RAESR_Tartarus_details_normal', { metalness: 0.35, roughness: 0.36, color: 0x959595, neutralTone: 0.42 }],
      ['car_RAESR_Tartarus_carpaint', { metalness: 0.15, roughness: 0.35 }],
      ['car_RAESR_Tartarus_carpaint_02', { metalness: 0.1, roughness: 0.5, stripBaseMap: true }], // 蓝通道云斑遮罩图非车漆贴图，摘除防上漆斑点
      ['shared_car_tire_racing', { metalness: 0.0, roughness: 0.9 }],
      ['shared_underside_chassis_01', { metalness: 0.1, roughness: 0.85 }],
      ['car_RAESR_Tartarus_glass', { metalness: 0.0, roughness: 0.15 }],
      ['shared_licenseplate', { metalness: 0.0, roughness: 0.6 }],
    ].map(([name, rule]) => [name, { stripPbrMaps: true, specularIntensity: 0.25, envMapIntensity: 0.45, ...rule }])),
    doubleSideMaterials: ['car_RAESR_Tartarus_details','car_RAESR_Tartarus_details_normal','car_RAESR_Tartarus_carpaint','car_RAESR_Tartarus_carpaint_02','shared_car_tire_racing','shared_underside_chassis_01','car_RAESR_Tartarus_glass','shared_licenseplate'], wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [] },
  'maserati-mc12': { url: './assets/models/maserati_mc12.glb', rotationY: Math.PI * 0.5, wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'maserati-mc20': { url: './assets/models/maserati_mc20.glb', rotationY: Math.PI * 0.5, materialTintRules: { '2022_Maserati_MC20_Tires': { discardInnerRadius: 0.265, roughness: 0.85 }, '2022_Maserati_MC20_Windows': { opacity: 0.82, depthWrite: false } }, manualWheelStaticUv: { material: '2022_Maserati_MC20_Misc1', uMin: 0.40, uMax: 0.74, vMin: 0.10, vMax: 0.28 }, manualWheelSpecs: [{id:'FL',cx:1.222,cy:0.352,cz:-0.827,r:0.36,halfWidth:0.17},{id:'FR',cx:1.222,cy:0.352,cz:0.827,r:0.36,halfWidth:0.17},{id:'RL',cx:-1.527,cy:0.358,cz:-0.826,r:0.37,halfWidth:0.17},{id:'RR',cx:-1.527,cy:0.358,cz:0.826,r:0.37,halfWidth:0.17}], manualWheelExcludeMaterials: ['2022_Maserati_MC20_BrakeLightsGlass2','2022_Maserati_MC20_BlackTrims1','2022_Maserati_MC20_Bianco','2022_Maserati_MC20_BrakeLights2','2022_Maserati_MC20_Mirrors','2022_Maserati_MC20_CarbonFiber','2022_Maserati_MC20_Black1','2022_Maserati_MC20_BrakeLightsGlass1','2022_Maserati_MC20_Windows','2022_Maserati_MC20_Default_Material','2022_Maserati_MC20_Grille1','2022_Maserati_MC20_Interior','2022_Maserati_MC20_UnderCarrier','2022_Maserati_MC20_Chrome1','2022_Maserati_MC20_DRLs','2022_Maserati_MC20_HeadLightsBase','2022_Maserati_MC20_WindowsTrims','2022_Maserati_MC20_BlackRoof','2022_Maserati_MC20_Grille2','2022_Maserati_MC20_Badges','2022_Maserati_MC20_BrakeLights1','2022_Maserati_MC20_HeadLightsGlass','2022_Maserati_MC20_Misc1_0','2022_Maserati_MC20_Reflectors','material'], exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'mcmurtry-speirling': { url: './assets/models/mcmurtry_speirling.glb', rotationY: Math.PI * 0.5, targetLength: 4.1, colorScaleRules: { 'Material.001': 0.55, ...Object.fromEntries(['Material.002','Material.003','Material.004','Material.005','Material.006','Material.008','Material.010','Material.012','detail_black','occblack'].map(n=>[n,0.012])) }, envMapRules: Object.fromEntries(['Material.001','Material.002','Material.003','Material.004','Material.005','Material.006','Material.008','Material.010','Material.012','detail_black','occblack'].map(n=>[n,0.45])), wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})), exhaust: [] }, // 实车仅3.45m长，默认4.72偏大缩到4.1；全车近白贴图在影棚光下过曝，压色+降环境反射
  'mercedes-amg-one': { url: './assets/models/mercedes-benz_amg_one.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['AMGMAT_Tire_Hub1','AMGMAT_Tire_Disk_012','amgprojone_tire'] }, exhaust: [[-2.28,0.55,0]] },
  'genty-akylone': { url: './assets/models/genty_akylone.glb', rotationY: -Math.PI * 0.5, materialTintRules: { 'Detachdoorr75carpaint1Mtl': { opaque: true, stripEmissive: true, metalness: 0.15, roughness: 0.38, specularIntensity: 0.4 }, 'Detachdoorr75details1Mtl': { stripEmissive: true, metalness: 0.2, roughness: 0.5 }, 'Wheelfrtyres1Mtl': { stripEmissive: true } }, manualWheelSpecs: [{id:'FL',cx:1.395,cy:0.365,cz:-0.959,r:0.375,halfWidth:0.14},{id:'FR',cx:1.395,cy:0.365,cz:0.959,r:0.375,halfWidth:0.14},{id:'RL',cx:-1.546,cy:0.365,cz:-0.959,r:0.375,halfWidth:0.14},{id:'RR',cx:-1.546,cy:0.365,cz:0.959,r:0.375,halfWidth:0.14}], manualWheelExcludeMaterials: ['Detachdoorr75carpaint1Mtl','Glassesglasswindows1Mtl'], exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'lamborghini-sesto-elemento': { url: './assets/models/lamborghini_sesto_elemento.glb', rotationY: Math.PI, manualWheelSpecs: [{id:'FL',cx:1.178,cy:0.368,cz:-0.868,r:0.375,halfWidth:0.17},{id:'FR',cx:1.178,cy:0.368,cz:0.868,r:0.375,halfWidth:0.17},{id:'RL',cx:-1.601,cy:0.37,cz:-0.896,r:0.38,halfWidth:0.17},{id:'RR',cx:-1.601,cy:0.37,cz:0.896,r:0.38,halfWidth:0.17}], manualWheelExcludeMaterials: ['Main_Body','Main_Body_red','Lamborghini_Logo','backside-Engine_down_extras','backside-Engine_triangles','backside-Engine_cylinder','backside-Engine','backside-Engine_cylinder_down_extras','backside-Engine_black','vents','Material.002','Tail_Lights','Tail_Lights_low','backside-Engine_red_thing_holder','HeadlightTaillights_glass','Material.003','headlight_metal','Material.004','Material.007','Headlights','Material','Material.006','Material.005','Headlight_glass','Material.001','brake','interior_black','interior_red','Windows','exhaust','plasticbottomplates','Material.008','engine'], exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'bentley-continental-gt3': { url: './assets/models/bentley_continental_gt3.glb', rotationY: Math.PI * 0.5, wheelQuadrantNodes: { materials: ['2020_bentley_gt3_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'] }, doubleSideMaterials: ['2020_bentley_gt3_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'], wheelSideTune: { zSign: 1, colorScale: { '2020_bentley_gt3_wheel.etc.png': 0.42, 'car_tyre_tread.etc.png': 0.10, 'car_rotor_03.etc.png': 0.35 }, envMapIntensity: 0.05, metalness: 0.0, roughness: 0.95 }, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] },
  'toyota-gr-super-sport': { url: './assets/models/toyota_gr_super_sport_concept.glb', rotationY: -Math.PI * 0.5, wheelNodePatterns: STD_WHEELS, exhaust: [[-2.28,0.45,-0.35],[-2.28,0.45,0.35]] }, // 车头反了翻180°
  'koenigsegg-cc850': { url: './assets/models/koenigsegg_cc850.glb', rotationY: 0, targetLength: 4.3, rimMaterialName: 'RUBBER_TIRE_STYLE01', pureWheelMaterials: ['RUBBER_TIRE_STYLE01','MAGSILVER_0x1b0c0615','BRAKEDISC_ROTOR3'], exhaust: [[-2.08,0.41,-0.32],[-2.08,0.41,0.32]] },
  /* 2027-01-02 儿子新一批 17 辆（83->100；Tomahawk/Biome 去重，Codalunga 减面+合并 mesh） */
  'dodge-tomahawk-vision-gt': { url: './assets/models/dodge_srt_tomahawk_s_vision_gran_turismo.glb', rotationY: 0,
    materialTintRules: { ALUMINUM_MISC: { opaque: true }, ALUMINUM_TREAD: { opaque: true }, DULLPLASTIC: { opaque: true }, BOTTOM_BADGING: { opacity: 1 } },
    rimMaterialName: 'HEADLIGHTGLASS_ENGINE', pureWheelMaterials: ['HEADLIGHTGLASS_ENGINE','RUBBER_TIRE','BRAKEDISC_SKIN4'],
    exhaust: [[-2.32,0.34,-0.18],[-2.32,0.34,-0.09],[-2.32,0.34,0],[-2.32,0.34,0.09],[-2.32,0.34,0.18]], flameRadius: 0.026 },
  'pagani-utopia': { url: './assets/models/pagani_utopia_coupe.glb', rotationY: Math.PI * 0.5, hideNodeIncludes: ['Glow'],
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})),
    exhaust: [[-2.30,0.70,-0.055],[-2.30,0.70,0.055],[-2.30,0.60,-0.055],[-2.30,0.60,0.055]] },
  'pagani-imola': { url: './assets/models/pagani_imola.glb', rotationY: Math.PI * 0.5, hideNodeIncludes: ['glows'], colorScaleRules: { 'Material.002': 0.004, 'Material.004': 0.2, 'Material.003': 0.05, 'Material.012': 0.04, 'Material.011': 0.1 }, envMapRules: { 'Material.002': 0.05, 'Material.004': 0.1, 'Material.003': 0.1, 'Material.012': 0.1 }, materialTintRules: { 'Material.002': { metalness: 0, roughness: 0.92, specularIntensity: 0.08 }, 'Material.004': { metalness: 0, roughness: 0.95, specularIntensity: 0.05 } }, // 车轮黑+其余黑（轮毂/镀铬/轮胎/底盘/碳纤/车牌），车身银见 paint factoryHex
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^bone_wheel_'+id+'_rotation([._]?\\d+)?$')]})),
    exhaust: [[-2.28,0.67,-0.055],[-2.28,0.67,0.055],[-2.28,0.57,-0.055],[-2.28,0.57,0.055]] },
  'pagani-huayra-codalunga': { url: './assets/models/pagani_huayra_codalunga.glb', rotationY: Math.PI * 0.5,
    materialTintRules: { 'Pagani_HuayraCodalunga_2022_Wheel1A_3D_3DWheel1A_Material': { whiteInnerRadius: 0.275, stripPbrMaps: true, metalness: 0.25, roughness: 0.42 } }, doubleSideMaterials: ['Pagani_HuayraCodalunga_2022_Wheel1A_3D_3DWheel1A_Material'], rimMaterialName: 'Pagani_HuayraCodalunga_2022_Wheel1A_3D_3DWheel1A_Material', pureWheelMaterials: ['Pagani_HuayraCodalunga_2022_Wheel1A_3D_3DWheel1A_Material'], // 车轮改白色：提亮轮毂/刹车盘灰区，轮胎近黑仍深
    exhaust: [[-2.30,0.57,-0.045],[-2.30,0.57,0.045],[-2.30,0.48,-0.045],[-2.30,0.48,0.045]] },
  'peugeot-9x8': { url: './assets/models/peugeot_9x8_hybrid_hypercar_lmdh.glb', rotationY: Math.PI * 0.5,
    materialCloneRules: [{ from: 'phong1', to: 'peugeot9x8_carpaint', nodePatterns: [/carpaint/i] }],
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('wheel'+id+'_(tire|rims|details)','i')]})),
    exhaust: [[-2.30,0.28,0]], flameRadius: 0.04 },
  'mercedes-biome': { url: './assets/models/mercedes_benz_biomep_class.glb', rotationY: Math.PI * 0.5, targetLength: 3.9,
    manualWheelSpecs: [{id:'FL',cx:1.253,cy:0.373,cz:-1.206,r:0.306,halfWidth:0.13},{id:'FR',cx:1.253,cy:0.373,cz:1.206,r:0.306,halfWidth:0.13},{id:'RL',cx:-1.493,cy:0.338,cz:-1.206,r:0.306,halfWidth:0.13},{id:'RR',cx:-1.493,cy:0.338,cz:1.206,r:0.306,halfWidth:0.13}],
    manualWheelExcludeMaterials: ['Material_5','Material_4','Material_6','Material_7','Material','Material_12'], exhaust: [] },
  'ferrari-f40': { url: './assets/models/ferrari_f40.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['Vehicle_Exterior_mm_wheel','Vehicle_Exterior_mm_tyre','Vehicle_Exterior_mm_rotor'] },
    doubleSideMaterials: ['Vehicle_Exterior_mm_wheel','Vehicle_Exterior_mm_tyre','Vehicle_Exterior_mm_rotor'],
    exhaust: [[-2.36,0.35,-0.09],[-2.36,0.35,0],[-2.36,0.35,0.09]], flameRadius: 0.035 },
  'ferrari-512s-modulo': { url: './assets/models/ferrari_512s_modulo.glb', rotationY: 0,
    wheelQuadrantNodes: { materials: ['EXT_Tyre','EXT_Disk','Rim_1','Rim_2','Rim_3','Glass_rim','badge','white','silver','black_shiny'] },
    exhaust: [[-2.38,0.48,-0.48],[-2.38,0.48,-0.18],[-2.38,0.48,0.18],[-2.38,0.48,0.48]] },
  'ferrari-j50': { url: './assets/models/ferrari_j50.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['LOD_A_WHEEL_mm_wheel_Mat','LOD_A_TYRE_mm_tyre_Mat','LOD_A_ROTOR_mm_rotor_Mat'] },
    doubleSideMaterials: ['LOD_A_WHEEL_mm_wheel_Mat','LOD_A_TYRE_mm_tyre_Mat','LOD_A_ROTOR_mm_rotor_Mat'],
    exhaust: [[-2.34,0.39,-0.36],[-2.34,0.39,0.36]] },
  'cadillac-cien': { url: './assets/models/cadillac_cien_concept.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('wheel'+id+'_(tire|rims|details)','i')]})),
    exhaust: [[-2.36,0.30,-0.13],[-2.36,0.30,0.13]] },
  'tvr-cerbera-speed12': { url: './assets/models/tvr_cerbera_speed_12.glb', rotationY: Math.PI * 0.5,
    rimMaterialName: 'Wheel.007', pureWheelMaterials: ['Wheel.007','Tyre_Wall.007','Tyre_Tread.007','rotor.003','hub.005','blur_lip.003'],
    exhaust: [[-0.72,0.16,-1.02],[-0.92,0.16,-1.02],[-0.72,0.16,1.02],[-0.92,0.16,1.02]] },
  'faraday-ff91': { url: './assets/models/faraday_future_ff_91_2.0_futurist_alliance.glb', rotationY: Math.PI * 0.5, targetLength: 5.0,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('^Wheel'+id+'_')]} )), exhaust: [] },
  'faraday-ffzero1': { url: './assets/models/faraday_future_ffzero1.glb', rotationY: -Math.PI * 0.5, colorScaleRules: { rims: 0.015, tires: 0.2 }, wheelNodePatterns: STD_WHEELS, exhaust: [] }, // 车轮改黑色（原白盘轮毂）
  'ginetta-g60': { url: './assets/models/ginetta_g60.glb', rotationY: Math.PI * 0.5, targetLength: 4.45,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('wheel'+id+'_(rims|tire|details)','i')]})),
    materialTintRules: { grille: { opaque: true }, rglass: { opaque: true } },
    exhaust: [[-2.30,0.17,-0.07],[-2.30,0.17,0.07]] },
  'brabham-bt62': { url: './assets/models/brabham_bt62.glb', rotationY: Math.PI * 0.5,
    wheelQuadrantNodes: { materials: ['2020_brabham_bt62_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png'] },
    doubleSideMaterials: ['2020_brabham_bt62_wheel.etc.png','car_tyre_tread.etc.png','car_rotor_03.etc.png','2020_brabham_bt62_misc.etc.png'],
    wheelSideTune: { zSign: 1, colorScale: { '2020_brabham_bt62_wheel.etc.png': 0.42, 'car_tyre_tread.etc.png': 0.10, 'car_rotor_03.etc.png': 0.35 }, envMapIntensity: 0.05, metalness: 0.0, roughness: 0.95 },
    exhaust: [[-2.32,0.38,-0.55],[-2.32,0.38,0.55]] },
  'italdesign-davinci': { url: './assets/models/italdesign_davinci.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('wheel'+id+'_(tire|rims|details)','i')]})),
    materialTintRules: { tyre: { color: 0x2a2a2a, metalness: 0.1, roughness: 0.85 } }, exhaust: [] },
  'inferno-exotic-car': { url: './assets/models/inferno_automobili_inferno_exotic_car.glb', rotationY: Math.PI * 0.5,
    wheelNodePatterns: ['FL','FR','BL','BR'].map(id=>({id,patterns:[new RegExp('wheel'+id+'_(tire|rims|carpaint02)','i')]})),
    materialTintRules: { phong7: { opaque: true } },
    exhaust: [[-2.30,0.28,-0.07],[-2.30,0.28,0.07],[-2.30,0.17,-0.07],[-2.30,0.17,0.07]] },
};

export function loadGenericGlbModel(materials, modelId, options = {}) {
  const cfg = GENERIC_GLB_CARS[modelId];
  if (!cfg) return Promise.reject(new Error(`unknown generic GLB car: ${modelId}`));
  const accent = options.accentHex ? parseInt(options.accentHex.slice(1), 16) : 0x38bdf8;
  return loadShowroomGlbModel(materials, {
    url: options.url || cfg.url,
    logTag: `[${modelId} GLB]`,
    rootName: `${modelId}Hypercar`,
    prefix: modelId.replace(/[^a-zA-Z0-9]/g, ''),
    targetLength: cfg.targetLength ?? DEFAULT_TARGET_LENGTH,
    rotationY: cfg.rotationY,
    wheelNodePatterns: cfg.wheelNodePatterns,
    wheelBonePatterns: cfg.wheelBonePatterns,
    wheelQuadrantNodes: cfg.wheelQuadrantNodes,
    rimMaterialName: cfg.rimMaterialName,
    pureWheelMaterials: cfg.pureWheelMaterials ? new Set(cfg.pureWheelMaterials) : undefined,
    tireSubsetMaterials: cfg.tireSubsetMaterials ? new Set(cfg.tireSubsetMaterials) : undefined,
    manualWheelSpecs: cfg.manualWheelSpecs,
    manualWheelExcludeMaterials: cfg.manualWheelExcludeMaterials ? new Set(cfg.manualWheelExcludeMaterials) : undefined,
    manualWheelStaticUv: cfg.manualWheelStaticUv,
    materialCloneRules: cfg.materialCloneRules,
    colorScaleRules: cfg.colorScaleRules,
    materialTintRules: cfg.materialTintRules,
    staticWheelChildPatterns: cfg.staticWheelChildPatterns,
    keepWheelChildPatterns: cfg.keepWheelChildPatterns,
    goldKeepDarkenMaterials: cfg.goldKeepDarkenMaterials,
    additiveGlowMaterials: cfg.additiveGlowMaterials,
    doubleSideMaterials: cfg.doubleSideMaterials,
    wheelSideTune: cfg.wheelSideTune,
    preciseBounds: cfg.preciseBounds,
    tireMarginOuter: cfg.tireMarginOuter,
    tireMarginInner: cfg.tireMarginInner,
    tireOuterExtra: cfg.tireOuterExtra,
    nodeMaterialColorScaleRules: cfg.nodeMaterialColorScaleRules,
    envMapRules: cfg.envMapRules,
    noCastShadowMaterials: cfg.noCastShadowMaterials
      ? new Set(cfg.noCastShadowMaterials) : undefined,
    hideNodeIncludes: ['lights_position', ...(cfg.hideNodeIncludes || [])],
    hideNodePatterns: cfg.hideNodePatterns,
    defaultEnvMapIntensity: 0.92,
    flames: {
      outerRadius: cfg.flameRadius ?? 0.034, outerLength: 0.6,
      innerRadius: (cfg.flameRadius ?? 0.034) * 0.44, innerLength: 0.36,
      shockRadius: 0.019, lightColor: accent, tiltDeg: cfg.flameTiltDeg,
      // 逐车实测排气管锚点（归一化坐标，车头 +X）：[y,z] 或 [x,y,z]；
      // 空数组 = 纯电无排气，不喷尾焰只留辉光
      nozzleOffsets: (box) => (cfg.exhaust ?? [[0.3, -0.34], [0.3, 0.34]]).map((a) => (
        a.length === 3
          ? new THREE.Vector3(a[0], a[1], a[2])
          : new THREE.Vector3(box.min.x + 0.08, a[0], a[1])
      )),
      lightPos: (box) => {
        const a = cfg.exhaust?.[0];
        const y = a ? (a.length === 3 ? a[1] : a[0]) : 0.32;
        const x = a && a.length === 3 ? a[0] - 0.3 : box.min.x - 0.3;
        return new THREE.Vector3(x, y + 0.02, 0);
      },
    },
  });
}
