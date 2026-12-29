/**
 * car-3d-paint.js — 3D 涂装 + 氮气尾焰改装（复用 2D 车库 equipped.paint / equipped.flame）
 *
 * 设计约束：
 *   1. 不改存档结构 / 解锁经济 / 云同步：涂装与尾焰 id 与 store.js PARTS 完全一致，
 *      本模块只负责把已装备（或展厅预览）的 id 渲染到 3D 车身材质与尾焰上。
 *   2. 每台 3D 车的车漆材质名单在此标定（代码配置，不进存档），2026-12-29 逐台
 *      洋红探针截图实测确认（见 shots/probe-*.png）。
 *   3. 「原厂」涂装精确恢复：首次上色前快照材质 color/map/metalness/roughness/
 *      sheenColor，恢复时逐项写回，不留残色。
 *   4. 贴图车身处理（实测证据 shots/paint3d-textured-compare.png）：
 *      - EP9 / 乐高 Senna GTR：乘色染色会被原厂蓝黄拉花吃成近黑脏色，改为
 *        上色时摘除车漆贴图换纯色（黑色碳纤/细节件是独立材质，不受影响），
 *        原厂按钮恢复贴图与拉花。
 *      - Zonda R：主车身 Meshpart4Mtl 是深色碳纤贴图，乘色得到彩色碳纤，
 *        colorScale 放大补偿贴图暗度；黑色空力套件 Meshpart3Mtl 保持原厂黑。
 *      - Cybertruck：不锈钢外骨骼无贴图，直接换色均匀，微调金属度避免死暗。
 *   5. 渐变涂装（幻彩极光漆 / 星云全息紫）与彩虹尾焰在 3D 中动态变色（update 驱动）。
 */

import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* 13 款涂装的 3D 表现（id 与 store.js PARTS.paint 一致）              */
/* ------------------------------------------------------------------ */

export const PAINT_3D = {
  'flame-orange':    { hex: 0xff7a18 },
  'crimson-rossa':   { hex: 0xdc2626 },
  'gulf-blue':       { hex: 0x1b6fff },
  'nio-blue':        { hex: 0x3b67c4 },
  'neon-green':      { hex: 0x84cc16 },
  'pearl-white':     { hex: 0xe2e8f0 },
  'midnight-purple': { hex: 0x9b4dff },
  // 2D 是黑身金饰：3D 车身取曜石黑，sheen 泛金（程序化暴龙清漆层可见）
  'black-gold':      { hex: 0x171a21, sheenHex: 0xd4af37 },
  'cyber-teal':      { hex: 0x14b8a6 },
  'stealth-carbon':  { hex: 0x475569 },
  'solar-gold':      { hex: 0xf59e0b },
  rainbow:           { hex: 0xff2bd6, animated: 'rainbow' },
  'galaxy-holo':     { hex: 0xa855f7, animated: 'galaxy' },
};

/* ------------------------------------------------------------------ */
/* 10 款尾焰的 3D 表现（id 与 store.js PARTS.flame 一致，配色取自     */
/* car.js FLAME_COLORS 的 outer 阶梯：外焰深色 / 主焰 / 高温芯）       */
/* ------------------------------------------------------------------ */

export const FLAME_3D = {
  blue:                  { outer: [2, 132, 199],   mid: [56, 189, 248],  core: [186, 230, 253] },
  'orange-nitro':        { outer: [154, 52, 18],   mid: [249, 115, 22],  core: [253, 186, 116] },
  'emerald-ion':         { outer: [6, 95, 70],     mid: [16, 185, 129],  core: [110, 231, 183] },
  violet:                { outer: [88, 28, 135],   mid: [168, 85, 247],  core: [240, 171, 252] },
  'crimson-afterburner': { outer: [127, 29, 29],   mid: [239, 68, 68],   core: [252, 165, 165] },
  gold:                  { outer: [154, 52, 18],   mid: [245, 158, 11],  core: [253, 224, 71] },
  'arctic-plasma':       { outer: [14, 116, 144],  mid: [6, 182, 212],   core: [165, 243, 252] },
  'cyber-magenta':       { outer: [131, 24, 67],   mid: [236, 72, 153],  core: [249, 168, 212] },
  'solar-flare':         { outer: [124, 45, 18],   mid: [234, 88, 12],   core: [250, 204, 21] },
  rainbow:               { outer: [255, 43, 214],  mid: [56, 189, 248],  core: [255, 255, 255], animated: 'rainbow' },
};

/* ------------------------------------------------------------------ */
/* 11 台 3D 车的车漆材质标定                                           */
/* mode: replace = 无贴图材质直接换色；strip-map = 摘贴图换纯色；       */
/*       tint-map = 保留贴图乘色（彩色碳纤）                           */
/* ------------------------------------------------------------------ */

