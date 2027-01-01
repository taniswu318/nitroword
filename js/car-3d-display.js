/**
 * car-3d-display.js — 主页 / 车库顶部固定机位 3D 座驾展示
 *
 * 性能设计（Tanis 2026-12-31 定版：固定角度、不需要转动）：
 *   1. 全局单例共享渲染器：主页与车库之间迁移同一块 canvas，
 *      永远只有一个 WebGL 上下文；进赛道 / 3D 展厅前 dispose 释放。
 *   2. 低分辨率：像素比上限 1.5 且背面像素总量封顶（约 960×600），
 *      阴影贴图 1024，抗锯齿开（低像素比下锯齿比填充率更显眼）。
 *   3. 按需渲染：静止时零帧循环；仅在挂载 / 换车 / 换涂装 / 换尾焰 /
 *      尺寸变化时画一帧，换装时附带约 0.9s 尾焰脉冲动画后停帧。
 *      仅彩虹/星云等动态涂装与彩虹尾焰保持约 20fps 低频刷新。
 *   4. 模型缓存：已加载车型驻留内存（上限 4 辆，LRU 淘汰并释放几何/
 *      材质/贴图），主页↔车库来回与预览回切不重复下载、不重复解析。
 *   5. 机位与车卡快照一致：前 3/4、FOV 34、按可见包围盒拟合距离
 *      （probe-cards.html 同款公式），涂装/尾焰经 Car3DCustomizer 实时套用，
 *      纯电车无尾焰（加载器不建焰组）自动成立。
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  loadNioEp9GlbModel,
  loadPaganiZondaRModel,
  loadJeskoAttackGlbModel,
  loadLegoFxxkGlbModel,
  loadLegoSennaGtrGlbModel,
  loadTeslaCybertruckGlbModel,
  loadLykanHyperSportGlbModel,
  loadFordMustangGtGlbModel,
  loadDodgeChallengerDemonGlbModel,
  loadFordF150RaptorGlbModel,
  loadGenericGlbModel,
  GENERIC_GLB_CARS,
} from './car-3d-glb-loader.js?v=49';
import { Car3DCustomizer, PAINT_3D, FLAME_3D } from './car-3d-paint.js?v=24';
import { SHOWROOM_MODELS } from './car-3d-prototype.js?v=65';

const SPECIAL_LOADERS = {
  'nio-ep9': loadNioEp9GlbModel,
  'pagani-zonda-r': loadPaganiZondaRModel,
  'koenigsegg-jesko-attack': loadJeskoAttackGlbModel,
  'lego-ferrari-fxxk': loadLegoFxxkGlbModel,
  'lego-mclaren-senna-gtr': loadLegoSennaGtrGlbModel,
  'tesla-cybertruck': loadTeslaCybertruckGlbModel,
  'lykan-hypersport': loadLykanHyperSportGlbModel,
  'ford-mustang-gt': loadFordMustangGtGlbModel,
  'dodge-challenger-demon': loadDodgeChallengerDemonGlbModel,
  'ford-f150-raptor': loadFordF150RaptorGlbModel,
};

const MAX_CACHED_MODELS = 4;
const MAX_BACKING_W = 960;
const MAX_BACKING_H = 600;
const CAMERA_DIR = new THREE.Vector3(0.80, 0.27, -0.74).normalize(); // 与车卡快照同机位

const state = {
  container: null,       // 当前挂载容器（#title-car 或 #garage-car）
  wrap: null,            // canvas 包裹层（随渲染器迁移）
  renderer: null,
  scene: null,
  camera: null,
  lights: null,
  envRT: null,
  flameMaterials: null,
  customizer: null,
  models: new Map(),     // modelId -> { car, size, center }（插入序 = LRU）
  loading: new Map(),    // modelId -> Promise
  currentModelId: null,
  paint: 'factory',
  flame: 'blue',
  rafId: null,
  burstUntil: 0,
  resizeObserver: null,
  token: 0,              // 挂载竞态守卫：快速切屏时旧请求作废
  disposed: true,
};

function isAnimatedPaintOrFlame() {
  return Boolean(PAINT_3D[state.paint]?.animated || FLAME_3D[state.flame]?.animated);
}

function ensureEngine() {
  if (state.renderer) return true;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
  } catch (err) {
    console.warn('[Car3DDisplay] WebGL 不可用，回退快照:', err);
    return false;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = 'car-3d-display-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  // 光照与车卡快照同配方（probe-cards.html），保证卡面与实车观感一致
  const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x16365e, 1.35);
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(4, 6.5, -3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight(0x9fd4ff, 1.5);
  rim.position.set(-5, 3.5, 4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55);
  fill.position.set(2, 1.5, 6);
  scene.add(hemi, key, rim, fill);

  // 无平台：仅柔和接触阴影，背景透出页面自身氛围
  const shadowCatcher = new THREE.Mesh(
    new THREE.CircleGeometry(4.6, 56),
    new THREE.ShadowMaterial({ opacity: 0.38 }),
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = -0.001;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  state.renderer = renderer;
  state.scene = scene;
  state.envRT = envRT;
  state.lights = { hemi, key, rim, fill };
  state.camera = new THREE.PerspectiveCamera(34, 1.6, 0.1, 100);
  state.flameMaterials = {
    flameOuter: new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide,
    }),
    flameInner: new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide,
    }),
    flameShock: new THREE.MeshBasicMaterial({
      color: 0xdff9ff, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  };
  state.customizer = new Car3DCustomizer();
  state.customizer.paintId = state.paint;
  state.customizer.flameId = state.flame;
  // 已缓存模型在渲染器重建后重新入场（几何/贴图驻留 CPU，GPU 重新上传）；
  // 尾焰网格改绑新材质套件，否则 customizer 改的是新材质、网格还挂旧材质
  for (const entry of state.models.values()) {
    entry.car.carRoot.visible = false;
    for (const plume of entry.car.flamePlumes || []) {
      plume.outerMesh.material = state.flameMaterials.flameOuter;
      plume.innerMesh.material = state.flameMaterials.flameInner;
      plume.shock1.material = state.flameMaterials.flameShock;
      plume.shock2.material = state.flameMaterials.flameShock;
    }
    scene.add(entry.car.carRoot);
  }
  state.disposed = false;
  return true;
}

function applyLighting(modelId) {
  const mul = SHOWROOM_MODELS[modelId]?.defaultLighting ?? 1;
  if (!state.lights) return;
  state.lights.hemi.intensity = 1.35 * mul;
  state.lights.key.intensity = 2.6 * mul;
  state.lights.rim.intensity = 1.5 * mul;
  state.lights.fill.intensity = 0.55 * mul;
}

function measureCar(car) {
  car.carRoot.updateMatrixWorld(true);
  const box = new THREE.Box3();
  car.carRoot.traverse((o) => {
    if (!o.isMesh) return;
    let p = o;
    let hidden = false;
    while (p) {
      if (!p.visible || p === car.flamesGroup) { hidden = true; break; }
      p = p.parent;
    }
    if (!hidden) box.expandByObject(o);
  });
  let size = box.getSize(new THREE.Vector3());
  let center = box.getCenter(new THREE.Vector3());
  // RTR 负缩放节点 AABB 膨胀（真实车长已归一化 4.72），用名义尺寸拟合
  if (size.x > 5.2 || size.z > 3) {
    size = new THREE.Vector3(4.72, 1.42, 2.02);
    center = new THREE.Vector3(0, 0.71, 0);
  }
  return { size, center };
}

function fitCamera(entry) {
  if (!state.camera || !state.wrap) return;
  const w = state.wrap.clientWidth || 640;
  const h = state.wrap.clientHeight || 400;
  const aspect = Math.max(0.6, w / h);
  state.camera.aspect = aspect;
  const { size, center } = entry;
  const fitH = size.y * 2.6;
  const fitW = (size.x * 0.72 + size.z * 0.78) * 1.02;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(34 / 2));
  const dist = Math.max(fitW / (2 * tanHalf * aspect), fitH / (2 * tanHalf)) * 1.04;
  const target = new THREE.Vector3(center.x * 0.4, Math.max(0.34, size.y * 0.42), 0);
  state.camera.position.copy(target).addScaledVector(CAMERA_DIR, dist);
  state.camera.lookAt(target);
  state.camera.updateProjectionMatrix();
}

function resizeRenderer() {
  if (!state.renderer || !state.wrap) return;
  const w = state.wrap.clientWidth;
  const h = state.wrap.clientHeight;
  if (w < 8 || h < 8) return;
  const dpr = Math.min(window.devicePixelRatio || 1, (()=>{try{const v=JSON.parse(localStorage.getItem('nitroword.v1.profile')||'{}')?.settings?.renderScale;return v==='smooth'?1:v==='high'?2:1.5;}catch{return 1.5;}})());
  const scale = Math.min(dpr, MAX_BACKING_W / w, MAX_BACKING_H / h);
  state.renderer.setPixelRatio(Math.max(0.5, scale));
  state.renderer.setSize(w, h);
  const entry = state.models.get(state.currentModelId);
  if (entry) fitCamera(entry);
}

function renderOnce(now = performance.now()) {
  if (!state.renderer || !state.container) return;
  state.customizer?.update(now / 1000);
  // 尾焰脉冲：换装后短暂放大再回落，静止帧保持常态焰长
  const entry = state.models.get(state.currentModelId);
  const burstLeft = state.burstUntil - now;
  const burstK = burstLeft > 0 ? 1 + 0.85 * Math.sin(Math.min(1, burstLeft / 900) * Math.PI) : 1;
  if (entry?.car.flamePlumes) {
    for (const plume of entry.car.flamePlumes) {
      // 前 3/4 机位尾焰沿车身轴向透视缩短且被后翼子板遮挡：
      // 展示焰长放大到约 3.8 倍，焰尖探出车尾轮廓才看得见颜色（探针实测）
      plume.outerMesh.scale.set(3.8 * burstK, 2.8, 2.8);
      plume.innerMesh.scale.set(3.8 * burstK, 2.8, 2.8);
    }
  }
  if (entry?.car.flameLight) entry.car.flameLight.intensity = 1.15 * burstK;
  state.renderer.render(state.scene, state.camera);
}

/** 按需渲染调度：普通变更画一帧；脉冲期/动态涂装期间低频续帧，结束自动停。 */
function requestRender({ burst = false } = {}) {
  if (burst) state.burstUntil = performance.now() + 900;
  if (state.rafId || !state.renderer || document.hidden) return;
  let lastDraw = 0;
  const tick = (now) => {
    state.rafId = null;
    if (!state.renderer || !state.container || document.hidden) return;
    const animated = isAnimatedPaintOrFlame();
    const bursting = now < state.burstUntil;
    // 动态涂装限约 20fps；脉冲动画走满帧但只持续 0.9s
    if (!bursting && animated && now - lastDraw < 50) {
      state.rafId = requestAnimationFrame(tick);
      return;
    }
    lastDraw = now;
    renderOnce(now);
    if (bursting || animated) state.rafId = requestAnimationFrame(tick);
  };
  state.rafId = requestAnimationFrame(tick);
}

