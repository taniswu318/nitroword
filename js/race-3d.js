/**
 * race-3d.js — NitroWord 3D 极速模式
 *
 * 第三人称追车视角 · 霓虹夜赛道 · 答对加速 / 答错减半
 * 慢车与路障避让漂移 · 连对里程碑侧边倾斜斜坡飞跃 + 空中翻滚（狂野飙车9式）
 *
 * 座驾：Pagani Zonda R（assets/models/pagani_zonda_r.glb）
 * 模型作者：GT Cars: Hyperspeed（Sketchfab），CC-BY 4.0。
 * 引擎：Three.js 0.170.0，本地托管于 js/vendor/（无 CDN 依赖）。
 *
 * 本模块为增量功能：不修改 2D 模式、词库、存档结构与云同步。
 * 结算时仅通过 Store 公开接口发放 EP、标记已认识单词、记录答题数。
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadPaganiZondaRModel } from './car-3d-glb-loader.js?v=5';

/* ------------------------------------------------------------------ */
/* 常量                                                                */
/* ------------------------------------------------------------------ */

const LANES = [-3.6, 0, 3.6];
const CRUISE_SPEED = 152;
const MAX_SPEED = 322;
const COMBO_SPEEDS = [152, 180, 208, 236, 262, 288, 308, 322];
const TOTAL_QUESTIONS = 10;
const RAMP_COMBO_MILESTONES = [3, 6, 9];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
/** smootherstep：两端一阶导数均为 0，起止无速度突跳。 */
const smootherstep = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** 三次 Hermite 样条：给定两端位置与速度（对归一化 t 的导数），保证轨迹速度连续。 */
function hermite(t, p0, m0, p1, m1) {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0
    + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
}

/** 表显速度 → 世界滚动速度（单位/秒）。322 时体感为巡航两倍。 */
function worldSpeedFor(kmh) {
  const t = clamp((kmh - CRUISE_SPEED) / (MAX_SPEED - CRUISE_SPEED), 0, 1);
  return 44.7 * (1 + t);
}

function gearFor(kmh) {
  if (kmh < 170) return 3;
  if (kmh < 200) return 4;
  if (kmh < 245) return 5;
  if (kmh < 295) return 6;
  return 7;
}

