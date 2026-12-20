/**
 * car-3d-zonda-r.js — Pagani Zonda R GLB 模型懒加载、自动缩放贴地与四轮独立拆分模块
 *
 * 数据源：./assets/models/pagani_zonda_r.glb
 *
 * 处理流程：
 *   1. 使用 GLTFLoader 加载成品 GLB，在控制台打印完整节点树与原始 Box3 包围盒尺寸。
 *   2. 自动归一化缩放至展厅统一车长（4.72m），对齐车头朝向（+X），将 box.min.y 精确贴合展台表面（y = 0）。
 *   3. 优先按名称匹配独立车轮节点；针对按材质合并的 Sketchfab GLB，按金色轮毂（Paint1Mtl）四象限
 *      几何中心精确拆分四组旋转轮组（胎皮 + 轮毂 + 刹车盘），将旋转中心校正至 (0,0,0) 并保持红色卡钳静止。
 *   4. 保留原厂贴图、碳纤维质感与金色轮毂材质，开启阴影与柔和 envMapIntensity 融合 RoomEnvironment。
 *   5. 在中置四出排气位置挂载通用双层等离子尾焰组，兼容「车轮飞驰」「氮气尾焰」等通用交互开关。
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TARGET_CAR_LENGTH = 4.72;

// 100% 归属车轮旋转总成的材质名（轮毂、刹车盘、轮心法兰与胎壁装饰）
const PURE_WHEEL_MATERIALS = new Set([
  'Paint1Mtl',
  'Rr1Mtl',
  'Union5Mtl',
  'Union6Mtl',
  'Union7Mtl',
  'Union8Mtl',
]);

// 同时包含车身黑碳件与四条轮胎的合并材质名
const TIRE_SUBSET_MATERIALS = new Set([
  'Meshpart3Mtl',
]);

const GLASS_MATERIALS = new Set(['Meshpart2Mtl']);
const METAL_HIGHLIGHT_MATERIALS = new Set(['Paint1Mtl', 'Union6Mtl']);
const GLOSS_CARBON_MATERIALS = new Set([
  'Meshpart4Mtl',
  'Meshpart26Mtl',
  'Meshpart1Mtl',
  'Meshpart18Mtl',
  'Meshpart3Mtl',
]);

function getMaterialName(material) {
  if (!material) return '';
  if (Array.isArray(material)) return material.map((m) => m?.name || '').join(',');
  return material.name || '';
}

function formatVec3(v) {
  return `(${v.x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})`;
}

function logNodeTree(root) {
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
  console.log(`[Zonda R GLB] Node Tree (${lines.length} nodes):\n${lines.join('\n')}`);
}

function logBox3(label, box) {
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  console.log(
    `[Zonda R GLB] ${label}: min=${formatVec3(box.min)} max=${formatVec3(box.max)} size=${formatVec3(size)} center=${formatVec3(center)}`
  );
  return { size, center };
}

/**
 * 尝试按常见节点名匹配四个独立车轮节点（供未来更换带独立轮节点的 GLB 时自动复用）
 */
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

/**
 * 将源几何体按三角面拆分到 4 个独立旋转轮组中
 * @param {THREE.Mesh} mesh 原始 GLB 子网格
 * @param {THREE.Matrix4} carRootInvMatrix carRoot 世界逆矩阵
 * @param {Array<object>} wheelSpecs 4 轮规格（center/radius/zBounds）
 * @param {'pure-wheel'|'tire-subset'} mode 拆分模式
 * @returns {Record<string, {geometry: THREE.BufferGeometry, triCount: number}>}
 */