function disposeEntry(entry) {
  const shared = new Set(Object.values(state.flameMaterials || {}));
  entry.car.carRoot.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const mat of mats) {
      if (shared.has(mat)) continue;
      for (const key of Object.keys(mat)) {
        const v = mat[key];
        if (v && v.isTexture) v.dispose();
      }
      mat.dispose();
    }
  });
  state.scene?.remove(entry.car.carRoot);
}

function evictCache(keepId) {
  while (state.models.size > MAX_CACHED_MODELS) {
    const oldestId = [...state.models.keys()].find((id) => id !== keepId);
    if (!oldestId) break;
    disposeEntry(state.models.get(oldestId));
    state.models.delete(oldestId);
  }
}

async function loadModel(modelId) {
  if (state.models.has(modelId)) {
    // LRU 触碰：移到队尾
    const entry = state.models.get(modelId);
    state.models.delete(modelId);
    state.models.set(modelId, entry);
    return entry;
  }
  if (!state.loading.has(modelId)) {
    const promise = (async () => {
      let car;
      if (SPECIAL_LOADERS[modelId]) {
        car = await SPECIAL_LOADERS[modelId](state.flameMaterials);
      } else if (GENERIC_GLB_CARS[modelId]) {
        car = await loadGenericGlbModel(state.flameMaterials, modelId, {
          accentHex: SHOWROOM_MODELS[modelId]?.accentHex,
        });
      } else {
        throw new Error(`未知 3D 模型 ${modelId}`);
      }
      car.carRoot.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      if (car.flamesGroup) car.flamesGroup.visible = true;
      const { size, center } = measureCar(car);
      const entry = { car, size, center };
      car.carRoot.visible = false;
      state.models.set(modelId, entry);
      if (state.scene) state.scene.add(car.carRoot);
      evictCache(modelId);
      return entry;
    })().finally(() => state.loading.delete(modelId));
    state.loading.set(modelId, promise);
  }
  return state.loading.get(modelId);
}