export const MODEL_PAINT_3D = {
  'ford-mustang-gt': {
    materials: ['Carpaint_Flakes_Ruby'],
    mode: 'replace',
    // 原厂 roughness=0 镜面过强，涂装色会被环境反射洗粉
    finish: { roughness: 0.22, envMapIntensity: 0.45 },
  },
  'dodge-challenger-demon': {
    // 合并网格主车身；红色门把手等小件是独立材质，残留可接受
    materials: ['pCube157SG'],
    mode: 'replace',
  },
  'ford-f150-raptor': {
    materials: ['F-150_Paint'],
    mode: 'replace',
  },
  'lykan-hypersport': {
    // carpaint02 是蓝霓虹饰条（emissive），保留原厂霓虹；碳纤机盖 tiled_carbon 保持黑
    materials: ['carpaint', 'carpaint_custom01'],
    mode: 'replace',
    finish: { roughness: 0.38 },
  },
  'nio-ep9': {
    materials: ['nio_ep9_paint'],
    mode: 'strip-map',
    colorScale: 0.75,
    finish: { roughness: 0.28, envMapIntensity: 0.45 },
    note: '涂装将覆盖原厂宝石蓝拉花，点「原厂」恢复',
  },
  'pagani-zonda-r': {
    materials: ['Meshpart4Mtl'],
    mode: 'tint-map',
    colorScale: 2.0,
    note: '裸碳车身染成彩色碳纤，黑色空力套件保留',
  },
  'koenigsegg-jesko-attack': {
    // carpaint02 是灰色中置饰板，一并上色保持整车均匀
    materials: ['carpaint.002', 'carpaint_custom01.002', 'carpaint_custom02.002', 'carpaint_custom03.002', 'carpaint02'],
    mode: 'replace',
    colorScale: 0.92,
    finish: { roughness: 0.38 },
  },
  'tesla-cybertruck': {
    materials: ['Stainless_Steel', 'Stainless_Steel_Exterior', 'Stainless_Steel_16', 'Stainless_Steel_Rough'],
    mode: 'replace',
    colorScale: 1.05,
    finish: { metalness: 0.6, roughness: 0.3 },
    note: '不锈钢外骨骼改色，点「原厂」恢复冷轧钢',
  },
  'lego-ferrari-fxxk': {
    // 红色积木件换色，黑白积木与贴纸保留
    materials: ['carpaint.008'],
    mode: 'replace',
  },
  'lego-mclaren-senna-gtr': {
    materials: ['carpaint'],
    mode: 'strip-map',
    colorScale: 0.85,
    note: '涂装将覆盖原厂蓝黄竞速拉花，点「原厂」恢复',
  },
  'golden-rex': {
    // 程序化模型：材质套件的 bodyPaint 清漆层
    materials: ['__bodyPaint'],
    mode: 'replace',
  },
};

/* ------------------------------------------------------------------ */
/* 等离子尾焰渐变贴图（喷口根部软淡入 -> 峰值能量 -> 尾端平滑归零）    */
/* ------------------------------------------------------------------ */