function splitMeshTrianglesToWheels(mesh, carRootInvMatrix, wheelSpecs, mode) {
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
    if (mode === 'pure-wheel') {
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

  if (mode === 'pure-wheel') {
    mesh.visible = false;
  } else if (keepBody.triCount > 0) {
    // 保留车身碳纤三角形：保持世界变换一致，重建在 carRoot 局部坐标并挂回原网格父节点逆变换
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

/**
 * 从 Paint1Mtl（金色轮毂）网格计算四个车轮在 carRoot 空间中的精确中心、半径与轴向宽度
 */
function computeWheelSpecsFromRims(rimMeshes, carRootInvMatrix) {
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
      // 轮胎包络在轮毂基础上略向外扩 0.065m、向内侧扩 0.115m（匹配内侧宽胎壁）
      const tireMinZ = isRight ? q.zMin - 0.115 : q.zMin - 0.065;
      const tireMaxZ = isRight ? q.zMax + 0.065 : q.zMax + 0.115;
      return {
        id: q.id,
        cx,
        cy,
        cz,
        center: new THREE.Vector3(cx, cy, cz),
        rRim,
        tireOuterR: cy + 0.018,
        tireMinZ,
        tireMaxZ,
      };
    });
}

function tuneMaterialForStudio(material) {
  if (!material) return;
  const list = Array.isArray(material) ? material : [material];
  for (const mat of list) {
    if (!mat || typeof mat !== 'object') continue;
    const name = mat.name || '';
    if ('envMapIntensity' in mat) {
      if (GLASS_MATERIALS.has(name)) {
        mat.envMapIntensity = 1.45;
      } else if (METAL_HIGHLIGHT_MATERIALS.has(name)) {
        mat.envMapIntensity = 1.28;
      } else if (GLOSS_CARBON_MATERIALS.has(name)) {
        mat.envMapIntensity = 1.12;
      } else {
        mat.envMapIntensity = 0.88;
      }
      mat.needsUpdate = true;
    }
  }
}

function isMeshShadowCaster(mesh) {
  const mat = mesh.material;
  if (!mat) return false;
  const list = Array.isArray(mat) ? mat : [mat];
  return list.some((m) => !m.transparent || m.opacity > 0.3);
}

/**
 * 构建中置四出等离子尾焰（复用主展厅材质，支持「氮气尾焰」开关）
 */
function buildZondaFlames(materials, finalBox) {
  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'ZondaR_Flames';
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

  const outerPlumeGeo = createPlumeGeometry(0.032, 0.56);
  const innerPlumeGeo = createPlumeGeometry(0.015, 0.34);
  const shockRingGeo = new THREE.RingGeometry(0.005, 0.018, 20);
  shockRingGeo.rotateY(-Math.PI * 0.5);

  const nozzleX = finalBox.min.x + 0.08;
  const nozzleCenterY = finalBox.max.y * 0.43;
  const nozzleOffsets = [
    new THREE.Vector3(nozzleX, nozzleCenterY + 0.048, -0.048),
    new THREE.Vector3(nozzleX, nozzleCenterY + 0.048, 0.048),
    new THREE.Vector3(nozzleX, nozzleCenterY - 0.048, -0.048),
    new THREE.Vector3(nozzleX, nozzleCenterY - 0.048, 0.048),
  ];

  nozzleOffsets.forEach((nozzlePos, idx) => {
    const unit = new THREE.Group();
    unit.position.copy(nozzlePos);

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

  const flameLight = new THREE.PointLight(0xf59e0b, 1.15, 2.4, 2.0);
  flameLight.position.set(nozzleX - 0.34, nozzleCenterY, 0);
  flamesGroup.add(flameLight);

  return { flamesGroup, flamePlumes, flameLight };
}

/**
 * 异步加载 Pagani Zonda R GLB 模型并返回与程序化车型 100% 兼容的车模实例接口
 */
export async function loadPaganiZondaRModel(materials, options = {}) {
  const url = options.url || './assets/models/pagani_zonda_r.glb';
  const loader = new GLTFLoader();

  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  // 1. 控制台打印完整节点树与原始包围盒
  logNodeTree(gltf.scene);
  const rawBox = new THREE.Box3().setFromObject(gltf.scene);
  const { size: rawSize } = logBox3('Raw Box3', rawBox);

  // 2. 自动归一化缩放、车头朝向（+X）与精确贴地（y = 0）
  const carRoot = new THREE.Group();
  carRoot.name = 'PaganiZondaRHypercar';

  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'ZondaR_Chassis';
  carRoot.add(chassisGroup);

  const modelAnchor = new THREE.Group();
  modelAnchor.name = 'ZondaR_ModelAnchor';
  modelAnchor.add(gltf.scene);
  chassisGroup.add(modelAnchor);

  const rawLength = Math.max(rawSize.x, rawSize.z) || 1;
  const scale = TARGET_CAR_LENGTH / rawLength;
  modelAnchor.scale.setScalar(scale);
  // 原始模型在 gltf.scene（Y-up）中车头朝 +Z，绕 Y 轴旋 +90° 后对齐展厅统一车头朝向 +X
  modelAnchor.rotation.y = Math.PI * 0.5;

  carRoot.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(modelAnchor);
  modelAnchor.position.x -= (alignedBox.min.x + alignedBox.max.x) * 0.5;
  modelAnchor.position.z -= (alignedBox.min.z + alignedBox.max.z) * 0.5;
  modelAnchor.position.y -= alignedBox.min.y;

  carRoot.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(modelAnchor);
  logBox3('Normalized Box3 (min.y=0)', finalBox);

  // 3. 绑定独立四轮旋转枢轴（优先按名称匹配，否则按金色轮毂几何中心精确拆分）
  const wheelSpinGroups = [];
  const namedWheels = findNamedWheelNodes(gltf.scene);

  if (namedWheels) {
    console.log('[Zonda R GLB] Using named wheel nodes:', namedWheels.map((w) => w.name));
    wheelSpinGroups.push(...namedWheels);
  } else {
    const carRootInvMatrix = carRoot.matrixWorld.clone().invert();
    const rimMeshes = [];
    const pureWheelMeshes = [];
    const tireSubsetMeshes = [];

    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const matName = getMaterialName(obj.material);
      if (matName === 'Paint1Mtl') rimMeshes.push(obj);
      if (PURE_WHEEL_MATERIALS.has(matName)) pureWheelMeshes.push(obj);
      else if (TIRE_SUBSET_MATERIALS.has(matName)) tireSubsetMeshes.push(obj);
    });

    const wheelSpecs = computeWheelSpecsFromRims(rimMeshes, carRootInvMatrix);
    const wheelGroupMap = {};
    const wheelTriCounts = { FL: 0, FR: 0, RL: 0, RR: 0 };

    for (const w of wheelSpecs) {
      const pivot = new THREE.Group();
      pivot.name = `ZondaR_Wheel_${w.id}`;
      pivot.position.copy(w.center);
      carRoot.add(pivot);
      wheelGroupMap[w.id] = pivot;
      wheelSpinGroups.push(pivot);
    }

    const processSplit = (mesh, mode) => {
      const splitResult = splitMeshTrianglesToWheels(mesh, carRootInvMatrix, wheelSpecs, mode);
      const castShadow = isMeshShadowCaster(mesh);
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
      '[Zonda R GLB] Wheel Pivots:',
      wheelSpecs.map((w) => ({
        name: `ZondaR_Wheel_${w.id}`,
        center: formatVec3(w.center),
        rRim: Number(w.rRim.toFixed(3)),
        tireOuterR: Number(w.tireOuterR.toFixed(3)),
        tris: wheelTriCounts[w.id],
      }))
    );
  }

  // 4. 保留原厂贴图与材质，开启阴影并温和微调 envMapIntensity 融合影棚光影
  const seenMaterials = new Set();
  carRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    const cast = isMeshShadowCaster(obj);
    obj.castShadow = cast;
    obj.receiveShadow = cast;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat && !seenMaterials.has(mat)) {
        seenMaterials.add(mat);
        tuneMaterialForStudio(mat);
      }
    }
  });

  // 5. 中置四出等离子尾焰
  const { flamesGroup, flamePlumes, flameLight } = buildZondaFlames(materials, finalBox);
  chassisGroup.add(flamesGroup);

  return {
    carRoot,
    chassisGroup,
    spoilerGroup: new THREE.Group(), // 原厂固定式碳纤大尾翼，留空组避免切换报错
    flamesGroup,
    flamePlumes,
    flameLight,
    wheelSpinGroups,
    isGlb: true,
    bounds: finalBox,
  };
}