function activate(modelId, entry) {
  for (const [id, e] of state.models) e.car.carRoot.visible = id === modelId;
  state.currentModelId = modelId;
  applyLighting(modelId);
  state.customizer.paintId = state.paint;
  state.customizer.flameId = state.flame;
  state.customizer.setModel(entry.car, modelId, state.flameMaterials);
  fitCamera(entry);
}

/**
 * 把共享 3D 展示挂到 container 并套用配置。
 * config: { modelId, paint, flame, fallbackSrc }
 * 返回 Promise<boolean> 是否成功显示 3D（失败时容器内留快照回退图）。
 */
export async function mountCar3DDisplay(container, config) {
  if (!container || !config?.modelId) return false;
  const token = ++state.token;
  state.paint = config.paint || 'factory';
  state.flame = config.flame || 'blue';

  if (!ensureEngine()) {
    showFallback(container, config.fallbackSrc);
    return false;
  }

  // 迁移包裹层到新容器（主页 ↔ 车库共用同一 canvas）
  if (!state.wrap) {
    state.wrap = document.createElement('div');
    state.wrap.className = 'car-3d-display';
  }
  if (state.wrap.parentElement !== container) {
    container.replaceChildren(state.wrap);
  }
  state.container = container;
  if (state.renderer.domElement.parentElement !== state.wrap) {
    state.wrap.replaceChildren(state.renderer.domElement);
  }
  // 先快照后模型：未缓存的新车立刻摘 is-ready 让旧车 canvas 淡出，
  // 同机位快照占位即时显形（CSS 中 is-loading 的 ::before 无过渡延迟）；
  // 已缓存车型不走占位，避免回切闪烁。
  const cached = state.models.has(config.modelId) && state.currentModelId === config.modelId;
  if (config.fallbackSrc) state.wrap.style.setProperty('--car-3d-fallback', `url("${config.fallbackSrc}")`);
  else state.wrap.style.removeProperty('--car-3d-fallback');
  if (!cached) {
    state.wrap.classList.remove('is-ready');
    state.wrap.classList.add('is-loading');
  }

  if (state.resizeObserver) state.resizeObserver.disconnect();
  if (typeof ResizeObserver !== 'undefined') {
    state.resizeObserver = new ResizeObserver(() => {
      resizeRenderer();
      requestRender();
    });
    state.resizeObserver.observe(state.wrap);
  }
  resizeRenderer();

  try {
    const entry = await loadModel(config.modelId);
    if (token !== state.token || state.disposed) return false;
    activate(config.modelId, entry);
    resizeRenderer();
    renderOnce(); // 先同步画好首帧，再淡入，避免淡入的是空白/旧帧
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (token !== state.token || state.disposed) return false;
    state.wrap.classList.remove('is-loading');
    state.wrap.classList.add('is-ready');
    requestRender({ burst: true });
    return true;
  } catch (err) {
    console.warn('[Car3DDisplay] 模型加载失败，回退快照:', config.modelId, err);
    if (token === state.token) showFallback(container, config.fallbackSrc);
    return false;
  }
}