/* ------------------------------------------------------------------ */
/* 程序化贴图                                                          */
/* ------------------------------------------------------------------ */

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function asphaltTexture() {
  const tex = makeCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#17181f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const v = 18 + Math.random() * 34;
      g.fillStyle = `rgb(${v},${v + 2},${v + 9})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // 车道虚线（3 车道 → 2 条分隔线），纵向占一半周期
    g.fillStyle = 'rgba(235,240,255,0.92)';
    const laneW = w / 3;
    for (const x of [laneW, laneW * 2]) g.fillRect(x - 4, 30, 8, 190);
    // 路肩实线
    g.fillStyle = 'rgba(255,214,90,0.95)';
    g.fillRect(10, 0, 7, h); g.fillRect(w - 17, 0, 7, h);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildingTexture(hue) {
  return makeCanvas(128, 256, (g, w, h) => {
    g.fillStyle = '#0b0d1c'; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 10; y += 13) {
      for (let x = 7; x < w - 10; x += 13) {
        if (Math.random() < 0.46) {
          const warm = Math.random() < 0.72;
          g.fillStyle = warm
            ? `rgba(255,${190 + Math.random() * 50 | 0},110,${0.75 + Math.random() * 0.25})`
            : `hsla(${hue},90%,72%,${0.7 + Math.random() * 0.3})`;
          g.fillRect(x, y, 7, 8);
        } else {
          g.fillStyle = 'rgba(90,110,160,0.16)';
          g.fillRect(x, y, 7, 8);
        }
      }
    }
  });
}

/**
 * 《狂野飙车9》式侧边斜坡贴图：深色金属面板 + 品红发光条纹与上指箭头。
 * 返回 { map, emissiveMap }，箭头朝画布上方 = 坡道出口方向。
 */
function rampTextures() {
  const draw = (g, w, h, emissiveOnly) => {
    g.fillStyle = emissiveOnly ? '#000000' : '#262233';
    g.fillRect(0, 0, w, h);
    if (!emissiveOnly) {
      // 金属面板拼接缝与磨损噪点
      g.strokeStyle = 'rgba(10,10,18,0.85)'; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (let i = 0; i < 2600; i++) {
        const v = 30 + Math.random() * 46;
        g.fillStyle = `rgba(${v},${v * 0.92 | 0},${v * 1.25 | 0},0.5)`;
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // 轮胎磨痕（沿行驶方向两道暗带）
      g.fillStyle = 'rgba(8,8,12,0.35)';
      g.fillRect(w * 0.3, 0, w * 0.13, h);
      g.fillRect(w * 0.57, 0, w * 0.13, h);
    }
    // 两侧品红发光纵条
    g.fillStyle = '#ff2b8a';
    g.fillRect(w * 0.035, 0, w * 0.045, h);
    g.fillRect(w * 0.92, 0, w * 0.045, h);
    g.fillStyle = emissiveOnly ? '#ff77bb' : '#ffd7ec';
    g.fillRect(w * 0.05, 0, w * 0.015, h);
    g.fillRect(w * 0.935, 0, w * 0.015, h);
    // 中央上指箭头（chevron）
    for (let i = 0; i < 2; i++) {
      const cy = h * (0.28 + i * 0.5);
      g.fillStyle = '#ff2b8a';
      g.beginPath();
      g.moveTo(w * 0.3, cy + h * 0.13);
      g.lineTo(w * 0.5, cy - h * 0.13);
      g.lineTo(w * 0.7, cy + h * 0.13);
      g.lineTo(w * 0.7, cy + h * 0.2);
      g.lineTo(w * 0.5, cy - h * 0.055);
      g.lineTo(w * 0.3, cy + h * 0.2);
      g.closePath(); g.fill();
      if (!emissiveOnly) {
        g.strokeStyle = 'rgba(255,215,236,0.9)'; g.lineWidth = 4; g.stroke();
      }
    }
  };
  const map = makeCanvas(512, 512, (g, w, h) => draw(g, w, h, false));
  const emissiveMap = makeCanvas(512, 512, (g, w, h) => draw(g, w, h, true));
  for (const tex of [map, emissiveMap]) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap };
}

function glowSpriteTexture() {
  return makeCanvas(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}

/* ------------------------------------------------------------------ */
/* 交通车（侧面轮廓拉伸 + 倒角，非方块拼凑）                            */
/* ------------------------------------------------------------------ */

const TRAFFIC_COLORS = [0xb8bcc6, 0x3a6fd8, 0xc23b2e, 0x2e8f86, 0xe8e4da, 0x54586a, 0xd98a2b, 0x6a4fd8];

function carProfileShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'suv') {
    s.moveTo(-2.25, 0.32); s.lineTo(-2.3, 0.95); s.quadraticCurveTo(-2.3, 1.12, -2.05, 1.16);
    s.lineTo(-1.15, 1.24); s.quadraticCurveTo(-0.75, 1.72, -0.25, 1.76);
    s.lineTo(1.15, 1.76); s.quadraticCurveTo(1.7, 1.72, 1.95, 1.3);
    s.lineTo(2.28, 1.05); s.quadraticCurveTo(2.36, 0.7, 2.3, 0.34);
    s.lineTo(1.62, 0.3); s.absarc(1.25, 0.32, 0.4, 0, Math.PI, false);
    s.lineTo(-0.85, 0.3); s.absarc(-1.25, 0.32, 0.4, 0, Math.PI, false);
    s.closePath();
  } else if (kind === 'hatch') {
    s.moveTo(-2.05, 0.3); s.quadraticCurveTo(-2.18, 0.72, -1.95, 0.92);
    s.lineTo(-1.0, 1.02); s.quadraticCurveTo(-0.55, 1.48, 0.05, 1.5);
    s.lineTo(0.95, 1.48); s.quadraticCurveTo(1.6, 1.42, 1.95, 0.95);
    s.quadraticCurveTo(2.14, 0.6, 2.05, 0.3);
    s.lineTo(1.55, 0.28); s.absarc(1.18, 0.3, 0.38, 0, Math.PI, false);
    s.lineTo(-0.8, 0.28); s.absarc(-1.18, 0.3, 0.38, 0, Math.PI, false);
    s.closePath();
  } else { // sedan
    s.moveTo(-2.3, 0.3); s.quadraticCurveTo(-2.42, 0.66, -2.2, 0.86);
    s.lineTo(-1.25, 0.98); s.quadraticCurveTo(-0.8, 1.42, -0.15, 1.46);
    s.lineTo(0.75, 1.44); s.quadraticCurveTo(1.45, 1.36, 1.95, 0.92);
    s.lineTo(2.32, 0.82); s.quadraticCurveTo(2.42, 0.55, 2.3, 0.3);
    s.lineTo(1.72, 0.28); s.absarc(1.35, 0.3, 0.38, 0, Math.PI, false);
    s.lineTo(-0.98, 0.28); s.absarc(-1.35, 0.3, 0.38, 0, Math.PI, false);
    s.closePath();
  }
  return s;
}

function buildTrafficCar(kind, color) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.55, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x10151f, metalness: 0.9, roughness: 0.12, envMapIntensity: 1.4,
  });
  const bodyGeo = new THREE.ExtrudeGeometry(carProfileShape(kind), {
    depth: 1.62, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09,
    bevelSegments: 3, curveSegments: 14,
  });
  bodyGeo.translate(0, 0, -0.81);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true; body.receiveShadow = true;
  group.add(body);

  // 玻璃座舱：略内缩的轮廓拉伸
  const cabin = new THREE.Shape();
  const topY = kind === 'suv' ? 1.72 : 1.44;
  cabin.moveTo(-0.95, 0.98);
  cabin.quadraticCurveTo(-0.55, topY - 0.04, 0.0, topY);
  cabin.lineTo(0.72, topY - 0.03);
  cabin.quadraticCurveTo(1.3, topY - 0.1, 1.72, 0.98);
  cabin.closePath();
  const cabinGeo = new THREE.ExtrudeGeometry(cabin, {
    depth: 1.5, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07,
    bevelSegments: 2, curveSegments: 12,
  });
  cabinGeo.translate(0, 0, -0.75);
  group.add(new THREE.Mesh(cabinGeo, glass));

  // 车轮
  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 24);
  tireGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.28, 12);
  hubGeo.rotateX(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.92 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd6, metalness: 0.9, roughness: 0.3 });
  const wheelX = kind === 'hatch' ? 1.18 : 1.35;
  const wheels = [];
  for (const [wx, wz] of [[-wheelX, -0.82], [-wheelX, 0.82], [wheelX, -0.82], [wheelX, 0.82]]) {
    const wheel = new THREE.Group();
    wheel.position.set(wx, 0.34, wz);
    const tire = new THREE.Mesh(tireGeo, tireMat); tire.castShadow = true;
    wheel.add(tire, new THREE.Mesh(hubGeo, hubMat));
    group.add(wheel); wheels.push(wheel);
  }

  // 贯穿式尾灯带（朝向玩家）+ 前大灯
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x33060a, emissive: 0xff1e2e, emissiveIntensity: 2.6, roughness: 0.4,
  });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 1.5), tailMat);
  tail.position.set(-2.34, kind === 'suv' ? 1.02 : 0.8, 0);
  group.add(tail);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x222211, emissive: 0xfff2c4, emissiveIntensity: 2.2, roughness: 0.4,
  });
  for (const hz of [-0.58, 0.58]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.42), headMat);
    head.position.set(2.34, 0.74, hz);
    group.add(head);
  }
  // 车尾在 -X，车头 +X；转到赛道朝向（车头 -Z）
  group.rotation.y = Math.PI / 2;
  const wrap = new THREE.Group();
  wrap.add(group);
  wrap.userData.wheels = wheels;
  return wrap;
}

function buildCone() {
  const group = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5, emissive: 0x555555 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.78, 20), orange);
  cone.position.y = 0.42; cone.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.225, 0.16, 20), white);
  stripe.position.y = 0.46;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.62), orange);
  base.position.y = 0.03;
  group.add(cone, stripe, base);
  return group;
}

function buildBarrier(glowTex) {
  const group = new THREE.Group();
  const stripeTex = makeCanvas(256, 64, (g, w, h) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff5a1a';
    for (let x = -h; x < w; x += 64) {
      g.beginPath();
      g.moveTo(x, h); g.lineTo(x + 32, 0); g.lineTo(x + 64, 0); g.lineTo(x + 32, h);
      g.closePath(); g.fill();
    }
  });
  stripeTex.wrapS = THREE.RepeatWrapping;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.55, 0.1),
    new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.55 }),
  );
  board.position.y = 0.85; board.castShadow = true;
  group.add(board);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3a3f4d, metalness: 0.7, roughness: 0.45 });
  for (const lx of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.85, 0.5), legMat);
    leg.position.set(lx, 0.42, 0);
    group.add(leg);
  }
  // 闪烁警示灯
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0x442200, emissive: 0xffa018, emissiveIntensity: 3,
  });
  const lamps = [];
  for (const lx of [-0.85, 0, 0.85]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), lampMat.clone());
    lamp.position.set(lx, 1.28, 0);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffa018, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.setScalar(0.85);
    glow.position.copy(lamp.position);
    group.add(lamp, glow);
    lamps.push({ lamp, glow });
  }
  group.userData.lamps = lamps;
  return group;
}

/* ------------------------------------------------------------------ */
/* 侧边倾斜斜坡（《狂野飙车9》式 barrel-roll ramp）                    */
/* 坡道位于赛道一侧，表面横向倾斜扭曲：外侧边缘高、内侧低，            */
/* 纵向为四分之一管曲面，车爬坡时已被坡面拧倾，起飞后顺势翻滚。        */
/* ------------------------------------------------------------------ */

const RAMP_INNER_X = 2.9;   // 坡道内侧边缘 |x|
const RAMP_WIDTH = 4.1;     // 坡道宽度（外侧边缘 |x| = 7.0，贴护栏）
const RAMP_LENGTH = 30;     // 坡道纵向长度
const RAMP_INNER_H = 0.55;  // 出口内侧高度
const RAMP_OUTER_H = 3.0;   // 出口外侧高度
const RAMP_CAR_X = 4.75;    // 车爬坡时中心 |x|
const RAMP_CAR_U = (RAMP_CAR_X - RAMP_INNER_X) / RAMP_WIDTH; // 车在坡面横向位置 0..1

/** 坡面高度：t 纵向 0 入口→1 出口，u 横向 0 内侧→1 外侧。 */
function rampHeight(t, u) {
  const lipH = lerp(RAMP_INNER_H, RAMP_OUTER_H, Math.pow(u, 1.25));
  return lipH * Math.pow(t, 2.8);
}
/** 坡面横向坡度 dy/dx（决定车身倾斜角）。 */
function rampBankSlope(t, u) {
  return (RAMP_OUTER_H - RAMP_INNER_H) * 1.25 * Math.pow(Math.max(u, 0.001), 0.25)
    / RAMP_WIDTH * Math.pow(t, 2.8);
}
/** 坡面纵向坡度 dy/d(前进距离)（决定车头上扬角）。 */
function rampPitchSlope(t, u) {
  const lipH = lerp(RAMP_INNER_H, RAMP_OUTER_H, Math.pow(u, 1.25));
  return lipH * 2.8 * Math.pow(t, 1.8) / RAMP_LENGTH;
}

/** 两点之间的圆柱梁（桁架用）。 */
function beamBetween(p1, p2, radius, material) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), material);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/**
 * 构建一侧的倾斜斜坡。side: -1 左 / +1 右。
 * 局部坐标：入口在 z=0，出口在 z=-RAMP_LENGTH，x 已含左右侧符号，
 * 因此 group 只需沿 z 移动即可与赛道对齐。
 */
function buildSlantRamp(side, glowTex) {
  const group = new THREE.Group();
  const xAt = (u) => side * (RAMP_INNER_X + u * RAMP_WIDTH);
  const pointAt = (t, u, lift = 0) => new THREE.Vector3(
    xAt(u), rampHeight(t, u) + lift, -t * RAMP_LENGTH,
  );

  // ---- 扭曲坡面（自定义网格：纵向四分管曲面 × 横向倾斜） ----
  const NZ = 40, NX = 16;
  const positions = [], uvs = [], indices = [];
  for (let iz = 0; iz <= NZ; iz++) {
    const t = iz / NZ;
    for (let ix = 0; ix <= NX; ix++) {
      const u = ix / NX;
      const p = pointAt(t, u);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, t * 3);
    }
  }
  for (let iz = 0; iz < NZ; iz++) {
    for (let ix = 0; ix < NX; ix++) {
      const a = iz * (NX + 1) + ix, b = a + 1, c = a + NX + 1, d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  surfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  surfGeo.setIndex(indices);
  surfGeo.computeVertexNormals();
  const { map, emissiveMap } = rampTextures();
  const surface = new THREE.Mesh(surfGeo, new THREE.MeshStandardMaterial({
    map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.85,
    roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide,
  }));
  surface.castShadow = true; surface.receiveShadow = true;
  group.add(surface);

  // ---- 侧裙 / 出口背板（坡面边缘垂到地面，遮住内部空腔） ----
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x1d1a2b, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide,
  });
  const addSkirt = (edgePoints) => {
    const pos = [], idx = [];
    edgePoints.forEach((p, i) => {
      pos.push(p.x, p.y, p.z, p.x, -0.05, p.z);
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const skirt = new THREE.Mesh(geo, skirtMat);
    skirt.castShadow = true; skirt.receiveShadow = true;
    group.add(skirt);
  };
  const along = (u) => Array.from({ length: 25 }, (_, i) => pointAt(i / 24, u));
  addSkirt(along(1)); // 外侧裙（高）
  addSkirt(along(0)); // 内侧裙（低）
  addSkirt(Array.from({ length: 17 }, (_, i) => pointAt(1, i / 16))); // 出口背板

  // ---- 发光边缘管：外侧品红粗管、内侧粉白细管、出口唇边高亮 ----
  const glowTube = (points, radius, color, intensity) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, radius, 8, false),
      new THREE.MeshStandardMaterial({
        color: 0x14060e, emissive: color, emissiveIntensity: intensity, roughness: 0.4,
      }),
    );
    group.add(tube);
    return tube;
  };
  glowTube(along(1).map((p) => p.clone().add(new THREE.Vector3(0, 0.05, 0))), 0.085, 0xff2b8a, 3.6);
  glowTube(along(0).map((p) => p.clone().add(new THREE.Vector3(0, 0.04, 0))), 0.05, 0xff9fd0, 2.4);
  glowTube(
    Array.from({ length: 17 }, (_, i) => pointAt(1, i / 16, 0.05)),
    0.09, 0xff2b8a, 4.0,
  );

  // ---- 金属桁架支撑（外侧立柱 + 斜撑 + 地面纵梁，坡下可见结构） ----
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x3d4356, metalness: 0.85, roughness: 0.38,
  });
  const trussGlowMat = new THREE.MeshStandardMaterial({
    color: 0x14060e, emissive: 0xff2b8a, emissiveIntensity: 1.6, roughness: 0.4,
  });
  const postT = [0.32, 0.52, 0.7, 0.86, 1.0];
  const outerBase = [], outerTop = [];
  for (const t of postT) {
    const top = pointAt(t, 0.97, -0.12);
    const base = new THREE.Vector3(top.x, 0, top.z);
    group.add(beamBetween(base, top, 0.09, trussMat));
    outerBase.push(base); outerTop.push(top);
    // 横向斜撑：外侧柱顶 → 坡面中部下方
    const mid = pointAt(t, 0.45, -0.18);
    group.add(beamBetween(new THREE.Vector3(mid.x, 0, mid.z), mid, 0.07, trussMat));
    group.add(beamBetween(base, mid, 0.055, trussMat));
  }
  for (let i = 0; i < postT.length - 1; i++) {
    group.add(beamBetween(outerBase[i], outerTop[i + 1], 0.055, trussMat));
    group.add(beamBetween(outerTop[i], outerBase[i + 1], 0.055, trussMat));
  }
  group.add(beamBetween(
    new THREE.Vector3(xAt(0.97), 0.12, -0.3),
    new THREE.Vector3(xAt(0.97), 0.12, -RAMP_LENGTH),
    0.08, trussGlowMat,
  ));

  // ---- 入口导流板：与路面平顺衔接，两侧发光线引导车驶入 ----
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(RAMP_WIDTH, 0.05, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x211d30, roughness: 0.5, metalness: 0.5 }),
  );
  apron.position.set(side * (RAMP_INNER_X + RAMP_WIDTH / 2), 0.025, 2.6);
  apron.receiveShadow = true;
  group.add(apron);
  for (const u of [0.02, 0.98]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.06, 5.2),
      new THREE.MeshStandardMaterial({
        color: 0x14060e, emissive: 0xff2b8a, emissiveIntensity: 2.6,
      }),
    );
    strip.position.set(xAt(u), 0.06, 2.6);
    group.add(strip);
  }

  // ---- 出口光晕（远处即可辨认坡道位置） ----
  if (glowTex) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff2b8a, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(11, 6, 1);
    halo.position.set(side * (RAMP_INNER_X + RAMP_WIDTH / 2), 2.4, -RAMP_LENGTH);
    group.add(halo);
  }

  group.userData.side = side;
  return group;
}

/* ------------------------------------------------------------------ */
/* 主类                                                                */
/* ------------------------------------------------------------------ */

export class Race3D {
  /**
   * @param {HTMLElement} container #screen-race3d 内的挂载点
   * @param {object} ctx { store, audio, makeQuestion, getWordsByStage, selectedStage, onExit }
   */
  constructor(container, ctx) {
    this.container = container;
    this.ctx = ctx;
    this.disposed = false;
    this.raf = 0;
    window.__nitrowordRace3D = this; // 便于自动化验收探针读取对局状态
    this.buildDom();
  }

  /* ---------------- DOM ---------------- */

  buildDom() {
    this.container.innerHTML = `
      <div class="r3d-wrap">
        <canvas class="r3d-canvas" aria-hidden="true"></canvas>
        <div class="r3d-vignette" aria-hidden="true"></div>
        <div class="r3d-hud">
          <div class="r3d-hud-left">
            <div class="r3d-chip"><span>分数</span><strong id="r3d-score">0</strong></div>
            <div class="r3d-chip"><span>连对</span><strong id="r3d-combo">×0</strong></div>
            <div class="r3d-chip"><span>题目</span><strong id="r3d-progress">0/${TOTAL_QUESTIONS}</strong></div>
          </div>
          <div class="r3d-hud-right">
            <button type="button" class="r3d-exit" id="r3d-exit">✕ 退出</button>
            <div class="r3d-speed"><strong id="r3d-speed">152</strong><span>KM/H · <em id="r3d-gear">3</em> 档</span></div>
          </div>
        </div>
        <div class="r3d-banner hidden" id="r3d-banner" aria-live="polite"></div>
        <div class="r3d-quiz" id="r3d-quiz">
          <div class="r3d-word-card">
            <button type="button" class="r3d-speak" id="r3d-speak" aria-label="重听发音">🔊</button>
            <div class="r3d-word" id="r3d-word">READY</div>
            <div class="r3d-word-meta"><span id="r3d-ipa"></span><span class="r3d-pos" id="r3d-pos"></span></div>
          </div>
          <div class="r3d-options" id="r3d-options"></div>
        </div>
        <div class="r3d-loading" id="r3d-loading">
          <div class="r3d-loading-inner">
            <div class="r3d-loading-title">🏎️ 3D 极速模式</div>
            <div class="r3d-loading-sub" id="r3d-loading-sub">正在把帕加尼 Zonda R 开上赛道…</div>
            <div class="r3d-loading-bar"><div id="r3d-loading-fill"></div></div>
          </div>
        </div>
        <div class="r3d-result hidden" id="r3d-result"></div>
        <div class="r3d-credit">Pagani Zonda R 模型：GT Cars: Hyperspeed（Sketchfab）· CC-BY 4.0</div>
      </div>`;
    const $ = (id) => this.container.querySelector(id);
    this.dom = {
      canvas: $('.r3d-canvas'), score: $('#r3d-score'), combo: $('#r3d-combo'),
      progress: $('#r3d-progress'), speed: $('#r3d-speed'), gear: $('#r3d-gear'),
      banner: $('#r3d-banner'), quiz: $('#r3d-quiz'), word: $('#r3d-word'),
      ipa: $('#r3d-ipa'), pos: $('#r3d-pos'), options: $('#r3d-options'),
      loading: $('#r3d-loading'), loadingSub: $('#r3d-loading-sub'),
      loadingFill: $('#r3d-loading-fill'), result: $('#r3d-result'),
    };
    $('#r3d-exit').addEventListener('click', () => this.exit());
    $('#r3d-speak').addEventListener('click', () => {
      if (this.question) this.ctx.audio.speak(this.question.word.en);
    });
    this.onKey = (e) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0) this.answer(idx);
    };
    document.addEventListener('keydown', this.onKey);
  }

  /* ---------------- 场景 ---------------- */

  async init() {
    try {
      this.initRenderer();
      this.buildEnvironment();
      await this.loadCar();
    } catch (err) {
      console.error('[Race3D] init failed', err);
      this.dom.loadingSub.textContent = '3D 引擎或赛车模型加载失败，请检查网络后重试，或先玩 2D 模式。';
      this.dom.loadingFill.style.width = '100%';
      const back = document.createElement('button');
      back.className = 'primary-btn r3d-back-btn';
      back.textContent = '返回主控台';
      back.addEventListener('click', () => this.exit());
      this.dom.loading.querySelector('.r3d-loading-inner').appendChild(back);
      return false;
    }
    this.resetRun();
    this.dom.loading.classList.add('hidden');
    this.lastTime = performance.now();
    const loop = (now) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
    this.nextQuestion();
    return true;
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.dom.canvas, antialias: true, powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x14102e, 55, 240);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);
    this.camera.position.set(0, 3.4, 8.6);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    if ('environmentIntensity' in this.scene) this.scene.environmentIntensity = 0.55;

    this.resize();
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  buildEnvironment() {
    const scene = this.scene;
    this.glowTex = glowSpriteTexture();

    // 天空穹顶（落日渐变）
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {},
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `varying vec3 vP;
          void main(){
            float t = clamp(normalize(vP).y * 1.6 + 0.22, 0.0, 1.0);
            vec3 horizon = vec3(0.98, 0.45, 0.22);
            vec3 mid = vec3(0.36, 0.16, 0.45);
            vec3 top = vec3(0.03, 0.04, 0.16);
            vec3 c = t < 0.35 ? mix(horizon, mid, t / 0.35) : mix(mid, top, (t - 0.35) / 0.65);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    scene.add(sky);

    // 落日光晕 + 星星
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTex, color: 0xff8a3c, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    sun.scale.setScalar(150);
    sun.position.set(-40, 26, -330);
    scene.add(sun);
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = 60 + Math.random() * 260;
      const r = 360;
      starPos.push(Math.cos(a) * r, y, Math.sin(a) * r - 80);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xcfe4ff, size: 1.6, sizeAttenuation: false, fog: false,
      transparent: true, opacity: 0.8,
    })));

    // 灯光
    scene.add(new THREE.HemisphereLight(0x8a7bd8, 0x1a1430, 0.85));
    const key = new THREE.DirectionalLight(0xffb37a, 2.0);
    key.position.set(-30, 42, -60);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -22; key.shadow.camera.right = 22;
    key.shadow.camera.top = 30; key.shadow.camera.bottom = -30;
    key.shadow.camera.far = 160;
    key.shadow.bias = -0.0004;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x35d6ff, 1.1);
    rim.position.set(24, 18, 30);
    scene.add(rim);

    // 路面（贴图滚动）
    this.roadTex = asphaltTexture();
    this.roadTex.repeat.set(1, 26);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12.6, 340),
      new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.42, metalness: 0.35 }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -140;
    road.receiveShadow = true;
    scene.add(road);
    // 两侧地面
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x0e0f1e, roughness: 0.95 });
    for (const sx of [-1, 1]) {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 340), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(sx * 96, -0.02, -140);
      ground.receiveShadow = true;
      scene.add(ground);
    }

    // 护栏发光带 + 立柱（分段回收）
    this.railSegments = [];
    const railMatL = new THREE.MeshStandardMaterial({ color: 0x0a0a12, emissive: 0x35d6ff, emissiveIntensity: 1.7 });
    const railMatR = new THREE.MeshStandardMaterial({ color: 0x0a0a12, emissive: 0xff2bd6, emissiveIntensity: 1.7 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x2c3040, metalness: 0.8, roughness: 0.4 });
    const SEG = 10, COUNT = 34;
    for (let i = 0; i < COUNT; i++) {
      const seg = new THREE.Group();
      seg.userData = {};
      for (const [sx, mat, key] of [[-6.9, railMatL, 'left'], [6.9, railMatR, 'right']]) {
        const sideGroup = new THREE.Group();
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, SEG), mat);
        strip.position.set(sx, 0.78, 0);
        const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, SEG), mat);
        strip2.position.set(sx, 0.42, 0);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), postMat);
        post.position.set(sx, 0.42, -SEG / 2 + 0.4);
        sideGroup.add(strip, strip2, post);
        seg.add(sideGroup);
        seg.userData[key] = sideGroup; // 斜坡经过时隐藏该侧护栏，避免穿模
      }
      seg.position.z = 14 - i * SEG;
      scene.add(seg);
      this.railSegments.push(seg);
    }
    this.railSegLen = SEG; this.railSegCount = COUNT;

    // 路灯（交替两侧回收）
    this.lamps = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x232838, metalness: 0.85, roughness: 0.35 });
    const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xbfe6ff, emissiveIntensity: 3 });
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 6.4, 10), poleMat);
      pole.position.y = 3.2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.09), poleMat);
      arm.position.set(-side * 1.05, 6.35, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.3), lampHeadMat);
      head.position.set(-side * 2.0, 6.3, 0);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0x9fd4ff, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glow.scale.setScalar(3.4);
      glow.position.copy(head.position);
      lamp.add(pole, arm, head, glow);
      lamp.position.set(side * 8.6, 0, 10 - i * 21);
      scene.add(lamp);
      this.lamps.push(lamp);
    }

    // 龙门架
    this.gantries = [];
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x1c2030, metalness: 0.8, roughness: 0.4 });
    const gantryGlow = new THREE.MeshStandardMaterial({ color: 0x0a0a12, emissive: 0xffd54a, emissiveIntensity: 2.2 });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      for (const sx of [-7.6, 7.6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.8, 0.32), gantryMat);
        leg.position.set(sx, 3.4, 0);
        g.add(leg);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.5, 0.4), gantryMat);
      beam.position.y = 6.7;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.12, 0.12), gantryGlow);
      strip.position.set(0, 6.38, 0.18);
      g.add(beam, strip);
      g.position.z = -60 - i * 95;
      scene.add(g);
      this.gantries.push(g);
    }

    // 城市楼群（回收）
    this.buildings = [];
    const texA = buildingTexture(200), texB = buildingTexture(320), texC = buildingTexture(45);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0a0c18, roughness: 0.9 });
    for (let i = 0; i < 44; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const w = 9 + Math.random() * 10, h = 14 + Math.random() * 42, d = 9 + Math.random() * 8;
      const tex = [texA, texB, texC][i % 3];
      const wall = new THREE.MeshStandardMaterial({
        map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.9,
      });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
        [wall, wall, roofMat, roofMat, wall, wall]);
      b.position.set(side * (32 + Math.random() * 30), h / 2 - 0.1, 16 - Math.floor(i / 2) * 17 - Math.random() * 8);
      scene.add(b);
      this.buildings.push(b);
    }

    // 远山剪影
    this.mountains = [];
    const mMat = new THREE.MeshBasicMaterial({ color: 0x241a44, fog: false });
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const h = 34 + Math.random() * 38;
      const m = new THREE.Mesh(new THREE.ConeGeometry(46 + Math.random() * 30, h, 5), mMat);
      m.position.set(side * (95 + Math.random() * 60), h / 2 - 2, -40 - i * 55);
      m.rotation.y = Math.random() * Math.PI;
      scene.add(m);
      this.mountains.push(m);
    }

    // 速度线粒子
    const lineCount = 240;
    this.speedLineGeo = new THREE.BufferGeometry();
    this.speedLinePos = new Float32Array(lineCount * 6);
    this.speedLineData = [];
    for (let i = 0; i < lineCount; i++) {
      this.speedLineData.push({
        x: (Math.random() - 0.5) * 26, y: Math.random() * 7 + 0.3,
        z: -Math.random() * 90, len: 1.2 + Math.random() * 2.4,
      });
      if (Math.abs(this.speedLineData[i].x) < 3.4) this.speedLineData[i].x += Math.sign(this.speedLineData[i].x || 1) * 3.4;
    }
    this.speedLineGeo.setAttribute('position', new THREE.BufferAttribute(this.speedLinePos, 3));
    this.speedLines = new THREE.LineSegments(this.speedLineGeo, new THREE.LineBasicMaterial({
      color: 0xbfe9ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    scene.add(this.speedLines);

    // 障碍物池
    this.obstacles = [];
    this.spawnTimer = 2.2;
    this.ramp = null;
    this.rampPending = 0; // 待触发的翻滚圈数
    this.rampPendingSide = 1; // 待触发斜坡所在侧（-1 左 / +1 右）
    this.rampSideNext = 1; // 斜坡左右交替出现
    this.landBounce = 0;
    this.recovery = null; // 落地恢复（悬挂回弹 + 渐进回正车道）
    this.landShake = 0;
    this.smoke = [];
    this.camPos = null;
    this.camLook = null;
    this.carZ = 0;
  }

  async loadCar() {
    this.dom.loadingFill.style.width = '35%';
    const flameOuter = new THREE.MeshBasicMaterial({
      color: 0x53c8ff, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const flameInner = new THREE.MeshBasicMaterial({
      color: 0xeaf7ff, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const flameShock = new THREE.MeshBasicMaterial({
      color: 0x9fe2ff, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const model = await loadPaganiZondaRModel({ flameOuter, flameInner, flameShock });
    this.dom.loadingFill.style.width = '85%';
    this.carModel = model;
    this.wheelBaseY = model.wheelSpinGroups.map((w) => w.position.y);

    // 车头 +X → 转向 -Z（赛道前方）
    this.carYaw = new THREE.Group();
    this.carYaw.rotation.y = Math.PI / 2;
    this.carYaw.add(model.carRoot);
    this.carRoll = new THREE.Group(); // 空中翻滚 / 打滑横摆
    this.carRoll.add(this.carYaw);
    this.car = new THREE.Group(); // 位置（车道 / 高度）
    this.car.add(this.carRoll);
    this.scene.add(this.car);

    // 前大灯光束 + 车尾红光
    const headlight = new THREE.SpotLight(0xfff0d0, 110, 70, 0.42, 0.55, 1.6);
    headlight.position.set(0, 0.85, -1.9);
    headlight.target.position.set(0, 0, -34);
    this.car.add(headlight, headlight.target);
    const tailGlow = new THREE.PointLight(0xff2438, 9, 7, 1.8);
    tailGlow.position.set(0, 0.72, 2.6);
    this.car.add(tailGlow);
    model.flamesGroup.visible = false;

    // 接触阴影blob（高速下补强贴地感）
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.6),
      new THREE.MeshBasicMaterial({
        map: this.glowTex, color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false,
      }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    this.carBlob = blob;
    this.scene.add(blob);
  }

  /* ---------------- 对局状态 ---------------- */

  resetRun() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.answered = 0;
    this.correctCount = 0;
    this.topSpeed = CRUISE_SPEED;
    this.speed = CRUISE_SPEED;
    this.targetSpeed = CRUISE_SPEED;
    this.lane = 1;
    this.carX = 0;
    this.carY = 0;
    this.skidTime = 0;
    this.nitroTime = 0;
    this.flight = null;
    this.rampPending = 0;
    this.rampSideNext = 1;
    this.landBounce = 0;
    this.recovery = null;
    this.landShake = 0;
    for (const p of this.smoke) this.scene.remove(p.sprite);
    this.smoke = [];
    this.rampMilestonesHit = new Set();
    this.inputHeld = false;
    this.finished = false;
    this.question = null;
    for (const ob of this.obstacles) this.scene.remove(ob.group);
    this.obstacles = [];
    if (this.ramp) { this.scene.remove(this.ramp.group); this.ramp = null; }
    this.spawnTimer = 2.4;
    this.dom.result.classList.add('hidden');
    this.dom.quiz.classList.remove('hidden');
    this.updateHud();
  }

  wordPool() {
    const stage = this.ctx.selectedStage || 1;
    const words = this.ctx.getWordsByStage(stage);
    return words && words.length >= 8 ? words : this.ctx.getWordsByStage(1);
  }

  nextQuestion() {
    if (this.finished) return;
    const pool = this.wordPool();
    let word = pool[Math.floor(Math.random() * pool.length)];
    if (this.question && pool.length > 1) {
      let guard = 0;
      while (word.id === this.question.word.id && guard++ < 8) {
        word = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    this.question = this.ctx.makeQuestion(word);
    this.dom.word.textContent = word.en;
    this.dom.ipa.textContent = this.question.targetSense.ipa || word.ipa || '';
    this.dom.pos.textContent = this.question.targetSense.pos || '';
    this.dom.options.innerHTML = '';
    this.question.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'r3d-option';
      btn.innerHTML = `<span class="r3d-opt-key">${i + 1}</span><span class="r3d-opt-emoji">${opt.emoji || ''}</span><span>${opt.zh}</span>`;
      btn.addEventListener('click', () => this.answer(i));
      this.dom.options.appendChild(btn);
    });
    this.ctx.audio.speak(word.en);
    this.updateHud();
  }

  answer(idx) {
    if (this.finished || !this.question || this.inputHeld) return;
    const opt = this.question.options[idx];
    if (!opt) return;
    const buttons = Array.from(this.dom.options.children);
    buttons.forEach((b) => { b.disabled = true; });
    this.answered += 1;

    if (opt.correct) {
      buttons[idx].classList.add('correct');
      this.correctCount += 1;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.ctx.store.markKnownWord(this.question.word.en);
      const gained = 80 + this.combo * 12 + Math.round(this.speed / 4);
      this.score += gained;
      this.targetSpeed = COMBO_SPEEDS[Math.min(this.combo, COMBO_SPEEDS.length - 1)];
      this.nitroTime = 1.15;
      this.ctx.audio.correct(Math.min(this.combo, 7));
      if (typeof this.ctx.audio.nitro === 'function') this.ctx.audio.nitro();
      this.showBanner(this.combo >= 3 ? `🔥 连对 ×${this.combo} · +${gained}` : `✅ +${gained}`, 'good');
      // 连对里程碑 → 斜坡飞跃
      for (const m of RAMP_COMBO_MILESTONES) {
        if (this.combo === m && !this.rampMilestonesHit.has(m)) {
          this.rampMilestonesHit.add(m);
          this.rampPending = this.combo >= 9 ? 2 : 1;
          this.rampPendingSide = this.rampSideNext;
          this.rampSideNext *= -1; // 下一座斜坡换另一侧
          this.showBanner(
            `🛫 前方${this.rampPendingSide < 0 ? '左侧' : '右侧'}斜坡！变道上坡翻滚！`, 'ramp',
          );
        }
      }
    } else {
      buttons[idx].classList.add('wrong');
      const rightIdx = this.question.answerIndex;
      if (buttons[rightIdx]) buttons[rightIdx].classList.add('correct');
      this.combo = 0;
      this.rampMilestonesHit.clear();
      this.targetSpeed = Math.max(CRUISE_SPEED, this.speed * 0.5);
      this.skidTime = 0.85;
      this.ctx.audio.wrong();
      this.showBanner(`💥 打滑！正确意思：${this.question.targetSense.zh}`, 'bad');
    }
    this.updateHud();

    const isLast = this.answered >= TOTAL_QUESTIONS;
    setTimeout(() => {
      if (this.disposed) return;
      if (isLast) this.finishRun();
      else this.nextQuestion();
    }, opt.correct ? 620 : 1150);
  }

  showBanner(text, kind) {
    const b = this.dom.banner;
    b.textContent = text;
    b.className = `r3d-banner show ${kind || ''}`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { b.className = 'r3d-banner hidden'; }, 1500);
  }

  finishRun() {
    this.finished = true;
    this.inputHeld = true;
    const accuracy = this.answered ? this.correctCount / this.answered : 0;
    const ep = Math.round(this.correctCount * 4 + this.maxCombo * 3 + (accuracy >= 0.8 ? 15 : 5));
    this.ctx.store.addEnergy(ep);
    this.ctx.store.recordResult({
      score: this.score, questions: this.answered, hp: Math.round(accuracy * 100),
    });
    this.dom.quiz.classList.add('hidden');
    const stars = accuracy >= 0.9 ? '⭐⭐⭐' : accuracy >= 0.7 ? '⭐⭐' : accuracy >= 0.5 ? '⭐' : '🏁';
    this.dom.result.innerHTML = `
      <div class="r3d-result-card">
        <div class="r3d-result-stars">${stars}</div>
        <h2>完赛！</h2>
        <div class="r3d-result-grid">
          <div><span>总分</span><strong>${this.score}</strong></div>
          <div><span>答对</span><strong>${this.correctCount}/${this.answered}</strong></div>
          <div><span>最高连对</span><strong>×${this.maxCombo}</strong></div>
          <div><span>最高时速</span><strong>${Math.round(this.topSpeed)} km/h</strong></div>
        </div>
        <p class="r3d-result-ep">⚡ +${ep} EP 氮气能量点</p>
        <div class="r3d-result-actions">
          <button type="button" class="primary-btn" id="r3d-again">再来一局</button>
          <button type="button" class="ghost-btn" id="r3d-home">返回主控台</button>
        </div>
      </div>`;
    this.dom.result.classList.remove('hidden');
    this.dom.result.querySelector('#r3d-again').addEventListener('click', () => {
      this.resetRun();
      this.nextQuestion();
    });
    this.dom.result.querySelector('#r3d-home').addEventListener('click', () => this.exit());
  }

  updateHud() {
    this.dom.score.textContent = this.score;
    this.dom.combo.textContent = `×${this.combo}`;
    this.dom.progress.textContent = `${Math.min(this.answered + (this.finished ? 0 : 1), TOTAL_QUESTIONS)}/${TOTAL_QUESTIONS}`;
  }

  /* ---------------- 障碍与斜坡 ---------------- */

  spawnObstacle() {
    const roll = Math.random();
    let group, kind, ownSpeed;
    if (roll < 0.62) {
      kind = 'traffic';
      const types = ['sedan', 'hatch', 'suv'];
      group = buildTrafficCar(types[Math.floor(Math.random() * 3)],
        TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]);
      ownSpeed = 88 + Math.random() * 26; // km/h 慢车
    } else if (roll < 0.82) {
      kind = 'barrier';
      group = buildBarrier(this.glowTex);
      ownSpeed = 0;
    } else {
      kind = 'cones';
      group = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const cone = buildCone();
        cone.position.set((i - 1) * 0.85, 0, (i % 2) * 0.7);
        group.add(cone);
      }
      ownSpeed = 0;
    }
    const lane = Math.floor(Math.random() * 3);
    group.position.set(LANES[lane], 0, -195);
    this.scene.add(group);
    this.obstacles.push({ group, kind, lane, ownSpeed, passed: false, nearMissed: false });
  }

  spawnRamp() {
    // 清掉场上障碍，保证变道上坡的路线干净
    for (const ob of this.obstacles) this.scene.remove(ob.group);
    this.obstacles = [];
    const side = this.rampPendingSide;
    const group = buildSlantRamp(side, this.glowTex);
    group.position.set(0, 0, -200);
    this.scene.add(group);
    this.ramp = { group, rolls: this.rampPending, side, triggered: false, climbP: 0 };
    this.rampPending = 0;
  }

  startFlight(rolls, side) {
    this.flight = {
      t: 0,
      duration: rolls >= 2 ? 2.05 : 1.55,
      rolls,
      side,
      peak: rolls >= 2 ? 6.4 : 5.2,
      startX: side * RAMP_CAR_X,
      endX: side * 2.6, // 落在外侧车道内缘，落地后再渐进回正中道（不瞬移）
      launchY: rampHeight(1, RAMP_CAR_U),
      bank: Math.atan(rampBankSlope(1, RAMP_CAR_U)), // 起飞时已被坡面拧倾的角度
      launchPitch: -Math.atan(rampPitchSlope(1, RAMP_CAR_U)), // 起飞俯仰与坡面出口一致
    };
    this.inputHeld = true;
    this.nitroTime = Math.max(this.nitroTime, 0.8);
    this.showBanner(rolls >= 2 ? '🌪️ 空中 720° 双翻滚！！' : '🌀 空中 360° 翻滚！', 'ramp');
    if (typeof this.ctx.audio.nitro === 'function') this.ctx.audio.nitro();
  }

  /** 落地轮胎烟尘：四轮位置喷出灰白烟团，向后扩散衰减。 */
  spawnLandingSmoke(side) {
    if (!this.glowTex) return;
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xcfd4e2, transparent: true,
        opacity: 0.55, depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const wheelX = this.carX + (i % 2 === 0 ? -0.85 : 0.85);
      const wheelZ = (this.carZ || 0) + (i % 4 < 2 ? -1.55 : 1.55);
      sprite.position.set(wheelX + (Math.random() - 0.5) * 0.5, 0.28, wheelZ);
      sprite.scale.setScalar(1.0 + Math.random() * 0.9);
      this.scene.add(sprite);
      this.smoke.push({
        sprite, life: 0, ttl: 0.55 + Math.random() * 0.45,
        vx: side * (0.6 + Math.random() * 1.6) + (Math.random() - 0.5),
        vy: 0.7 + Math.random() * 1.1,
        vz: 7 + Math.random() * 6, // 相对路面后掠
      });
    }
  }

  /* ---------------- 每帧更新 ---------------- */

  update(dt) {
    const tNow = performance.now() / 1000;
    // 速度趋近目标
    const accel = this.targetSpeed > this.speed ? 46 : 120;
    this.speed += clamp(this.targetSpeed - this.speed, -accel * dt, accel * dt);
    this.topSpeed = Math.max(this.topSpeed, this.speed);
    const world = worldSpeedFor(this.speed);
    const speedT = clamp((this.speed - CRUISE_SPEED) / (MAX_SPEED - CRUISE_SPEED), 0, 1);

    // 路面滚动
    this.roadTex.offset.y += (world * dt) / (340 / 26);

    // 环境回收
    const recycle = (obj, span, backZ) => {
      obj.position.z += world * dt;
      if (obj.position.z > backZ) obj.position.z -= span;
    };
    for (const seg of this.railSegments) recycle(seg, this.railSegLen * this.railSegCount, 24);
    for (const lamp of this.lamps) recycle(lamp, 16 * 21, 24);
    for (const g of this.gantries) recycle(g, 4 * 95, 30);
    for (const b of this.buildings) {
      b.position.z += world * 0.92 * dt;
      if (b.position.z > 34) b.position.z -= 22 * 17;
    }
    for (const m of this.mountains) {
      m.position.z += world * 0.22 * dt;
      if (m.position.z > 60) m.position.z -= 10 * 55;
    }

    // 速度线
    const lineMat = this.speedLines.material;
    lineMat.opacity = clamp(speedT * 1.15 - 0.12, 0, 0.85);
    if (lineMat.opacity > 0.01) {
      for (let i = 0; i < this.speedLineData.length; i++) {
        const d = this.speedLineData[i];
        d.z += (world * 1.9 + 30) * dt;
        if (d.z > 6) { d.z = -90 - Math.random() * 20; d.y = Math.random() * 7 + 0.3; }
        const o = i * 6;
        this.speedLinePos[o] = d.x; this.speedLinePos[o + 1] = d.y; this.speedLinePos[o + 2] = d.z;
        this.speedLinePos[o + 3] = d.x; this.speedLinePos[o + 4] = d.y;
        this.speedLinePos[o + 5] = d.z + d.len * (0.6 + speedT * 1.8);
      }
      this.speedLineGeo.attributes.position.needsUpdate = true;
    }

    // 障碍生成（斜坡在场时暂停生成，避免堵路）
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && !this.ramp && !this.flight && !this.finished) {
      this.spawnObstacle();
      const gap = lerp(2.5, 1.55, speedT) * (0.8 + Math.random() * 0.55);
      this.spawnTimer = gap;
    }
    if (this.rampPending > 0 && !this.ramp && !this.flight) this.spawnRamp();

    // 障碍移动与避让判定
    let desiredLane = this.lane;
    for (const ob of this.obstacles) {
      const rel = world - worldSpeedFor(Math.max(ob.ownSpeed, 0)) * (ob.ownSpeed / CRUISE_SPEED);
      ob.group.position.z += (ob.kind === 'traffic' ? world - 26 : world) * dt;
      if (ob.kind === 'traffic' && ob.group.userData.wheels) {
        for (const w of ob.group.userData.wheels) w.rotation.z -= dt * 9;
      }
      if (ob.kind === 'barrier' && ob.group.userData.lamps) {
        const on = Math.sin(tNow * 9) > 0;
        ob.group.userData.lamps.forEach(({ lamp, glow }, i) => {
          const active = (i % 2 === 0) === on;
          lamp.material.emissiveIntensity = active ? 4.2 : 0.35;
          glow.material.opacity = active ? 0.9 : 0.08;
        });
      }
      const z = ob.group.position.z;
      // 避让：障碍在本车道前方进入触发距离 → 选相邻空道漂移
      const triggerDist = lerp(38, 78, speedT);
      if (!this.flight && ob.lane === this.lane && z > -triggerDist && z < -4) {
        const blocked = new Set(
          this.obstacles.filter((o) => Math.abs(o.group.position.z - z) < 16).map((o) => o.lane),
        );
        const candidates = [0, 1, 2].filter((l) => !blocked.has(l))
          .sort((a, b) => Math.abs(a - this.lane) - Math.abs(b - this.lane));
        if (candidates.length) desiredLane = candidates[0];
      }
      // 贴身超车奖励
      if (!ob.passed && z > 1.5) {
        ob.passed = true;
        const lateral = Math.abs(ob.group.position.x - this.carX);
        if (lateral > 1.6 && lateral < 4.4 && this.speed > 175 && !this.flight) {
          const bonus = ob.kind === 'traffic' ? 40 : 25;
          this.score += bonus;
          this.showBanner(`💨 贴身超车 +${bonus}`, 'good');
          this.updateHud();
        }
      }
    }
    this.obstacles = this.obstacles.filter((ob) => {
      if (ob.group.position.z > 26) { this.scene.remove(ob.group); return false; }
      return true;
    });

    // 侧边斜坡：变道到坡道一侧 → 爬上倾斜坡面 → 出口起飞翻滚
    const carZ = this.camera.aspect > 1.25 ? -3.6 : 0;
    this.carZ = carZ;
    let rampTargetX = null;
    if (this.ramp) {
      const ramp = this.ramp;
      ramp.group.position.z += world * dt;
      const rz = ramp.group.position.z; // 坡道入口 z；出口在 rz - RAMP_LENGTH
      if (!this.flight && !ramp.triggered) {
        desiredLane = ramp.side < 0 ? 0 : 2;
        // 接近时从外侧车道平滑压到坡面中心线
        const approach = clamp((rz + 110) / 110, 0, 1);
        const eased = approach * approach * (3 - 2 * approach);
        rampTargetX = lerp(LANES[desiredLane], ramp.side * RAMP_CAR_X, eased);
      }
      // 爬坡进度：入口到达车头 → 出口到达车头
      ramp.climbP = clamp((rz - carZ) / RAMP_LENGTH, 0, 1);
      if (!ramp.triggered && ramp.climbP >= 1) {
        ramp.triggered = true;
        this.startFlight(ramp.rolls, ramp.side);
      }
      // 护栏在坡道区段开缺口，避免与坡体/车身穿模
      const gapKey = ramp.side < 0 ? 'left' : 'right';
      for (const seg of this.railSegments) {
        const inSpan = seg.position.z > rz - RAMP_LENGTH - 8 && seg.position.z < rz + 10;
        seg.userData[gapKey].visible = !inSpan;
      }
      if (rz > 85) {
        this.scene.remove(ramp.group);
        this.ramp = null;
        for (const seg of this.railSegments) {
          seg.userData.left.visible = true;
          seg.userData.right.visible = true;
        }
      }
    }
    this.lane = desiredLane;

    // 横移：飞行轨迹 / 落地恢复 / 普通变道 三者接管 carX，速度全程连续
    let targetX = LANES[this.lane];
    if (rampTargetX !== null) targetX = rampTargetX;
    // 恢复中若需避让障碍，交还普通变道逻辑
    if (this.recovery && this.lane !== 1 && !this.flight) this.recovery = null;
    const prevX = this.carX;
    let flightPose = null;
    if (this.flight) {
      const f = this.flight;
      f.t += dt / f.duration;
      if (f.t >= 1) {
        // 触地：不瞬移、不清零角度；以当前落点进入恢复阶段
        this.flight = null;
        this.carX = f.endX;
        this.carY = 0;
        this.lane = 1;
        this.recovery = { t: 0, duration: 1.45, side: f.side, startX: f.endX, rolls: f.rolls };
        this.landShake = 1;
        this.speed *= 0.985; // 触地轻微速度 scrub，随后自然回升
        this.spawnLandingSmoke(f.side);
        this.inputHeld = false;
        const bonus = f.rolls >= 2 ? 220 : 120;
        this.score += bonus;
        this.showBanner(`🎯 完美落地 +${bonus}！`, 'ramp');
        this.updateHud();
      } else {
        const t = f.t;
        // 高度：Hermite 样条（起飞上扬 → 峰值 → 下降 → 以约 -4.2m/s 触地，悬挂吸收）
        const peakT = 0.45;
        if (t < peakT) {
          this.carY = hermite(t / peakT, f.launchY, 5.6 * peakT, f.peak, 0);
        } else {
          const u = (t - peakT) / (1 - peakT);
          this.carY = hermite(u, f.peak, 0, 0, -4.2 * f.duration * (1 - peakT));
        }
        // 横向：延迟后平滑滑向落点，两端横移速度为 0
        const slide = smootherstep((t - 0.12) / 0.88);
        this.carX = lerp(f.startX, f.endX, slide);
        // 翻滚：smootherstep 使角速度在触地时衰减到 0，不硬停
        const rollEase = smootherstep(t);
        const rollZ = f.side * (f.bank + (Math.PI * 2 * f.rolls - f.bank) * rollEase);
        // 俯仰：起飞上扬 → 下降低头 → 触地前拉平（flare），触地保留小角度交给悬挂振荡
        const pitchX = f.launchPitch * (1 - smootherstep(t / 0.4))
          + 0.17 * smootherstep((t - 0.5) / 0.42)
          - 0.12 * smootherstep((t - 0.88) / 0.12);
        // 横摆：朝落点方向轻微指向，触地时回正
        const yawY = -f.side * 0.11 * Math.sin(Math.PI * clamp(slide, 0, 1));
        flightPose = { rollZ, pitchX, yawY };
      }
    } else if (this.recovery) {
      const r = this.recovery;
      r.t += dt;
      // 先直行稳住车身（0.18s），再用 smootherstep 渐进回正中道
      const k = smootherstep((r.t - 0.18) / (r.duration - 0.18));
      this.carX = lerp(r.startX, LANES[1], k);
      if (r.t >= r.duration) this.recovery = null;
    } else {
      this.carX = lerp(this.carX, targetX, 1 - Math.exp(-dt * 2.6));
    }
    const lateralVel = dt > 0 ? (this.carX - prevX) / dt : 0;

    // 姿态：基础漂移倾斜/横摆由真实横移速度驱动（恢复回正时自然产生）
    let rollZ = clamp(-lateralVel * 0.045, -0.22, 0.22);
    let yawY = clamp(lateralVel * 0.05, -0.3, 0.3);
    let pitchX = 0;
    if (this.skidTime > 0) {
      this.skidTime -= dt;
      const k = Math.max(this.skidTime, 0) / 0.85;
      yawY += Math.sin(tNow * 17) * 0.34 * k;
      rollZ += Math.sin(tNow * 13) * 0.1 * k;
    }
    if (flightPose) {
      ({ rollZ, pitchX, yawY } = flightPose);
    } else if (this.recovery) {
      // 落地恢复：悬挂压缩→回弹（阻尼）、横倾/俯仰衰减振荡，与飞行末端角度衔接
      const r = this.recovery;
      const t = r.t;
      // 真车悬挂：触地压缩下沉 → 回弹过冲 → 2~3 次衰减振荡（阻尼弹簧，约 1.1s）
      const bounce = -0.23 * Math.exp(-3.1 * t) * Math.sin(Math.PI * 2 * 1.85 * t);
      this.carY = bounce;
      rollZ += r.side * 0.05 * Math.exp(-3.1 * t) * Math.sin(Math.PI * 2 * 1.55 * t);
      // 俯仰与悬挂联动：压缩时低头、回弹时抬头；另加飞行末端角度的衰减衔接
      pitchX += 0.05 * Math.exp(-3.0 * t) * Math.cos(Math.PI * 2 * 1.35 * t)
        - bounce * 0.42;
    } else if (this.ramp && !this.ramp.triggered && this.ramp.climbP > 0) {
      // 爬上倾斜坡面：车身高度、横倾、俯仰全部跟随坡面形状
      const p = this.ramp.climbP;
      this.carY = rampHeight(p, RAMP_CAR_U);
      rollZ += this.ramp.side * Math.atan(rampBankSlope(p, RAMP_CAR_U));
      pitchX = -Math.atan(rampPitchSlope(p, RAMP_CAR_U));
    } else {
      this.carY = Math.sin(tNow * 31) * 0.008 * (0.4 + speedT);
    }
    // 探针/验收用姿态快照
    this.pose = { rollZ, pitchX, yawY, lateralVel };

    // 落地烟尘更新
    if (this.smoke.length) {
      this.smoke = this.smoke.filter((p) => {
        p.life += dt;
        if (p.life >= p.ttl) {
          this.scene.remove(p.sprite);
          p.sprite.material.dispose();
          return false;
        }
        const k = p.life / p.ttl;
        p.sprite.position.x += p.vx * dt;
        p.sprite.position.y += p.vy * dt;
        p.sprite.position.z += p.vz * dt;
        p.sprite.scale.addScalar(dt * 3.2);
        p.sprite.material.opacity = 0.55 * (1 - k) * (1 - k);
        return true;
      });
    }

    this.car.position.set(this.carX, this.carY, carZ);
    this.carRoll.rotation.set(pitchX, yawY, rollZ);
    this.carBlob.position.x = this.carX;
    this.carBlob.position.z = carZ;
    const blobScale = 1 - clamp(this.carY / 6, 0, 0.55);
    this.carBlob.scale.setScalar(blobScale);
    this.carBlob.material.opacity = 0.42 * blobScale;

    // 车轮与尾焰
    if (this.carModel) {
      // 悬挂行程：车身上下颠簸时车轮反向补偿，保持轮胎贴地
      const bounceY = this.recovery ? this.carY : 0;
      this.carModel.wheelSpinGroups.forEach((w, i) => {
        w.rotation.z -= world * dt * 2.4;
        if (this.wheelBaseY) w.position.y = this.wheelBaseY[i] - bounceY;
      });
      const nitro = this.nitroTime > 0 || speedT > 0.55;
      if (this.nitroTime > 0) this.nitroTime -= dt;
      this.carModel.flamesGroup.visible = nitro;
      if (nitro) {
        const flicker = 0.85 + Math.random() * 0.5 + speedT * 0.9;
        for (const plume of this.carModel.flamePlumes) {
          plume.unit.scale.set(flicker, 0.9 + Math.random() * 0.3, 0.9 + Math.random() * 0.3);
        }
        this.carModel.flameLight.intensity = 2.2 + speedT * 3;
      }
    }

    // 相机：追车 + FOV 拉伸 + 高速震动；位置/注视点指数平滑，落地无镜头突跳
    const camTarget = new THREE.Vector3(
      this.carX * 0.62, 2.75 + this.carY * 0.42, 8.0 + speedT * 1.7);
    const lookTarget = new THREE.Vector3(
      this.carX * 0.85, 1.25 + this.carY * 0.55, -9);
    if (!this.camPos) { this.camPos = camTarget.clone(); this.camLook = lookTarget.clone(); }
    const camK = 1 - Math.exp(-dt * 5.5);
    this.camPos.lerp(camTarget, camK);
    this.camLook.lerp(lookTarget, 1 - Math.exp(-dt * 7));
    const shake = speedT > 0.6 ? (speedT - 0.6) * 0.05 : 0;
    // 落地冲击抖动：触地瞬间最强，随后指数衰减
    if (this.landShake > 0) this.landShake = Math.max(0, this.landShake - dt * 2.6);
    const landShakeAmp = 0.055 * this.landShake * this.landShake;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake
        + Math.sin(tNow * 61) * landShakeAmp,
      this.camPos.y + (Math.random() - 0.5) * shake
        + Math.cos(tNow * 53) * landShakeAmp * 0.8,
      this.camPos.z,
    );
    this.camera.lookAt(this.camLook);
    const targetFov = 62 + speedT * 17;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 3.2));
      this.camera.updateProjectionMatrix();
    }

    // HUD 速度
    this.dom.speed.textContent = Math.round(this.speed);
    this.dom.gear.textContent = gearFor(this.speed);
  }

  exit() {
    this.dispose();
    if (typeof this.ctx.onExit === 'function') this.ctx.onExit();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('keydown', this.onKey);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    clearTimeout(this.bannerTimer);
    if (this.renderer) {
      this.renderer.dispose();
      this.scene?.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) { if (m) { if (m.map) m.map.dispose(); m.dispose(); } }
      });
    }
    this.container.innerHTML = '';
  }
}