export function createPlasmaGradientTexture(outerRgb, midRgb, coreRgb, isInner = false, animated = null) {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const rgba = (rgb, a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
  const grad = ctx.createLinearGradient(0, 0, w, 0);

  if (animated === 'rainbow') {
    // 彩虹音爆：沿焰长走完一圈色相，update 再整体旋色相
    const stops = isInner
      ? [[0, [255, 255, 255], 0.85], [0.25, [255, 214, 64], 0.7], [0.55, [124, 255, 63], 0.45], [0.82, [56, 189, 248], 0.2], [1, [155, 93, 229], 0]]
      : [[0, [255, 43, 214], 0.55], [0.28, [255, 158, 0], 0.5], [0.52, [124, 255, 63], 0.42], [0.76, [0, 187, 249], 0.26], [1, [155, 93, 229], 0]];
    for (const [at, rgb, a] of stops) grad.addColorStop(at, rgba(rgb, a));
  } else if (isInner) {
    grad.addColorStop(0.0, rgba(coreRgb, 0.20));
    grad.addColorStop(0.10, rgba(coreRgb, 0.82));
    grad.addColorStop(0.32, rgba(midRgb, 0.62));
    grad.addColorStop(0.68, rgba(midRgb, 0.18));
    grad.addColorStop(1.0, rgba(outerRgb, 0.0));
  } else {
    grad.addColorStop(0.0, rgba(midRgb, 0.12));
    grad.addColorStop(0.12, rgba(midRgb, 0.58));
    grad.addColorStop(0.42, rgba(outerRgb, 0.44));
    grad.addColorStop(0.76, rgba(outerRgb, 0.14));
    grad.addColorStop(1.0, rgba(outerRgb, 0.0));
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/* 材质原厂快照（模块级 WeakMap：同一材质实例只快照一次，              */
/* 展厅缓存模型来回切换 / 赛道重开都不会把已上色状态误存为原厂）        */
/* ------------------------------------------------------------------ */

const factorySnapshots = new WeakMap();

function snapshotFactory(material) {
  let snap = factorySnapshots.get(material);
  if (!snap) {
    snap = {
      color: material.color ? material.color.clone() : null,
      map: material.map || null,
      metalness: material.metalness,
      roughness: material.roughness,
      sheenColor: material.sheenColor ? material.sheenColor.clone() : null,
      envMapIntensity: material.envMapIntensity,
      clearcoat: material.clearcoat,
      clearcoatRoughness: material.clearcoatRoughness,
    };
    factorySnapshots.set(material, snap);
  }
  return snap;
}

function restoreFactory(material) {
  const snap = factorySnapshots.get(material);
  if (!snap) return;
  if (snap.color && material.color) material.color.copy(snap.color);
  if (material.map !== snap.map) {
    material.map = snap.map;
    material.needsUpdate = true;
  }
  if (snap.metalness !== undefined) material.metalness = snap.metalness;
  if (snap.roughness !== undefined) material.roughness = snap.roughness;
  if (snap.sheenColor && material.sheenColor) material.sheenColor.copy(snap.sheenColor);
  if (snap.envMapIntensity !== undefined) material.envMapIntensity = snap.envMapIntensity;
  if (snap.clearcoat !== undefined) material.clearcoat = snap.clearcoat;
  if (snap.clearcoatRoughness !== undefined) material.clearcoatRoughness = snap.clearcoatRoughness;
}

/** 动态涂装在 t 时刻的颜色（rainbow 全色相轮转 / galaxy 青紫粉往复） */
function animatedPaintColor(kind, t, target) {
  if (kind === 'rainbow') {
    target.setHSL((t * 0.14) % 1, 0.85, 0.55);
  } else {
    // 星云全息：青(0.52) -> 紫(0.75) -> 粉(0.92) 正弦往复
    const hue = 0.72 + Math.sin(t * 0.8) * 0.2;
    target.setHSL(hue, 0.8, 0.56);
  }
  return target;
}

/* ------------------------------------------------------------------ */
/* 改装控制器：展厅与赛道共用                                          */
/* ------------------------------------------------------------------ */

export class Car3DCustomizer {
  constructor() {
    this.modelId = null;
    this.paintMaterials = [];
    this.flameMaterials = null; // { flameOuter, flameInner, flameShock }
    this.flameLight = null;
    this.paintId = 'factory';
    this.flameId = 'blue';
    this._flameTextures = [];
    this._tmpColor = new THREE.Color();
  }

  /**
   * 绑定当前模型。model 为加载器返回值 { carRoot, flameLight, materials? }，
   * flameMaterials 为尾焰三材质（展厅共享套件 / 赛道自建 / 暴龙自带套件）。
   */
  setModel(model, modelId, flameMaterials) {
    this.modelId = modelId;
    this.flameMaterials = flameMaterials || model?.materials || null;
    this.flameLight = model?.flameLight || null;

    const cfg = MODEL_PAINT_3D[modelId];
    const wanted = new Set(cfg?.materials || []);
    const found = [];
    const seen = new Set();
    if (wanted.has('__bodyPaint') && model?.materials?.bodyPaint) {
      found.push(model.materials.bodyPaint);
      seen.add(model.materials.bodyPaint);
    }
    model?.carRoot?.traverse((obj) => {
      if (!obj.material) return;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (mat && wanted.has(mat.name) && !seen.has(mat)) {
          seen.add(mat);
          found.push(mat);
        }
      }
    });
    this.paintMaterials = found;
    for (const mat of found) snapshotFactory(mat);
    // 换车后把当前涂装/尾焰套到新车上（展厅切车、赛道进场共用此路径）
    this._applyPaint();
    this._applyFlame();
  }

  /** paintId 为 PARTS.paint 的 id，或 'factory' 恢复原厂 */
  setPaint(paintId) {
    this.paintId = paintId === 'factory' || PAINT_3D[paintId] ? paintId : 'factory';
    this._applyPaint();
  }

  setFlame(flameId) {
    this.flameId = FLAME_3D[flameId] ? flameId : 'blue';
    this._applyFlame();
  }

  _paintColorAt(t, target) {
    const def = PAINT_3D[this.paintId];
    if (!def) return null;
    if (def.animated) animatedPaintColor(def.animated, t, target);
    else target.setHex(def.hex);
    // 影棚/赛道强光 + ACES 会把漆面洗向白：上色前加深并提饱和，
    // 让渲染结果接近 2D 色卡（珍珠白只轻压，避免变灰）
    const hsl = {};
    target.getHSL(hsl);
    const lScale = this.paintId === 'pearl-white' ? 0.9 : 0.78;
    target.setHSL(hsl.h, Math.min(1, hsl.s * 1.2 + 0.05), hsl.l * lScale);
    const scale = MODEL_PAINT_3D[this.modelId]?.colorScale ?? 1;
    if (scale !== 1) target.multiplyScalar(scale);
    return target;
  }

  _applyPaint(t = 0) {
    const cfg = MODEL_PAINT_3D[this.modelId];
    if (!cfg || !this.paintMaterials.length) return;
    if (this.paintId === 'factory') {
      for (const mat of this.paintMaterials) restoreFactory(mat);
      return;
    }
    const def = PAINT_3D[this.paintId];
    const color = this._paintColorAt(t, this._tmpColor);
    for (const mat of this.paintMaterials) {
      const snap = snapshotFactory(mat);
      if (cfg.mode === 'strip-map' && mat.map) {
        mat.map = null;
        mat.needsUpdate = true;
      }
      if (mat.color) mat.color.copy(color);
      // 涂装漆面统一压制洗白来源：高金属度吃环境色、RoomEnvironment 白反射、
      // clearcoat 白高光、sheen 绒光。逐车 cfg.finish 可覆盖。
      const fin = cfg.finish || {};
      if (mat.metalness !== undefined) {
        mat.metalness = fin.metalness ?? Math.min(snap.metalness ?? 0.2, 0.3);
      }
      if (mat.roughness !== undefined) {
        mat.roughness = fin.roughness ?? Math.min(0.5, Math.max(0.34, snap.roughness ?? 0.4));
      }
      if (mat.envMapIntensity !== undefined) {
        mat.envMapIntensity = fin.envMapIntensity ?? Math.min(snap.envMapIntensity ?? 1, 0.45);
      }
      if (mat.clearcoat !== undefined && snap.clearcoat !== undefined) {
        mat.clearcoat = Math.min(snap.clearcoat, 0.5);
        if (mat.clearcoatRoughness !== undefined) {
          mat.clearcoatRoughness = Math.max(snap.clearcoatRoughness ?? 0.2, 0.25);
        }
      }
      if (mat.sheenColor && snap.sheenColor) {
        // 仅黑金漆保留金色 sheen，其余关掉绒光避免泛白
        if (def.sheenHex) mat.sheenColor.setHex(def.sheenHex);
        else mat.sheenColor.setHex(0x000000);
      }
    }
  }

  _applyFlame() {
    const mats = this.flameMaterials;
    if (!mats?.flameOuter) return;
    const def = FLAME_3D[this.flameId] || FLAME_3D.blue;

    const nextOuter = createPlasmaGradientTexture(def.outer, def.mid, def.core, false, def.animated);
    const nextInner = createPlasmaGradientTexture(def.outer, def.mid, def.core, true, def.animated);
    for (const tex of this._flameTextures) tex.dispose();
    // 首次接管时材质上可能已有旧贴图（展厅/暴龙套件），一并释放避免泄漏
    for (const mat of [mats.flameOuter, mats.flameInner]) {
      if (mat.map && mat.map !== nextOuter && mat.map !== nextInner) mat.map.dispose();
    }
    this._flameTextures = [nextOuter, nextInner];

    mats.flameOuter.map = nextOuter;
    mats.flameOuter.color.setHex(0xffffff);
    mats.flameOuter.needsUpdate = true;
    mats.flameInner.map = nextInner;
    mats.flameInner.color.setHex(0xffffff);
    mats.flameInner.needsUpdate = true;
    if (mats.flameShock) {
      mats.flameShock.color.setRGB(def.core[0] / 255, def.core[1] / 255, def.core[2] / 255);
    }
    if (this.flameLight) {
      this.flameLight.color.setRGB(def.mid[0] / 255, def.mid[1] / 255, def.mid[2] / 255);
    }
  }

  /** 每帧调用：驱动渐变涂装变色与彩虹尾焰旋色。t 为累计秒数。 */
  update(t) {
    const paintDef = PAINT_3D[this.paintId];
    if (paintDef?.animated && this.paintMaterials.length) {
      const color = this._paintColorAt(t, this._tmpColor);
      for (const mat of this.paintMaterials) {
        if (mat.color) mat.color.copy(color);
      }
    }
    const flameDef = FLAME_3D[this.flameId];
    if (flameDef?.animated && this.flameMaterials?.flameOuter) {
      const hue = (t * 0.22) % 1;
      this.flameMaterials.flameOuter.color.setHSL(hue, 0.75, 0.72);
      if (this.flameMaterials.flameShock) {
        this.flameMaterials.flameShock.color.setHSL(hue, 0.85, 0.8);
      }
      if (this.flameLight) this.flameLight.color.setHSL(hue, 0.85, 0.6);
    }
  }
}