/** 仅更新涂装/尾焰（车库预览点选时调用，不重挂载）。 */
export function updateCar3DDisplay(config) {
  // 模型加载中（currentModelId 尚为空）也要先记下涂装/尾焰，
  // 否则加载完成 activate 用旧值套装，预览仍是原厂色、像快照没关。
  let changed = false;
  if (config.paint && config.paint !== state.paint) {
    state.paint = config.paint;
    state.customizer?.setPaint(config.paint);
    changed = true;
  }
  if (config.flame && config.flame !== state.flame) {
    state.flame = config.flame;
    state.customizer?.setFlame(config.flame);
    changed = true;
  }
  if (!changed) return;
  // 已有模型在场时确保快照占位已摘除，涂装变化直接可见
  if (state.currentModelId && state.wrap) {
    state.wrap.classList.remove('is-loading');
    state.wrap.classList.add('is-ready');
  }
  if (state.renderer && state.currentModelId) requestRender({ burst: true });
}

/** 换装脉冲（购买/装车反馈时调用）。 */
export function burstCar3DDisplay() {
  requestRender({ burst: true });
}

function showFallback(container, src) {
  state.container = null;
  if (src) {
    container.innerHTML = `<img class="car-3d-display-fallback" src="${src}" alt="" decoding="async">`;
  } else {
    container.innerHTML = '<div class="car-3d-display-fallback car-3d-display-empty">3D 座驾加载失败</div>';
  }
}

/**
 * 离场释放：进赛道/3D 展厅/结果页前调用。释放 WebGL 上下文与环境贴图，
 * 模型几何/贴图保留在内存缓存（上限 4 辆）供返回时快速重建渲染器复用。
 */
export function disposeCar3DDisplay() {
  state.token++;
  if (state.rafId) cancelAnimationFrame(state.rafId);
  state.rafId = null;
  if (state.resizeObserver) state.resizeObserver.disconnect();
  state.resizeObserver = null;
  state.container = null;
  state.currentModelId = null;
  if (state.wrap) {
    state.wrap.classList.remove('is-ready');
    state.wrap.remove();
  }
  if (state.envRT) state.envRT.dispose();
  state.envRT = null;
  if (state.renderer) {
    state.renderer.dispose();
    state.renderer.forceContextLoss?.();
  }
  state.renderer = null;
  state.scene = null;
  state.camera = null;
  state.lights = null;
  state.flameMaterials = null;
  state.customizer = null;
  state.disposed = true;
}

window.__car3dDisplayState = state; // 诊断探针（真机验收时可查渲染器/缓存状态）

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = null;
  } else if (state.renderer && state.container) {
    requestRender();
  }
});
