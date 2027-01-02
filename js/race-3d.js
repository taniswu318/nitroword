/**
 * race-3d.js — NitroWord 3D 极速模式
 *
 * 第三人称追车视角 · 霓虹夜赛道 · 答对加速 / 答错减半
 * GLB 对手车竞速（答题不佳会被超车）· 程序化慢车补车流密度 · 路障避让漂移 · 按距离出现的侧边斜坡飞跃
 *
 * 座驾：当前装备的带 3D 模型座驾（27 台真实车型 GLB），
 * 或主页试玩入口的默认 Pagani Zonda R。各模型作者/许可见页面左下角署名。
 * 引擎：Three.js 0.170.0，本地托管于 js/vendor/（无 CDN 依赖）。
 *
 * 对局规则由 main.js 传入的 session 决定：关卡/无尽与 2D 同规则
 * （题量、错题复现、EP、结算），试玩为独立 10 题。
 * 本模块不修改词库、存档结构与云同步。
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  loadNioEp9GlbModel, loadPaganiZondaRModel, loadJeskoAttackGlbModel,
  loadLegoFxxkGlbModel, loadLegoSennaGtrGlbModel, loadTeslaCybertruckGlbModel,
  loadLykanHyperSportGlbModel, loadFordMustangGtGlbModel,
  loadDodgeChallengerDemonGlbModel, loadFordF150RaptorGlbModel, loadGenericGlbModel, GENERIC_GLB_CARS,
  attachMeshoptDecoder, modelUrlWithCacheVersion,
} from './car-3d-glb-loader.js?v=57';
import { Car3DCustomizer } from './car-3d-paint.js?v=29';

const GLB_LOADERS = {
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

/* ------------------------------------------------------------------ */
/* 常量                                                                */
/* ------------------------------------------------------------------ */

const LANES = [-3.6, 0, 3.6];
// 起跳频率：不看连对，按行驶距离出现——首座约 380 世界单位后，
// 之后每 480~680 一座（巡航约每 12~16 秒、高速约每 6~9 秒一座）。
const RAMP_FIRST_AT = 320;
const RAMP_INTERVAL = [420, 600];
// 对手车：每局随机 2~3 种项目 GLB 车型，每种一个实例常驻赛道。
// AI 速度控制（赛车游戏式）：每辆有自己的真实极速与油门状态机——
// 身后会踩油门追赶超车，前方也会继续加速抛离玩家（最高逼近自身极速），
// 偶尔收油巡航制造拉锯；橡皮筋只做软约束：甩太远时收油等玩家追近，
// 落太远时深踩追回，避免对手消失或永远追不上。
// 实例在视线外回收重生（前方雾外 / 身后），让玩家觉得一直有其他车在开。
function renderScaleCap(){try{const v=JSON.parse(localStorage.getItem('nitroword.v1.profile')||'{}')?.settings?.renderScale;return v==='smooth'?1:v==='high'?2:1.5;}catch{return 1.5;}}
const RIVAL_COUNT = 2; // GLB 对手车最多 2 辆
const RIVAL_SPEED_FRACS = [0.98, 1.08];
const TRAFFIC_MIN_GAP = 58; // 重生时与其它车辆的最小纵向间距，拉开车距避免扎堆

/**
 * 各座驾真实极速（km/h）与动力形式——连对速度阶梯按极速比例缩放。
 * Zonda R 375 为厂商宣称值（官方规格 >350）；Jesko Attack 482 为理论宣称
 * （Koenigsegg 未正式公布/实测 Attack 极速）；Senna GTR 340 为通行估计
 * （McLaren 未公布，沿用公路版 Senna 数据）；FXX K 350 宣称值；
 * EP9 313 齿比限制；Cybertruck 209 为三电机 Cyberbeast 电子限速；
 * Lykan HyperSport 395 为厂商宣称值（245 mph，无独立实测）；
 * Mustang GT 240 为电子限速（149 mph，Car and Driver 实测触限）；
 * Challenger Demon 270 为电子限速（168 mph，保护原厂直线加速胎）；
 * F-150 Raptor 172 为电子限速（107 mph）；Fenomeno 官方宣称 >350，
 * 取 350；Tourbillon 445 为宣称极速（速度钥匙解锁）；McLaren F1 386
 * 为 1998 年实测值；F80 350 与 Huayra R Evo 350 为厂商宣称值。
 */
const CAR_SPECS_3D = {
  'pagani-zonda-r': { topSpeed: 375, engine: 'v12', gears: 6 },
  'nio-ep9': { topSpeed: 313, engine: 'electric', gears: 1 },
  'koenigsegg-jesko-attack': { topSpeed: 482, engine: 'v8', gears: 9 },
  'tesla-cybertruck': { topSpeed: 209, engine: 'electric', gears: 1 },
  'lego-ferrari-fxxk': { topSpeed: 350, engine: 'v12', gears: 7 },
  'lego-mclaren-senna-gtr': { topSpeed: 340, engine: 'v8', gears: 7 },
  'lykan-hypersport': { topSpeed: 395, engine: 'flat6', gears: 7 },
  'ford-mustang-gt': { topSpeed: 240, engine: 'v8na', gears: 5 },
  'dodge-challenger-demon': { topSpeed: 270, engine: 'v8sc', gears: 8 },
  'ford-f150-raptor': { topSpeed: 172, engine: 'v6tt', gears: 10 },
  'peugeot-inception': { topSpeed: 250, engine: 'electric', gears: 1 },
  'mazda-furai': { topSpeed: 290, engine: 'rotary', gears: 6 },
  'ford-gt': { topSpeed: 347, engine: 'v6tt', gears: 7 },
  'de-tomaso-p72': { topSpeed: 340, engine: 'v8sc', gears: 6 },
  'porsche-918-asphalt': { topSpeed: 345, engine: 'v8', gears: 7 },
  'apollo-evo': { topSpeed: 335, engine: 'v12', gears: 6 },
  'ferrari-laferrari': { topSpeed: 350, engine: 'v12', gears: 7 },
  'mclaren-w1': { topSpeed: 350, engine: 'v8', gears: 8 },
  'ferrari-fxxk-real': { topSpeed: 350, engine: 'v12', gears: 7 },
  'nilu27': { topSpeed: 400, engine: 'v12', gears: 7 },
  'jesko-sadairs-spear': { topSpeed: 480, engine: 'v8', gears: 9 },
  'devel-sixteen': { topSpeed: 560, engine: 'v16', gears: 8 },
  'lamborghini-fenomeno': { topSpeed: 350, engine: 'v12', gears: 8 },
  'bugatti-tourbillon': { topSpeed: 445, engine: 'v16', gears: 8 },
  'pagani-huayra-r-evo': { topSpeed: 350, engine: 'v12', gears: 6 },
  'mclaren-f1': { topSpeed: 386, engine: 'v12', gears: 6 },
  'ferrari-f80': { topSpeed: 350, engine: 'v6tt', gears: 8 },
  'toyota-ae86': { topSpeed: 195, engine: 'v8na', gears: 5 },
  'vw-idr': { topSpeed: 270, engine: 'electric', gears: 1 },
  'mercedes-silver-lightning': { topSpeed: 350, engine: 'electric', gears: 1 },
  'vencer-sarthe': { topSpeed: 338, engine: 'v8sc', gears: 6 },
  'lamborghini-temerario': { topSpeed: 343, engine: 'v8', gears: 8 },
  'byd-yangwang-u9': { topSpeed: 309, engine: 'electric', gears: 1 },
  'lamborghini-temerario-gt3': { topSpeed: 290, engine: 'v8', gears: 6 },
  'lamborghini-countach-lpi': { topSpeed: 355, engine: 'v12', gears: 7 },
  'apollo-ie': { topSpeed: 335, engine: 'v12', gears: 6 },
  'pininfarina-battista': { topSpeed: 350, engine: 'electric', gears: 1 },
  'nissan-gtr-r35': { topSpeed: 315, engine: 'v6tt', gears: 6 },
  'ferrari-499p': { topSpeed: 340, engine: 'v6tt', gears: 7 },
  'rimac-nevera-r': { topSpeed: 431, engine: 'electric', gears: 1 },
  'ford-mustang-rtr': { topSpeed: 300, engine: 'v8sc', gears: 6 },
  'mazda-rx7': { topSpeed: 250, engine: 'rotary', gears: 5 },
  'nissan-r34': { topSpeed: 265, engine: 'v6tt', gears: 6 },
  'mercedes-g63': { topSpeed: 220, engine: 'v8', gears: 7 },
  'porsche-911-gt3rs': { topSpeed: 312, engine: 'flat6', gears: 7 },
  'ferrari-sf90': { topSpeed: 340, engine: 'v8', gears: 8 },
  'lamborghini-revuelto': { topSpeed: 350, engine: 'v12', gears: 8 },
  'czinger-21c': { topSpeed: 408, engine: 'v8', gears: 7 },
  'rimac-nevera': { topSpeed: 412, engine: 'electric', gears: 1 },
  'bugatti-bolide': { topSpeed: 400, engine: 'v16', gears: 7 },
  'ssc-tuatara': { topSpeed: 474, engine: 'v8', gears: 7 },
  'aspark-owl': { topSpeed: 413, engine: 'electric', gears: 1 },
  'ferrari-daytona-sp3': { topSpeed: 340, engine: 'v12', gears: 7 },
  'minecraft-minecart': { topSpeed: 29, engine: 'electric', gears: 1 },
  'benz-patent-motorwagen': { topSpeed: 16, engine: 'v8na', gears: 1 },
  'hongqi-s9': { topSpeed: 400, engine: 'v8', gears: 7 },
  'aston-valkyrie-amr-pro': { topSpeed: 362, engine: 'v12', gears: 7 },
  'lotus-evija': { topSpeed: 350, engine: 'electric', gears: 1 },
  'lotus-evija-x': { topSpeed: 350, engine: 'electric', gears: 1 },
  'lotus-e-r9': { topSpeed: 360, engine: 'electric', gears: 1 },
  'lamborghini-scv12': { topSpeed: 330, engine: 'v12', gears: 6 },
  'tushek-aeon-e': { topSpeed: 450, engine: 'electric', gears: 1 },
  'tushek-aeon-r': { topSpeed: 450, engine: 'v8', gears: 7 },
  'koenigsegg-jesko-absolut': { topSpeed: 531, engine: 'v8', gears: 9 },
  'mclaren-senna': { topSpeed: 340, engine: 'v8', gears: 7 },
  'mclaren-senna-gtr': { topSpeed: 313, engine: 'v8', gears: 7 },
  'porsche-mission-r': { topSpeed: 300, engine: 'electric', gears: 1 },
  'toyota-gr-gt': { topSpeed: 320, engine: 'v8', gears: 8 },
  'hennessey-venom-f5': { topSpeed: 500, engine: 'v8', gears: 7 },
  'hennessey-venom-f5-revolution': { topSpeed: 402, engine: 'v8', gears: 7 },
  'vanda-dendrobium': { topSpeed: 320, engine: 'electric', gears: 1 },
  'koenigsegg-chimera': { topSpeed: 447, engine: 'v8', gears: 7 },
  'arash-imperium': { topSpeed: 520, engine: 'electric', gears: 1 },
  'raesr-tartarus': { topSpeed: 530, engine: 'electric', gears: 1 },
  'maserati-mc12': { topSpeed: 330, engine: 'v12', gears: 6 },
  'maserati-mc20': { topSpeed: 325, engine: 'v6tt', gears: 8 },
  'mcmurtry-speirling': { topSpeed: 306, engine: 'electric', gears: 1 },
  'mercedes-amg-one': { topSpeed: 352, engine: 'v6tt', gears: 7 },
  'genty-akylone': { topSpeed: 354, engine: 'v8', gears: 7 },
  'lamborghini-sesto-elemento': { topSpeed: 350, engine: 'v10', gears: 6 },
  'bentley-continental-gt3': { topSpeed: 295, engine: 'v8', gears: 6 },
  'toyota-gr-super-sport': { topSpeed: 330, engine: 'v6tt', gears: 6 },
  'koenigsegg-cc850': { topSpeed: 450, engine: 'v8', gears: 9 },
  'dodge-tomahawk-vision-gt': { topSpeed: 402, engine: 'v10', gears: 7 },
  'pagani-utopia': { topSpeed: 350, engine: 'v12', gears: 7 },
  'pagani-imola': { topSpeed: 357, engine: 'v12', gears: 7 },
  'pagani-huayra-codalunga': { topSpeed: 370, engine: 'v12', gears: 7 },
  'peugeot-9x8': { topSpeed: 339, engine: 'v6tt', gears: 7 },
  'mercedes-biome': { topSpeed: 300, engine: 'electric', gears: 1 },
  'ferrari-f40': { topSpeed: 324, engine: 'v8', gears: 5 },
  'ferrari-512s-modulo': { topSpeed: 354, engine: 'v12', gears: 5 },
  'ferrari-j50': { topSpeed: 325, engine: 'v8', gears: 7 },
  'cadillac-cien': { topSpeed: 349, engine: 'v12', gears: 6 },
  'tvr-cerbera-speed12': { topSpeed: 386, engine: 'v12', gears: 6 },
  'faraday-ff91': { topSpeed: 250, engine: 'electric', gears: 1 },
  'faraday-ffzero1': { topSpeed: 320, engine: 'electric', gears: 1 },
  'ginetta-g60': { topSpeed: 266, engine: 'v6tt', gears: 6 },
  'brabham-bt62': { topSpeed: 322, engine: 'v8', gears: 6 },
  'italdesign-davinci': { topSpeed: 323, engine: 'electric', gears: 1 },
  'inferno-exotic-car': { topSpeed: 395, engine: 'v8', gears: 7 },
};
for (const id of Object.keys(GENERIC_GLB_CARS)) GLB_LOADERS[id] = (m) => loadGenericGlbModel(m, id);
/** 连对阶梯占极速的比例（巡航约 47% → 连对 7 触顶真实极速） */
const COMBO_SPEED_FRACS = [0.472, 0.559, 0.646, 0.733, 0.814, 0.894, 0.957, 1];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
/** smootherstep：两端一阶导数均为 0，起止无速度突跳。 */
const smootherstep = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/**
 * 翻滚缓动：起点导数 s0>0（起飞瞬间已有角速度，承接爬坡时坡面拧倾的
 * 角速度，无 smootherstep 的零导数「角度冻结」死区），终点导数 0
 * （触地前角速度衰减到 0）。三次 Hermite：e(0)=0, e(1)=1, e'(0)=s0, e'(1)=0。
 */
function rollEase(t, s0) {
  const x = clamp(t, 0, 1);
  return (s0 - 2) * x * x * x + (3 - 2 * s0) * x * x + s0 * x;
}

/** 三次 Hermite 样条：给定两端位置与速度（对归一化 t 的导数），保证轨迹速度连续。 */
function hermite(t, p0, m0, p1, m1) {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0
    + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
}

/** 表显速度 → 世界滚动速度（单位/秒）。322 时体感为巡航两倍。 */
function worldSpeedFor(kmh, spec) {
  const cruise = spec.topSpeed * COMBO_SPEED_FRACS[0];
  // 对手车速度可低于玩家巡航、也可超过玩家极速（用自身极速加速抛离），
  // 故 t 允许越界：下限对应收油慢行，上限封顶避免相对速度失控瞬间消失。
  const t = clamp((kmh - cruise) / (spec.topSpeed - cruise), -0.35, 1.3);
  // 巡航世界速度随极速略增（慢车也不老太太），触顶时体感翻倍
  const base = 37 + 11 * Math.min(spec.topSpeed, 482) / 482;
  return base * (1 + t);
}

/** 飞行参数：玩家与对手车共用同一套（时长/峰值/起飞拧倾/落点）。 */
function makeFlight(rolls, side, world, startX = side * RAMP_CAR_X) {
  const duration = rolls >= 2 ? 2.05 : 1.55;
  // 从车实际横向位置起飞：避让时玩家可能只压到外侧车道而非坡面中心线，
  // 若飞行轨迹写死中心线，起飞首帧会横向瞬移（看起来闪一下）。
  const u = clamp((Math.abs(startX) - RAMP_INNER_X) / RAMP_WIDTH, 0.05, 1);
  const bank = Math.atan(rampBankSlope(1, u));
  const launchRollRate = clamp(1.24 * world / RAMP_LENGTH, 1.7, 3.2);
  const rollS0 = clamp(launchRollRate * duration / (Math.PI * 2 * rolls - bank), 0.3, 0.8);
  return {
    t: 0, duration, rolls, side,
    peak: rolls >= 2 ? 6.4 : 5.2,
    startX,
    endX: side * 2.6,
    launchY: rampHeight(1, u),
    bank, rollS0,
    launchPitch: -Math.atan(rampPitchSlope(1, u)),
  };
}
/** 飞行姿态：玩家与对手车共用（高度样条/横滑/翻滚/俯仰/横摆）。 */
function flightPoseAt(f, t) {
  const peakT = 0.45;
  let y;
  if (t < peakT) y = hermite(t / peakT, f.launchY, 5.6 * peakT, f.peak, 0);
  else {
    const u = (t - peakT) / (1 - peakT);
    y = hermite(u, f.peak, 0, 0, -4.2 * f.duration * (1 - peakT));
  }
  const slide = smootherstep((t - 0.05) / 0.95);
  return {
    x: lerp(f.startX, f.endX, slide), y,
    rollZ: f.side * (f.bank + (Math.PI * 2 * f.rolls - f.bank) * rollEase(t, f.rollS0)),
    pitchX: f.launchPitch * (1 - rollEase(t / 0.4, 0.7))
      + 0.17 * smootherstep((t - 0.5) / 0.42)
      - 0.12 * smootherstep((t - 0.88) / 0.12),
    yawY: -f.side * 0.11 * Math.sin(Math.PI * clamp(slide, 0, 1)),
  };
}
/** 落地悬挂回弹：玩家与对手车共用。 */
function landingBounce(t) {
  return -0.23 * Math.exp(-3.1 * t) * Math.sin(Math.PI * 2 * 1.85 * t);
}

function gearFor(kmh, spec) {
  if (spec.gears <= 1) return 1; // 电车单速变速箱
  const frac = kmh / spec.topSpeed;
  return clamp(Math.ceil(frac * spec.gears), 1, spec.gears);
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
/* 五大赛区 3D 场景主题（与 2D bg.js ZONE_THEMES 对应）                  */
/* 1 新手起步区·霓虹街头 / 2 峡谷漂移区·疾风山道 / 3 湾岸高速区·午夜流光 */
/* 4 赛博都市区·电光天际 / 5 传奇殿堂区·勒芒巅峰                        */
/* 短语(6)/习语(7)/俚语(8)区在 2D 无独立场景，映射 3/2/4（同 bg.setZone）*/
/* ------------------------------------------------------------------ */

const ZONE_THEMES_3D = {
  1: {
    name: '新手起步区 · 霓虹街头',
    sky: [0x0d3a5c, 0x0a1e3d, 0x030a18], fog: 0x0a1830,
    sun: 0x35d6ff, sunPos: [-50, 34, -330], sunScale: 120,
    hemi: [0x7fb8e8, 0x101a2e, 0.85], key: [0xbfe6ff, 1.9], rim: [0xff4081, 1.0],
    ground: 0x0c1220, railL: 0x35d6ff, railR: 0xff4081, lamp: 0xbfe6ff, gantry: 0x35d6ff,
    mountain: 0x10263f, props: 'street',
  },
  2: {
    name: '峡谷漂移区 · 疾风山道',
    sky: [0x1d4a38, 0x0c2a24, 0x04100d], fog: 0x0a2019,
    sun: 0xeaffea, sunPos: [90, 95, -330], sunScale: 62, moon: true,
    hemi: [0x9fd8b0, 0x0c1c14, 0.8], key: [0xd8ffd8, 1.6], rim: [0x7cff3f, 0.9],
    ground: 0x0d1f16, railL: 0x7cff3f, railR: 0xfacc15, lamp: 0xd8ffb0, gantry: 0x7cff3f,
    mountain: 0x12312a, props: 'canyon',
  },
  3: {
    name: '湾岸高速区 · 午夜流光',
    sky: [0xff7a18, 0x3d2438, 0x050b1c], fog: 0x1a1626,
    sun: 0xff9a3c, sunPos: [-30, 20, -330], sunScale: 170,
    hemi: [0x8a90c8, 0x1a1220, 0.85], key: [0xffb37a, 2.0], rim: [0x38bdf8, 1.1],
    ground: 0x0a1428, railL: 0xff7a18, railR: 0x38bdf8, lamp: 0xffd9a0, gantry: 0xff7a18,
    mountain: 0x1c2440, props: 'bay',
  },
  4: {
    name: '赛博都市区 · 电光天际',
    sky: [0xff2bd6, 0x3d0a59, 0x0b041c], fog: 0x1c0733,
    sun: 0xff4d94, sunPos: [35, 42, -330], sunScale: 150, synthSun: true,
    hemi: [0xb07fe8, 0x180a30, 0.9], key: [0xff9ae0, 1.9], rim: [0x00e5ff, 1.2],
    ground: 0x120826, railL: 0xff2bd6, railR: 0x00e5ff, lamp: 0xffb0ec, gantry: 0xff2bd6,
    mountain: 0x240840, props: 'cyber',
  },
  5: {
    name: '传奇殿堂区 · 勒芒巅峰',
    sky: [0xffb84d, 0x38220f, 0x0b0912], fog: 0x1e150c,
    sun: 0xffd54a, sunPos: [0, 30, -330], sunScale: 160,
    hemi: [0xe8c88a, 0x1e1408, 0.9], key: [0xffe0a0, 2.1], rim: [0xff3b5c, 1.0],
    ground: 0x161008, railL: 0xffd54a, railR: 0xff3b5c, lamp: 0xffe9b0, gantry: 0xffd54a,
    mountain: 0x2a1c10, props: 'apex',
  },
};


/* ------------------------------------------------------------------ */
/* 路侧景物模型（CC0 模型包，文件由 Tanis 上传到 assets/models/scenery/） */
/* manifest.json 的 files 列出已上传模型；为空时保留现有程序化景物。 */
/* 来源：Kenney (kenney.nl, CC0) + kkyqr (itch.io, CC0)，清单见汇报。   */
/* ------------------------------------------------------------------ */

const SCENERY_BASE = './assets/models/';
// [相对路径, 目标高度(m), 中心距赛道中心 |x| 范围, 每侧数量, 旋转Y, 按宽度缩放]
// 2026-12-29 景物升级：主体换 Quaternius CC0 正常面数模型（scenery2/，
// Tanis 上传，树 1.6k-10k 面、建筑 18k-45k 面），Kenney/kkyqr 低模只保留
// 小道具（路灯/红绿灯/高速牌/旗杆/泛光灯塔/看台/帐篷/棕榈/信号塔）。
// 建筑实例面数高，数量刻意压低（远景排只用 Small/Medium），靠间距+小道具
// 填空档；边缘保持 |x|>=9.8。RockPath 是扁平石板，按宽度缩放作崖基石台。
const S2N = 'scenery2/nature/', S2C = 'scenery2/city/';
const SCENERY_MODELS = {
  street: [
    [S2C + 'Building_Large_2.glb', 38, [34, 44], 1],
    [S2C + 'Building_Medium_2_001.glb', 30, [30, 40], 2],
    [S2C + 'Building_Small_1.glb', 22, [26, 34], 3],
    [S2C + 'Building_Small_1.glb', 26, [46, 60], 2],
    [S2C + 'Building_Medium_2_001.glb', 34, [50, 64], 2],
    [S2N + 'CommonTree_1.glb', 8, [13, 18], 3],
    [S2N + 'CommonTree_3.glb', 9, [14, 20], 3],
    ['scenery/kenney-roads/light-curved.glb', 6.5, [9.6, 9.6], 8],
    ['scenery/kkyqr/street_light.glb', 6.5, [9.6, 9.6], 6],
    ['scenery/kenney-roads/traffic-light.glb', 5.2, [9.8, 9.8], 3],
    ['scenery/kenney-roads/sign-highway.glb', 7, [11, 11], 3],
  ],
  cyber: [
    [S2C + 'Building_Large_2.glb', 48, [38, 50], 1],
    [S2C + 'Building_Medium_2_001.glb', 38, [32, 44], 2],
    [S2C + 'Building_Small_1.glb', 28, [28, 36], 3],
    [S2C + 'Building_Medium_2_001.glb', 42, [54, 70], 2],
    [S2C + 'Building_Small_1.glb', 32, [50, 64], 2],
    ['scenery/kkyqr/cell_tower.glb', 26, [26, 34], 3],
    ['scenery/kkyqr/floodlight_tower.glb', 17, [15, 15], 5],
    ['scenery/kenney-roads/light-curved.glb', 6.5, [9.6, 9.6], 8],
  ],
  canyon: [
    [S2N + 'Pine_1.glb', 9, [13, 22], 3],
    [S2N + 'Pine_2.glb', 10, [14, 24], 3],
    [S2N + 'Pine_3.glb', 8.5, [12, 20], 3],
    [S2N + 'Pine_4.glb', 11, [15, 26], 3],
    [S2N + 'Pine_5.glb', 9.5, [16, 28], 2],
    [S2N + 'DeadTree_1.glb', 8, [12, 18], 2],
    [S2N + 'DeadTree_2.glb', 9, [13, 20], 2],
    [S2N + 'TwistedTree_1.glb', 13, [24, 34], 1],
    [S2N + 'TwistedTree_3.glb', 12, [26, 36], 1],
    [S2N + 'Rock_Medium_1.glb', 4.5, [12, 18], 3],
    [S2N + 'Rock_Medium_2.glb', 3.8, [11, 16], 3],
    [S2N + 'Rock_Medium_3.glb', 5, [14, 22], 3],
    [S2N + 'RockPath_Round_Wide.glb', 18, [24, 34], 2, 0, true],
    [S2N + 'RockPath_Square_Wide.glb', 15, [20, 30], 2, 0, true],
    [S2N + 'Bush_Common.glb', 1.6, [10.5, 14], 4],
    ['scenery/kkyqr/wooden_water_tower.glb', 11, [19, 26], 2],
    ['scenery/kenney-nature/tent_detailedOpen.glb', 3.2, [12, 16], 2],
    ['scenery/kenney-nature/cactus_tall.glb', 3.4, [10.5, 14], 3],
  ],
  bay: [
    ['scenery/kenney-nature/tree_palm.glb', 8, [11, 17], 6],
    ['scenery/kkyqr/palm_tree.glb', 9, [12, 19], 5],
    [S2N + 'CommonTree_2.glb', 8.5, [15, 22], 3],
    [S2N + 'CommonTree_4.glb', 9.5, [16, 24], 3],
    [S2N + 'CommonTree_5.glb', 8, [14, 20], 2],
    [S2C + 'Building_Small_1.glb', 20, [34, 46], 2],
    [S2C + 'Building_Medium_2_001.glb', 26, [44, 58], 1],
    [S2C + 'Building_Small_1.glb', 24, [52, 66], 2],
    ['scenery/kkyqr/street_light.glb', 6.5, [9.6, 9.6], 8],
    ['scenery/kenney-roads/light-curved.glb', 6.5, [9.6, 9.6], 5],
    ['scenery/kenney-roads/sign-highway.glb', 7, [11, 11], 3],
    ['scenery/kkyqr/flag_pole.glb', 10, [12, 12], 3],
  ],
  apex: [
    ['scenery/kkyqr/grandstand_with_spectators.glb', 9, [25, 25], 5, 1.57],
    ['scenery/kkyqr/floodlight_tower.glb', 18, [15.5, 15.5], 6],
    ['scenery/kkyqr/flag_pole.glb', 10, [11, 11], 6],
    ['scenery/kkyqr/service_tent.glb', 4.5, [16, 20], 5, 1.57],
    [S2N + 'Pine_2.glb', 10, [16, 24], 3],
    [S2N + 'Pine_4.glb', 11, [18, 28], 2],
    [S2N + 'CommonTree_1.glb', 8.5, [15, 22], 3],
    [S2N + 'CommonTree_5.glb', 8, [14, 20], 2],
    ['scenery/kenney-nature/tent_detailedOpen.glb', 3.2, [12, 16], 3],
    ['scenery/kkyqr/street_light.glb', 6.5, [9.6, 9.6], 6],
  ],
};

function synthSunTexture() {
  const tex = makeCanvas(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 10, 0, h - 10);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(0.5, '#ff4d94');
    grad.addColorStop(1, '#a855f7');
    g.fillStyle = grad;
    g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 6; i++) g.fillRect(0, 140 + i * 18, w, 3 + i * 2.2);
    g.globalCompositeOperation = 'source-over';
  });
  return tex;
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
/* 程序化慢车（补车流密度）                                            */
/* 模型为昨天之前的原版交通车：侧面轮廓拉伸 + 倒角（轿车/掀背/SUV），  */
/* 清漆车漆、玻璃座舱、轮毂、贯穿尾灯、车牌/双排气/扩散器，           */
/* 非方块拼凑。2 辆常驻回收，与最多 2 辆 GLB 对手车并存；          */
/* 加玩家车同屏最多 5 辆。                                            */
/* ------------------------------------------------------------------ */

const SLOW_TRAFFIC_COUNT = 2;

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

  // 轮廓约定：车头在 -X（低引擎盖→前挡风），车尾在 +X（后窗→行李厢）。
  // 贯穿式尾灯带在车尾 +X（朝向后方追赶的玩家）+ 前大灯在车头 -X。
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x33060a, emissive: 0xff1e2e, emissiveIntensity: 2.6, roughness: 0.4,
  });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 1.5), tailMat);
  tail.position.set(2.34, kind === 'suv' ? 1.02 : 0.8, 0);
  group.add(tail);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x222211, emissive: 0xfff2c4, emissiveIntensity: 2.2, roughness: 0.4,
  });
  for (const hz of [-0.58, 0.58]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.42), headMat);
    head.position.set(-2.34, 0.74, hz);
    group.add(head);
  }
  // 车尾细节（玩家从后方看到）：车牌 + 双排气 + 扩散器
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.2, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xe8ecf4, roughness: 0.5, emissive: 0x333a44 }),
  );
  plate.position.set(2.36, 0.55, 0);
  group.add(plate);
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x9aa0ae, metalness: 0.95, roughness: 0.35 });
  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14);
  exhaustGeo.rotateZ(Math.PI / 2);
  for (const ez of [-0.55, 0.55]) {
    const exhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
    exhaust.position.set(2.34, 0.3, ez);
    group.add(exhaust);
  }
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.16, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.8 }),
  );
  diffuser.position.set(2.32, 0.22, 0);
  group.add(diffuser);
  // 车头 -X 转到赛道朝向（车头 -Z，与玩家同向；车尾 +X 朝向镜头）
  group.rotation.y = -Math.PI / 2;
  const wrap = new THREE.Group();
  wrap.add(group);
  wrap.userData.wheels = wheels;
  return wrap;
}

function buildSlowTrafficCar(glowTex, variant, color) {
  const kinds = ['sedan', 'hatch', 'suv'];
  const group = buildTrafficCar(kinds[variant % kinds.length], color);
  return { group, wheels: group.userData.wheels };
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
   * @param {object} ctx { store, audio, makeQuestion, session, car:{name,modelId,credit},
   *                       onExit, onRetry, onNextStage }
   */
  constructor(container, ctx) {
    this.container = container;
    this.ctx = ctx;
    this.disposed = false;
    this.raf = 0;
    window.__nitrowordRace3D = this; // 便于自动化验收探针读取对局状态
    this.spec = CAR_SPECS_3D[ctx.car.modelId] || CAR_SPECS_3D['pagani-zonda-r'];
    this.cruiseSpeed = Math.round(this.spec.topSpeed * COMBO_SPEED_FRACS[0]);
    this.comboSpeeds = COMBO_SPEED_FRACS.map((f) => Math.round(this.spec.topSpeed * f));
    this.buildDom();
  }

  /* ---------------- DOM ---------------- */

  buildDom() {
    // 接管 main.js 预渲染的 DOM（首题面板已在点击手势内显示并发音），
    // 不重建节点，面板位置在场景揭晓时不跳。
    if (!this.container.querySelector('[data-r3d-preload]')) {
    this.container.innerHTML = `
      <div class="r3d-wrap">
        <canvas class="r3d-canvas" aria-hidden="true"></canvas>
        <div class="r3d-vignette" aria-hidden="true"></div>
        <div class="r3d-hud">
          <div class="r3d-hud-left">
            <div class="r3d-chip"><span>分数</span><strong id="r3d-score">0</strong></div>
            <div class="r3d-chip"><span>连对</span><strong id="r3d-combo">×0</strong></div>
            <div class="r3d-chip"><span>题目</span><strong id="r3d-progress">-</strong></div>
            ${this.ctx.session.mode === 'endless' ? '<div class="r3d-chip r3d-vocab-chip"><span>实时词汇量</span><strong id="r3d-vocab">-</strong></div>' : ''}
          </div>
          <div class="r3d-hud-right">
            <button type="button" class="r3d-exit" id="r3d-exit">${this.ctx.session.exitLabel || '✕ 退出'}</button>
            <div class="r3d-speed"><strong id="r3d-speed">--</strong><span>KM/H · <em id="r3d-gear">1</em> 档 · 极速 ${this.spec.topSpeed}</span></div>
          </div>
        </div>
        <div class="r3d-mode-tag" id="r3d-mode-tag">${this.ctx.session.title || '3D 极速模式'}</div>
        <div class="r3d-banner hidden" id="r3d-banner" aria-live="polite"></div>
        <div class="r3d-quiz" id="r3d-quiz">
          <div class="r3d-word-card">
            <button type="button" class="r3d-speak" id="r3d-speak" aria-label="重听发音">🔊</button>
            <div class="r3d-word" id="r3d-word">READY</div>
            <div class="r3d-word-meta"><span id="r3d-ipa"></span><span class="r3d-pos" id="r3d-pos"></span></div>
          </div>
          <div class="r3d-options" id="r3d-options"></div>
          <button type="button" class="r3d-dontknow hidden" id="r3d-dontknow">🤷 不认识（0）</button>
        </div>
        <div class="r3d-loading" id="r3d-loading">
          <div class="r3d-loading-inner">
            <div class="r3d-loading-title">🏎️ ${this.ctx.session.title || '3D 极速模式'}</div>
            <div class="r3d-loading-sub" id="r3d-loading-sub">正在把${this.ctx.car.name}开上赛道…（真实极速 ${this.spec.topSpeed} km/h）</div>
            <div class="r3d-loading-bar"><div id="r3d-loading-fill"></div></div>
          </div>
        </div>
        <div class="r3d-result hidden" id="r3d-result"></div>
        <div class="r3d-credit">${this.ctx.car.credit || ''}</div>
      </div>`;
    }
    const $ = (id) => this.container.querySelector(id);
    this.dom = {
      canvas: $('.r3d-canvas'), score: $('#r3d-score'), combo: $('#r3d-combo'),
      progress: $('#r3d-progress'), vocab: $('#r3d-vocab'), speed: $('#r3d-speed'), gear: $('#r3d-gear'),
      banner: $('#r3d-banner'), quiz: $('#r3d-quiz'), word: $('#r3d-word'),
      ipa: $('#r3d-ipa'), pos: $('#r3d-pos'), options: $('#r3d-options'),
      loading: $('#r3d-loading'), loadingSub: $('#r3d-loading-sub'),
      loadingFill: $('#r3d-loading-fill'), result: $('#r3d-result'),
      dontKnow: $('#r3d-dontknow'),
    };
    // 预渲染 DOM 没有实时词汇量 chip（无尽模式）时补上，位置在题目 chip 之后
    if (this.ctx.session.mode === 'endless' && !this.dom.vocab) {
      const chip = document.createElement('div');
      chip.className = 'r3d-chip r3d-vocab-chip';
      chip.innerHTML = '<span>实时词汇量</span><strong id="r3d-vocab">-</strong>';
      this.container.querySelector('.r3d-hud-left')?.appendChild(chip);
      this.dom.vocab = $('#r3d-vocab');
    }
    const exitBtn = $('#r3d-exit');
    const freshExit = exitBtn.cloneNode(true);
    exitBtn.replaceWith(freshExit);
    freshExit.addEventListener('click', () => this.requestExit());
    this.dom.dontKnow.addEventListener('click', () => this.dontKnow());
    const speedLabel = this.container.querySelector('.r3d-speed span');
    if (speedLabel) speedLabel.innerHTML = `KM/H · <em id="r3d-gear">1</em> 档 · 极速 ${this.spec.topSpeed}`;
    this.dom.gear = $('#r3d-gear');
    const speakBtn = $('#r3d-speak');
    const freshSpeak = speakBtn.cloneNode(true);
    speakBtn.replaceWith(freshSpeak);
    freshSpeak.addEventListener('click', () => {
      if (this.question) this.ctx.audio.speak(this.question.word.en);
    });
    this.onKey = (e) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0) this.answer(idx);
      else if (e.key === '0') this.dontKnow();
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
      this.dom.loadingSub.textContent = '3D 引擎或赛车模型加载失败，检查网络后重试。';
      this.dom.loadingFill.style.width = '100%';
      const inner = this.dom.loading.querySelector('.r3d-loading-inner');
      if (typeof this.ctx.onRetry === 'function') {
        const fb = document.createElement('button');
        fb.className = 'primary-btn r3d-back-btn';
        fb.textContent = '重新加载';
        fb.addEventListener('click', () => { this.dispose(); this.ctx.onRetry(); });
        inner.appendChild(fb);
      }
      const back = document.createElement('button');
      back.className = 'ghost-btn r3d-back-btn';
      back.textContent = '返回主控台';
      back.addEventListener('click', () => this.exit());
      inner.appendChild(back);
      return false;
    }
    this.resetRun();
    // 加载门：景物模型全部加载完才揭晓场景并出首题（不再超时先开局后补）。
    this.dom.loadingFill.style.width = '92%';
    await this.loadSceneryModels();
    if (this.disposed) return false;
    // 预热：模型虽已全部载入并实例化，但着色器编译、纹理上 GPU、
    // 阴影遍都发生在首次真正绘制时。开局后才首绘，卡顿就落在头几秒
    // （Mac 上也能卡几秒，跑久了不卡正是这个特征）。揭晓前在加载
    // 画面下把全部材质编译+预渲染几帧，卡顿挪进加载阶段。
    this.dom.loadingFill.style.width = '96%';
    this.dom.loadingSub.textContent = '正在预热引擎…';
    await this.warmUpRenderer();
    if (this.disposed) return false;
    this.dom.loading.classList.add('hidden');
    this.showBanner(`🏁 ${this.theme.name}`, 'ramp');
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
    if (typeof this.ctx.audio.startRaceEngine === 'function') {
      this.ctx.audio.startRaceEngine(this.spec.engine);
    }
    this.nextQuestion();
    return true;
  }

  /** 揭晓前预热：把池中路障/斜坡/烟尘摆到镜头前、点亮尾焰与速度线，
   *  关掉视锥剔除强制全场景绘制几帧，着色器编译、纹理上传、阴影
   *  深度遍全部在加载画面下完成；之后恢复原状再开局。 */
  async warmUpRenderer() {
    const warm = [];
    const place = (g, x, z) => {
      g.visible = true; g.position.set(x, 0, z); warm.push(g);
    };
    if (this.obstaclePool?.barrier[0]) place(this.obstaclePool.barrier[0], -3.6, -16);
    if (this.obstaclePool?.cones[0]) place(this.obstaclePool.cones[0], 3.6, -20);
    if (this.rampPool?.[-1]) place(this.rampPool[-1], 0, -26);
    if (this.rampPool?.[1]) place(this.rampPool[1], 0, -40);
    const smoke0 = this.smokePool?.[0];
    if (smoke0) { smoke0.visible = true; smoke0.position.set(0, 1, -10); warm.push(smoke0); }
    const flames = this.carModel?.flamesGroup;
    if (flames) flames.visible = true;
    for (const plume of this.carModel?.flamePlumes || []) plume.unit.visible = true;
    const prevLineOpacity = this.speedLines?.material.opacity ?? 0;
    if (this.speedLines) this.speedLines.material.opacity = 0.6;
    // 对手/慢车/景物开局位置多在视锥/阴影相机外：关剔除 + 全部临时
    // 投阴影，保证每份材质的主遍与阴影深度遍都真绘过。注意不能把
    // 隐藏件全设可见——隐藏组里可能有灯（如 EP9 尾焰光在 flamesGroup
    // 内），灯光数量一变，编译出的就是游戏中用不到的程序变体，
    // 正常帧还要全部重编译（实测开局卡几秒正是这个）。
    const culled = [];
    const noCast = [];
    this.scene.traverse((o) => {
      if (o.isMesh && !o.castShadow) { o.castShadow = true; noCast.push(o); }
      if ((o.isMesh || o.isSprite || o.isPoints || o.isLineSegments) && o.frustumCulled) {
        o.frustumCulled = false; culled.push(o);
      }
    });
    try {
      this.renderer.compile(this.scene, this.camera);
      // 预渲染几帧等异步编译/纹理上传落定（仍在加载画面下）
      for (let i = 0; i < 3; i++) {
        this.renderer.render(this.scene, this.camera);
        await new Promise((r) => requestAnimationFrame(r));
        if (this.disposed) return;
      }
    } catch { /* 预热失败不挡开局，退回旧行为 */ }
    for (const o of culled) o.frustumCulled = true;
    for (const o of noCast) o.castShadow = false;
    for (const g of warm) g.visible = false;
    for (const plume of this.carModel?.flamePlumes || []) plume.unit.visible = false;
    if (this.speedLines) this.speedLines.material.opacity = prevLineOpacity;
  }

  /** 加载 CC0 路侧景物模型（assets/models/scenery/，Tanis 上传）。
   *  赛道景物只用模型包（程序化景物已移除）。按 manifest.json 清单加载：
   *  未上传的模型不请求、不产生控制台错误。模型按目标高度归一化、贴地、
   *  边缘保持 |x|>=9.8（护栏 6.9 / 斜坡外缘 7.0 之外），加入回收循环。 */
  async loadSceneryModels() {
    const list = SCENERY_MODELS[this.theme.props] || [];
    if (!list.length) return;
    // 先读 manifest（仓库内文本文件，files 为已上传的景物模型相对路径）。
    // 不逐个探测模型文件，避免未上传时刷 404 控制台错误；Tanis 上传模型后
    // 把路径填进 manifest 即可激活（或由 Muse 更新 manifest 推送）。
    let uploaded = new Set();
    try {
      for (const dir of ['scenery/', 'scenery2/']) {
        const res = await fetch(SCENERY_BASE + dir + 'manifest.json');
        if (res.ok) for (const f of (await res.json()).files || []) uploaded.add(dir + f);
      }
    } catch { return; }
    if (!uploaded.size) return;
    const loader = new GLTFLoader();
    await attachMeshoptDecoder(loader);
    for (const [rel, targetH, xRange, perSide, rotY = 0, fitWidth = false] of list) {
      const spacing = 380 / perSide; // 按回收跨度均分，全程无空档
      if (this.disposed) return;
      if (!uploaded.has(rel)) continue;
      const url = modelUrlWithCacheVersion(SCENERY_BASE + rel);
      try {
        const gltf = await loader.loadAsync(url);
        if (this.disposed) return;
        const src = gltf.scene;
        src.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(src);
        const size = box.getSize(new THREE.Vector3());
        if (!size.y || !isFinite(size.y)) continue;
        const scale = fitWidth ? targetH / Math.max(size.x, size.z) : targetH / size.y;
        const halfW = Math.max(...[rotY - 0.15, rotY, rotY + 0.15].map(
          (a) => size.x * Math.abs(Math.cos(a)) + size.z * Math.abs(Math.sin(a)),
        )) * scale * 0.5;
        for (const side of [-1, 1]) {
          for (let i = 0; i < perSide; i++) {
            const obj = src.clone(true);
            obj.traverse((o) => {
              if (!o.isMesh) return;
              o.castShadow = false; o.receiveShadow = true; // 路侧景物不投阴影，省一遍绘制
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              for (const m of mats) {
                // kkyqr 包用顶点色，不开会发灰
                if (o.geometry?.attributes?.color && m && 'vertexColors' in m) {
                  m.vertexColors = true; m.needsUpdate = true;
                }
              }
            });
            const wrap = new THREE.Group();
            obj.scale.setScalar(scale);
            obj.position.set(
              -(box.min.x + box.max.x) * 0.5 * scale,
              -box.min.y * scale,
              -(box.min.z + box.max.z) * 0.5 * scale,
            );
            wrap.add(obj);
            const cx = Math.max(
              xRange[0] + Math.random() * Math.max(0, xRange[1] - xRange[0]),
              9.8 + halfW,
            );
            wrap.position.set(
              side * cx, 0,
              12 - i * spacing - (side > 0 ? spacing * 0.5 : 0) - Math.random() * 6,
            );
            wrap.rotation.y = rotY + (side > 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.3;
            wrap.userData.span = 380;
            // 远景排视差更慢，近景与路面同速
            wrap.userData.factor = clamp(1 - Math.max(0, xRange[0] - 10) * 0.0022, 0.9, 1);
            this.scene.add(wrap);
            this.props.push(wrap);
          }
        }
      } catch { /* 单个模型失败不影响整局 */ }
    }
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.dom.canvas, antialias: true, powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderScaleCap()));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene();
    this.theme = ZONE_THEMES_3D[this.ctx.themeZone] || ZONE_THEMES_3D[1];
    this.scene.fog = new THREE.Fog(this.theme.fog, 55, 240);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
    this.camera.position.set(0, 2.2, 6.4);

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
        uniforms: {
          uHorizon: { value: new THREE.Color(this.theme.sky[0]) },
          uMid: { value: new THREE.Color(this.theme.sky[1]) },
          uTop: { value: new THREE.Color(this.theme.sky[2]) },
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `varying vec3 vP;
          uniform vec3 uHorizon; uniform vec3 uMid; uniform vec3 uTop;
          void main(){
            float t = clamp(normalize(vP).y * 1.6 + 0.22, 0.0, 1.0);
            vec3 c = t < 0.35 ? mix(uHorizon, uMid, t / 0.35) : mix(uMid, uTop, (t - 0.35) / 0.65);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    scene.add(sky);

    // 落日光晕 + 星星
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.theme.synthSun ? synthSunTexture() : this.glowTex,
      color: this.theme.synthSun ? 0xffffff : this.theme.sun,
      transparent: true, opacity: 0.95,
      blending: this.theme.synthSun ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false, fog: false,
    }));
    sun.scale.setScalar(this.theme.sunScale);
    sun.position.set(...this.theme.sunPos);
    scene.add(sun);
    if (this.theme.moon) {
      const moon = new THREE.Mesh(
        new THREE.CircleGeometry(17, 40),
        new THREE.MeshBasicMaterial({ color: 0xeaffea, fog: false }),
      );
      moon.position.set(90, 95, -335);
      scene.add(moon);
    }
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
    scene.add(new THREE.HemisphereLight(this.theme.hemi[0], this.theme.hemi[1], this.theme.hemi[2]));
    const key = new THREE.DirectionalLight(this.theme.key[0], this.theme.key[1]);
    key.position.set(-30, 42, -60);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -22; key.shadow.camera.right = 22;
    key.shadow.camera.top = 30; key.shadow.camera.bottom = -30;
    key.shadow.camera.far = 160;
    key.shadow.bias = -0.0004;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(this.theme.rim[0], this.theme.rim[1]);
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
    const groundMat = new THREE.MeshStandardMaterial({ color: this.theme.ground, roughness: 0.95 });
    for (const sx of [-1, 1]) {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 340), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(sx * 96, -0.02, -140);
      ground.receiveShadow = true;
      scene.add(ground);
    }

    // 护栏发光带 + 立柱（分段回收）
    this.railSegments = [];
    const railMatL = new THREE.MeshStandardMaterial({ color: 0x0a0a12, emissive: this.theme.railL, emissiveIntensity: 1.7 });
    const railMatR = new THREE.MeshStandardMaterial({ color: 0x0a0a12, emissive: this.theme.railR, emissiveIntensity: 1.7 });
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

    // 路侧景物：只用 CC0 模型包（loadSceneryModels 异步加载后加入 props
    // 回收循环）。程序化楼群/峭壁/松林/集装箱/桥塔/看台/远山/路灯/龙门架
    // 已按 Tanis 要求移除；天空、雾、灯光、路面、护栏与区域配色保留。
    this.props = [];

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

    // 障碍物池：路障/锥桶/斜坡/烟尘全部开局前实例化好常驻复用，
    // 游戏中途不再新建网格/材质（中途实例化+首绘编译是卡顿来源）。
    this.obstacles = [];
    this.obstaclePool = { barrier: [], cones: [] };
    for (let i = 0; i < 8; i++) {
      const b = buildBarrier(this.glowTex);
      b.visible = false; this.scene.add(b); this.obstaclePool.barrier.push(b);
      const cg = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const cone = buildCone();
        cone.position.set((j - 1) * 0.85, 0, (j % 2) * 0.7);
        cg.add(cone);
      }
      cg.visible = false; this.scene.add(cg); this.obstaclePool.cones.push(cg);
    }
    this.rampPool = {};
    for (const side of [-1, 1]) {
      const r = buildSlantRamp(side, this.glowTex);
      r.visible = false; this.scene.add(r); this.rampPool[side] = r;
    }
    this.smokePool = [];
    for (let i = 0; i < 32; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xcfd4e2, transparent: true,
        opacity: 0.55, depthWrite: false,
      }));
      sprite.visible = false; this.scene.add(sprite); this.smokePool.push(sprite);
    }
    this.rivals = []; // GLB 对手车（常驻竞速，回收循环）
    this.slowTraffic = []; // 程序化慢车（原版轮廓拉伸模型，常驻补密度）
    const slowColors = [1, 2].map((i) => TRAFFIC_COLORS[i]); // 原版交通车配色
    for (let i = 0; i < SLOW_TRAFFIC_COUNT; i++) {
      const { group, wheels } = buildSlowTrafficCar(this.glowTex, i, slowColors[i % slowColors.length]);
      this.scene.add(group);
      this.slowTraffic.push({
        group, wheels, kind: 'traffic', persistent: true, procedural: true,
        lane: 0, x: 0, ownSpeed: 80, baseSpeed: 80, passed: false,
      });
    }
    this.spawnTimer = 2.2;
    this.distance = 0; // 本局已行驶世界单位（坡道按距离出现）
    this.nextRampAt = RAMP_FIRST_AT;
    this.ramp = null;
    this.rampSideNext = 1; // 斜坡左右交替出现
    this.avoidLane = null; // 玩家避让承诺车道（选定后不逐帧重掷，防 flicker）
    this.avoidFor = null; // 触发本次避让的障碍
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
    const materials = { flameOuter, flameInner, flameShock };
    const loader = GLB_LOADERS[this.ctx.car.modelId] || loadPaganiZondaRModel;
    const [model] = await Promise.all([loader(materials), this.loadRivals()]);
    this.dom.loadingFill.style.width = '85%';
    this.carModel = model;

    // 车库改装进 3D 赛道：涂装 + 尾焰（ctx.car.paint/flame 与 PARTS id 一致）
    this.customizer = new Car3DCustomizer();
    this.customizer.paintId = this.ctx.car.paint || 'factory';
    this.customizer.flameId = this.ctx.car.flame || 'blue';
    this.customizer.setModel(
      model,
      this.ctx.car.modelId,
      model.materials || materials,
    );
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
    model.flamesGroup.visible = true; // 组常驻可见（内含尾焰光时显隐会改灯光数量重编译）
    for (const plume of model.flamePlumes || []) plume.unit.visible = false;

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

  /** 对手车：随机抽 2 种 GLB 车型（避开玩家座驾），每种一个实例常驻竞速。
   *  与玩家车并行加载；单种失败只少一种车型，不挡开局。 */
  async loadRivals() {
    const ids = Object.keys(GLB_LOADERS).filter((id) => id !== this.ctx.car.modelId);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const modelCount = RIVAL_COUNT; // GLB 对手车最多 2 辆
    const models = await Promise.all(ids.slice(0, modelCount).map(async (id) => {
      try {
        const mats = {
          flameOuter: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
          flameInner: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
          flameShock: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
        };
        return { id, model: await GLB_LOADERS[id](mats) };
      } catch { return null; }
    }));
    const loaded = models.filter(Boolean);
    if (!loaded.length) { this.rivals = []; return; }
    const fracs = RIVAL_SPEED_FRACS.slice().sort(() => Math.random() - 0.5);
    this.rivals = loaded.map(({ id, model }, i) => {
      if (model.flamesGroup) model.flamesGroup.visible = false;
      // 对手车不投阴影省绘制，用接触阴影 blob 贴地
      model.carRoot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      const yaw = new THREE.Group();
      yaw.rotation.y = Math.PI / 2; // 车头 +X → -Z，与玩家同向
      yaw.add(model.carRoot);
      const rollGroup = new THREE.Group(); // 与玩家 carRoll 同构：爬坡/飞行翻滚
      rollGroup.add(yaw);
      const group = new THREE.Group();
      group.add(rollGroup);
      const blob = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 5.6),
        new THREE.MeshBasicMaterial({
          map: this.glowTex, color: 0x000000, transparent: true,
          opacity: 0.4, depthWrite: false,
        }),
      );
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.02;
      group.add(blob);
      this.scene.add(group);
      const rivalTop = (CAR_SPECS_3D[id] || {}).topSpeed || 320;
      return {
        group, rollGroup, blob, kind: 'traffic', persistent: true, modelId: id, model,
        flight: null, recovery: null, rampPlan: null, climbP: 0, y: 0,
        lane: 0, x: 0, ownSpeed: this.cruiseSpeed * fracs[i],
        baseFrac: fracs[i], phase: Math.random() * Math.PI * 2,
        laneTimer: 4 + Math.random() * 6, passed: false, wasAhead: true,
        // 变道承诺：选定车道后冷却期内不反悔，未横移到位也不再决策，
        // 避免左右横跳 flicker；yielded 保证一次逼近只让道一次。
        laneCooldown: 0, yielded: false,
        // AI 驾驶员：自身极速、车手水平（决定敢踩到极速的几成）、
        // 攻击性（深踩油门的概率）、当前油门目标与状态计时。
        topSpeed: rivalTop,
        skill: 0.76 + Math.random() * 0.1,
        aggression: 0.15 + Math.random() * 0.35,
        targetSpeed: this.cruiseSpeed * fracs[i],
        throttleTimer: 1 + Math.random() * 2,
        mode: 'cruise',
      };
    });
  }

  /** 对手车 AI 油门决策：按与玩家的相对位置选目标速度（km/h）。
   *  z<0 在玩家前方，z>0 在身后。返回 [mode, targetSpeed, 持续秒数]。
   *  核心：前方不等于巡航——没到自身极速就可能继续深踩抛离；
   *  橡皮筋只在差距过大时软介入，保证竞速不断档。 */
  rivalAiDecision(r) {
    const z = r.group.position.z;
    const cap = r.topSpeed * r.skill; // 车手敢用到的极速上限
    const player = this.speed;
    const cruise = this.cruiseSpeed;
    const roll = Math.random();
    const push = () => {
      // 深踩：目标逼近自身极速（88%~99% 的可用上限），
      // 但至少比玩家快一截，抛离感明确；慢车则顶着自身极速跑。
      const deep = cap * (0.7 + Math.random() * 0.16);
      return ['push', Math.min(cap, Math.max(deep, player + 10 + Math.random() * 22)),
        4.5 + Math.random() * 4];
    };
    if (z > 6) {
      // 身后追赶：多数时候踩油门追超，偶尔巡航喘息
      if (roll < 0.35 + r.aggression * 0.3) return push();
      return ['chase', Math.min(cap, Math.max(player + 8 + Math.random() * 18, cruise * 1.04)),
        2.5 + Math.random() * 3];
    }
    if (z < -115) {
      // 前方甩太远：橡皮筋收油等玩家（偶尔仍任性深踩，靠回收兜底）
      if (roll < 0.08) return push();
      return ['lift', Math.min(cap, Math.max(cruise * 0.92, player * 0.86)),
        3 + Math.random() * 3];
    }
    if (z < -55) {
      // 前方中距离：最容易继续加速抛离，偶尔收油让玩家看到希望
      if (roll < 0.22 + r.aggression * 0.3) return push();
      if (roll < 0.82) {
        return ['cruise', Math.min(cap, Math.max(player + 2 + Math.random() * 14, cruise * 1.0)),
          2.5 + Math.random() * 3.5];
      }
      return ['lift', Math.min(cap, Math.max(cruise * 1.0, player * 0.94)), 2 + Math.random() * 2.5];
    }
    // 并排 / 近距离缠斗：贴着玩家速度拉锯，时而抢先时而被反超
    if (roll < 0.2 + r.aggression * 0.3) return push();
    if (roll < 0.8) {
      return ['battle', Math.min(cap, player + (Math.random() * 26 - 14)), 2 + Math.random() * 3];
    }
    return ['lift', Math.min(cap, Math.max(cruise * 1.02, player * 0.92)), 1.8 + Math.random() * 2.2];
  }

  /** 对手车放置：开局前方错开、身后一辆追赶；回收时在视线外重生，
   *  保持前后都有车（2 辆时一前一后），营造一直有其他车在开的感觉。 */
  placeRival(r, i, initial = false) {
    if (initial) {
      const spots = [{ lane: 0, z: -64 }, { lane: 2, z: 52 }];
      const s = spots[i % spots.length];
      r.lane = s.lane;
      r.group.position.set(LANES[r.lane], 0, s.z);
      r.wasAhead = s.z < 0;
      // 身后实例给较快速度，保证能追上来超车
      if (s.z > 0) r.baseFrac = Math.max(r.baseFrac, 1.08);
      r.ownSpeed = Math.min(r.topSpeed * r.skill, this.cruiseSpeed * r.baseFrac);
      r.targetSpeed = r.ownSpeed;
      r.throttleTimer = 0.6 + Math.random() * 1.6; // 开局不久就做第一次油门决策
      r.mode = 'cruise';
    }
    r.x = LANES[r.lane];
    r.passed = false;
    r.flight = null; r.recovery = null; r.rampPlan = null; r.climbP = 0; r.y = 0;
    r.group.position.y = 0;
    if (r.rollGroup) r.rollGroup.rotation.set(0, 0, 0);
  }

  /** 到达时间堵墙检查：候选障碍到达玩家时刻若与另外两道障碍
   *  到达时刻都相差 <0.75 秒，三道同时堵死，避让算法再好也穿模。
   *  生成端（路障/慢车/对手重生）避开这种组合，保证总有逃逸窗。 */
  completesWall(lane, arrivalT, selfOb = null) {
    const world = worldSpeedFor(this.speed, this.spec);
    const others = [0, 1, 2].filter((l) => l !== lane);
    return others.every((l) => this.obstacles.some((o) => {
      if (o === selfOb || (o.group.position.y || 0) > 1.1) return false;
      if (Math.abs(o.group.position.x - LANES[l]) > 2.25) return false;
      const oz = o.group.position.z;
      if (oz > 6 || oz < -300) return false;
      const ownWorld = o.persistent ? worldSpeedFor(o.ownSpeed || 0, this.spec) : 0;
      const closing = world - ownWorld;
      if (closing < 2) return false;
      return Math.abs((-oz) / closing - arrivalT) < 0.75;
    }));
  }

  /** 视线外重生选点：确定性扫描候选 z，选与其它车辆纵向间距最大者。
   *  旧版随机试 24 次且要求间距>=58，而重生区宽度只有约 34，
   *  只要一辆车停在区内附近就全部试失败，车被留在 z=-292 不可见区
   *  反复重试——开久了车一辆辆消失就是这么来的。现在扫描保证必放置：
   *  优先满足 58 间距，实在挤时退到安全下限 26（车长约 4.7，不重叠）。 */
  findRespawnSpot(car, toAhead) {
    const rampLane = this.ramp ? (this.ramp.side < 0 ? 0 : 2) : -1;
    const lanes = [0, 1, 2].filter((l) => l !== rampLane);
    const zMin = toAhead ? -288 : 54;
    const zMax = toAhead ? -246 : 96;
    let best = null;
    for (let z = zMin; z <= zMax; z += 3) {
      let minGap = Infinity;
      for (const o of this.obstacles) {
        if (o === car || !o.persistent) continue;
        minGap = Math.min(minGap, Math.abs(o.group.position.z - z));
      }
      // 同等间距时偏好更靠近可见区边缘，进场更快、空窗更短
      const score = Math.min(minGap, TRAFFIC_MIN_GAP) - Math.abs(z - (toAhead ? -252 : 58)) * 0.04;
      if (!best || score > best.score) best = { z, minGap, score };
      if (minGap >= TRAFFIC_MIN_GAP && Math.abs(z - (toAhead ? -252 : 58)) < 12) break;
    }
    let lanePool = lanes;
    if (toAhead) {
      const world = worldSpeedFor(this.speed, this.spec);
      const approxOwn = car.procedural ? this.cruiseSpeed * 0.67 : this.speed;
      const closing = Math.max(4, world - worldSpeedFor(approxOwn, this.spec));
      const arrivalT = (-best.z) / closing;
      const noWall = lanes.filter((l) => !this.completesWall(l, arrivalT, car));
      if (noWall.length) lanePool = noWall;
    }
    const lane = lanePool[Math.floor(Math.random() * lanePool.length)];
    return { lane, z: best.z + (Math.random() * 4 - 2), minGap: best.minGap };
  }

  /** 视线外回收：前方雾外（z≈-246~-288，雾到 240）或身后（z≈54~96）。 */
  respawnRival(r) {
    const others = this.rivals.filter((o) => o !== r);
    const ahead = others.filter((o) => o.group.position.z < -6).length;
    const behind = others.filter((o) => o.group.position.z > 6).length;
    let toAhead;
    if (ahead < 1) toAhead = true;
    else if (behind < 1) toAhead = false;
    else toAhead = Math.random() < 0.55;
    const spot = this.findRespawnSpot(r, toAhead);
    r.lane = spot.lane;
    r.x = LANES[r.lane];
    r.group.position.set(r.x, 0, spot.z);
    r.group.visible = true; // 不隐藏：组内有尾焰点光源，显隐会改灯光数量触发全材质重编译；雾外/身后靠视锥剔除省绘制
    r.passed = false;
    r.wasAhead = toAhead;
    r.laneTimer = 4 + Math.random() * 6;
    r.laneCooldown = 2.5;
    r.yielded = false; r.avoidFor = null; r.avoidLane = null;
    r.flight = null; r.recovery = null; r.rampPlan = null; r.climbP = 0; r.y = 0;
    if (r.rollGroup) r.rollGroup.rotation.set(0, 0, 0);
    const cap = r.topSpeed * r.skill;
    r.ownSpeed = toAhead
      ? clamp(this.speed + (Math.random() * 45 - 8), this.cruiseSpeed * 0.98, cap)
      : clamp(this.speed + 24 + Math.random() * 30, this.cruiseSpeed * 1.1, cap);
    r.targetSpeed = r.ownSpeed;
    r.throttleTimer = 0.4 + Math.random() * 1.4;
    r.mode = 'cruise';
  }

  /* ---------------- 对局状态 ---------------- */

  /** 程序化慢车速度：明显慢于玩家巡航，但不至于像静止路障。 */
  slowTrafficSpeed() {
    return clamp(this.cruiseSpeed * (0.58 + Math.random() * 0.18), 52, 135);
  }

  placeSlowTraffic(car, i, initial = false) {
    if (initial) {
      const spots = [
        { lane: 2, z: -132 }, { lane: 1, z: -206 },
      ];
      const s = spots[i % spots.length];
      car.lane = s.lane;
      car.group.position.set(LANES[car.lane], 0, s.z);
    }
    car.x = LANES[car.lane];
    car.baseSpeed = this.slowTrafficSpeed();
    car.ownSpeed = car.baseSpeed;
    car.passed = false;
    car.group.visible = true;
  }

  /** 慢车视线外回收到前方雾外：确定性扫描保证必放置（见 findRespawnSpot）。 */
  respawnSlowTraffic(car) {
    const spot = this.findRespawnSpot(car, true);
    // 慢车定道不避让：两辆慢车永不同道，免得快慢不同互相穿过。
    // 重生点在雾外前方（z<-246），场上路障都在其身后（z>=-244），
    // 慢车已越过它们往前开，不会再相遇，所以选道不用管路障。
    const otherLanes = this.slowTraffic.filter((c) => c !== car).map((c) => c.lane);
    let free = [0, 1, 2].filter((l) => !otherLanes.includes(l));
    // 重生点不能落在坡体内/坡道入口后方同道，也不能贴着刚刷出的路障：
    // 慢车不避让，落点选错就会穿模。坡体出口前方（z<rz-36）则安全。
    const rampLane = this.ramp ? (this.ramp.side < 0 ? 0 : 2) : -1;
    const safe = free.filter((l) => {
      if (l === rampLane && spot.z > this.ramp.group.position.z - RAMP_LENGTH - 6) return false;
      return !this.obstacles.some((o) => !o.persistent && o.lane === l
        && Math.abs(o.group.position.z - spot.z) < 9);
    });
    if (safe.length) free = safe;
    car.lane = free[Math.floor(Math.random() * free.length)];
    car.x = LANES[car.lane];
    car.group.position.set(car.x, 0, spot.z);
    car.group.visible = true;
    car.baseSpeed = this.slowTrafficSpeed();
    car.ownSpeed = car.baseSpeed;
    car.passed = false;
  }

  /** 避让选道：只给 GLB 对手车用（慢车不避让，定道行驶）。按目标道在自身 z 附近的空隙评分，
   *  避开坡道侧车道与玩家近身车道，承诺后不逐帧重掷（防 flicker）。 */
  chooseTrafficLane(ob, force = false) {
    const z = ob.group.position.z;
    const rampLane = this.ramp ? (this.ramp.side < 0 ? 0 : 2) : -1;
    let best = ob.lane; let bestScore = -Infinity; let bestGap = 0;
    for (const l of [0, 1, 2]) {
      if (l === ob.lane) continue;
      if (l === rampLane && this.ramp.group.position.z > -190) continue;
      let gap = 90;
      for (const o of this.obstacles) {
        if (o === ob) continue;
        const ox = o.group.position.x;
        if (Math.abs(ox - LANES[l]) < 2.3) {
          gap = Math.min(gap, Math.abs(o.group.position.z - z));
        }
      }
      if (Math.abs(LANES[l] - this.carX) < 2.3) {
        // 玩家实际位置占道；对手在前方时按玩家追上时间算，
        // 变道横穿要约 1 秒，玩家 1.8 秒内追上就不许挤进玩家道。
        if (Math.abs(z) < 26) gap = Math.min(gap, Math.abs(z));
        else if (z < 0) {
          const closing = worldSpeedFor(this.speed, this.spec) - worldSpeedFor(ob.ownSpeed || 0, this.spec);
          if (closing > 2 && (-z) / closing < 1.8) gap = Math.min(gap, ((-z) / closing) * 8);
        }
      }
      // 负载均衡：同道附近车越多越扣分，避免坡道清道时全车队挤进中道互相穿模
      const load = this.obstacles.filter((o) => o !== ob && o.persistent
        && o.lane === l && Math.abs(o.group.position.z - z) < 80).length;
      // 间隙必须压过距离：旧版 force 时跨道罚 20/道、间隙封顶 45，
      // 空着的远道输给堵着的近道，清道车会横穿慢车穿模。
      const score = Math.min(gap, 60) - Math.abs(l - ob.lane) * 4 - load * 8
        + (l === ob.avoidLane ? 8 : 0);
      if (score > bestScore) { bestScore = score; best = l; bestGap = gap; }
    }
    // 目标道近身有车时不变道硬挤（坡道清道 force 除外），改压速跟车
    if (!force && bestGap < 15) return ob.lane;
    return best;
  }

  /** 交通车前方威胁：同道（按实际 x）前方最近的车辆/路障，或坡道结构。
   *  返回 {dist, ownSpeed}，无威胁 null。 */
  trafficThreat(ob, world) {
    const z = ob.group.position.z;
    const x = ob.group.position.x;
    let best = null;
    for (const o of this.obstacles) {
      if (o === ob) continue;
      const dz = z - o.group.position.z; // >0 = 对方在前方
      if (dz <= 2 || dz > 95) continue;
      if (Math.abs(o.group.position.x - x) > 2.3) continue;
      const closing = worldSpeedFor(ob.ownSpeed, this.spec)
        - (o.persistent ? worldSpeedFor(o.ownSpeed || 0, this.spec) : 0);
      const trigger = clamp(20 + Math.max(0, closing) * 1.5, 24, 78);
      if (dz < trigger && (!best || dz < best.dist)) {
        best = { dist: dz, ownSpeed: o.persistent ? (o.ownSpeed || 0) : 0, ob: o };
      }
    }
    // 坡道结构：本车在坡侧车道且坡体正在接近/覆盖本车 z
    if (this.ramp && !ob.rampPlan && ob.lane === (this.ramp.side < 0 ? 0 : 2)) {
      const rz = this.ramp.group.position.z;
      if (z < rz + 14 && z > rz - RAMP_LENGTH - 85) {
        const dist = Math.max(4, rz - z);
        if (!best || dist < best.dist) best = { dist, ownSpeed: 0, ob: null, ramp: true };
      }
    }
    return best;
  }

  /** 飞行落点预测：按剩余飞行时间推算各障碍在落地时刻的位置，
   *  落点 x 若正好有车到达就提前横移落点（空中渐变，不瞬移）。
   *  实测落地穿模多为慢车恰好在落地时追到落点侧道。 */
  predictedLandingX(f, selfOb) {
    const world = worldSpeedFor(this.speed, this.spec);
    const timeLeft = Math.max(0, (1 - f.t) * f.duration) + 0.6; // 含落地恢复横移时间
    const candidates = [f.side * 2.6, f.side * 1.2, 0, -f.side * 1.8, -f.side * 3.4];
    let best = candidates[0]; let bestScore = -Infinity;
    for (const cx of candidates) {
      let penalty = 0;
      for (const o of this.obstacles) {
        if (o === selfOb || (o.group.position.y || 0) > 1.1) continue;
        if (Math.abs(o.group.position.x - cx) > 2.7) continue;
        const ownWorld = o.persistent ? worldSpeedFor(o.ownSpeed || 0, this.spec) : 0;
        const ozLand = o.group.position.z + (world - ownWorld) * timeLeft;
        if (ozLand > -11 && ozLand < 12) penalty += 12 - Math.abs(ozLand);
      }
      if (selfOb) { // 对手车落地还要避开玩家（玩家 z≈0）
        if (Math.abs(this.carX - cx) < 2.7) penalty += 10;
      }
      const score = -penalty * 2 - Math.abs(cx - f.side * 2.6) * 0.35;
      if (score > bestScore) { bestScore = score; best = cx; }
    }
    return best;
  }

  resetRun() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.answered = 0;
    this.correctCount = 0;
    this.topSpeed = this.cruiseSpeed;
    this.speed = this.cruiseSpeed;
    this.targetSpeed = this.cruiseSpeed;
    this.lane = 1;
    this.carX = 0;
    this.carY = 0;
    this.skidTime = 0;
    this.nitroTime = 0;
    this.finishSprint = 0;
    this.flight = null;
    this.distance = 0;
    this.nextRampAt = RAMP_FIRST_AT;
    this.rampSideNext = 1;
    this.avoidLane = null;
    this.avoidFor = null;
    this.landBounce = 0;
    this.recovery = null;
    this.landShake = 0;
    for (const p of this.smoke) {
      p.sprite.visible = false;
      this.smokePool.push(p.sprite);
    }
    this.smoke = [];
    this.inputHeld = false;
    this.finished = false;
    this.question = null;
    this.currentItem = null;
    this.waitingRescue = false;
    this.answeredCurrent = false;
    this.pendingDontKnow = false;
    for (const ob of this.obstacles) {
      if (!ob.persistent) {
        ob.group.visible = false;
        this.obstaclePool[ob.kind]?.push(ob.group);
      }
    }
    this.obstacles = [...this.rivals, ...this.slowTraffic];
    this.rivals.forEach((r, i) => this.placeRival(r, i, true));
    this.slowTraffic.forEach((c, i) => this.placeSlowTraffic(c, i, true));
    if (this.ramp) {
      this.ramp.group.visible = false;
      this.rampPool[this.ramp.side] = this.ramp.group;
      this.ramp = null;
    }
    this.spawnTimer = 2.4;
    this.dom.result.classList.add('hidden');
    this.dom.quiz.classList.remove('hidden');
    this.updateHud();
  }

  nextQuestion() {
    if (this.finished) return;
    const item = this.ctx.session.takeItem ? this.ctx.session.takeItem() : this.ctx.session.nextItem();
    if (!item) { this.finishRun(); return; }
    this.currentItem = item;
    this.questionShownAt = performance.now();
    this.pendingReactionMs = null;
    this.ctx.session.noteQuestionShown?.();
    this.waitingRescue = false;
    this.answeredCurrent = false;
    this.question = item._question || this.ctx.makeQuestion(item.word, {
      senseIndex: typeof item.senseIndex === 'number' ? item.senseIndex : undefined,
      targetZh: item.targetZh,
    });
    this.dom.quiz.classList.remove('is-loading');
    const word = item.word;
    this.dom.word.textContent = word.en;
    this.dom.ipa.textContent = this.question.targetSense.ipa || word.ipa || '';
    this.dom.pos.textContent = this.question.targetSense.pos || '';
    this.dom.dontKnow.classList.toggle('hidden', this.ctx.session.mode !== 'endless');
    this.dom.dontKnow.classList.remove('is-spent');
    this.dom.dontKnow.disabled = false;
    this.dom.options.innerHTML = '';
    this.question.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'r3d-option';
      btn.innerHTML = `<span class="r3d-opt-key">${i + 1}</span><span class="r3d-opt-emoji">${opt.emoji || ''}</span><span>${opt.zh}</span>`;
      btn.addEventListener('click', () => this.answer(i));
      this.dom.options.appendChild(btn);
    });
    if (item.review) this.showBanner('🔁 错题复现 · 瞄准释义一次点对！', 'ramp');
    // 首题已在点击手势内预发音（解锁 iOS TTS），显示时不再重读
    if (!item._preSpoken) this.ctx.audio.speak(word.en);
    this.updateHud();
  }

  answer(idx) {
    if (this.finished || !this.question || this.inputHeld) return;
    const opt = this.question.options[idx];
    if (!opt) return;
    const buttons = Array.from(this.dom.options.children);

    // 答错/不认识后：必须点亮起的正确卡片救车（与 2D 同规则）
    if (this.waitingRescue) {
      if (opt.correct) this.rescue(buttons[idx]);
      else {
        buttons[idx].classList.remove('wrong');
        void buttons[idx].offsetWidth;
        buttons[idx].classList.add('wrong');
        this.ctx.audio.wrong();
      }
      return;
    }
    if (this.answeredCurrent) return;
    this.answeredCurrent = true;
    if (this.pendingReactionMs == null && this.questionShownAt) {
      this.pendingReactionMs = Math.max(0, performance.now() - this.questionShownAt);
    }
    this.dom.dontKnow.classList.add('is-spent');
    this.dom.dontKnow.disabled = true;

    if (opt.correct) {
      buttons.forEach((b) => { b.disabled = true; });
      buttons[idx].classList.add('correct');
      this.correctCount += 1;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const gained = 80 + this.combo * 12 + Math.round(this.speed / 4);
      this.score += gained;
      this.targetSpeed = this.comboSpeeds[Math.min(this.combo, this.comboSpeeds.length - 1)];
      this.nitroTime = 1.15;
      this.ctx.audio.correct(Math.min(this.combo, 7));
      if (typeof this.ctx.audio.nitro === 'function') this.ctx.audio.nitro();
      this.showBanner(this.combo >= 3 ? `🔥 连对 ×${this.combo} · +${gained}` : `✅ +${gained}`, 'good');
      this.updateHud();
      setTimeout(() => {
        if (this.disposed) return;
        this.advance(true, false);
      }, 620);
    } else {
      this.enterRescue(buttons, idx, false);
    }
  }

  /** 无尽模式「不认识」：与 2D 一样记错题、亮出答案、点卡救车。 */
  dontKnow() {
    if (this.finished || !this.question || this.inputHeld
      || this.answeredCurrent || this.waitingRescue
      || this.ctx.session.mode !== 'endless') return;
    this.answeredCurrent = true;
    if (this.pendingReactionMs == null && this.questionShownAt) {
      this.pendingReactionMs = Math.max(0, performance.now() - this.questionShownAt);
    }
    this.dom.dontKnow.classList.add('is-spent');
    this.dom.dontKnow.disabled = true;
    this.enterRescue(Array.from(this.dom.options.children), -1, true);
  }

  enterRescue(buttons, wrongIdx, dontKnow) {
    this.waitingRescue = true;
    this.pendingDontKnow = dontKnow;
    const rightIdx = this.question.answerIndex;
    buttons.forEach((b, i) => {
      if (i === rightIdx) b.classList.add('correct', 'rescue-target');
      else b.classList.add('dimmed');
    });
    if (wrongIdx >= 0) buttons[wrongIdx].classList.add('wrong');
    this.combo = 0;
    this.targetSpeed = Math.max(this.cruiseSpeed, this.speed * 0.5);
    this.skidTime = 0.85;
    this.ctx.audio.wrong();
    const sense = this.question.targetSense;
    this.showBanner(
      dontKnow
        ? `📖 ${sense.emoji || ''} ${sense.zh} — 点击亮起卡片学习并继续`
        : `💥 打滑！正确意思：${sense.zh} — 点亮卡救车！`,
      'bad',
    );
    this.updateHud();
  }

  rescue(btn) {
    this.waitingRescue = false;
    btn.classList.remove('rescue-target');
    if (typeof this.ctx.audio.rescue === 'function') this.ctx.audio.rescue();
    this.showBanner('✅ 救车成功！继续飞驰 →', 'good');
    Array.from(this.dom.options.children).forEach((b) => { b.disabled = true; });
    setTimeout(() => {
      if (this.disposed) return;
      this.advance(false, this.pendingDontKnow);
    }, 520);
  }

  /** 记录本题并进入下一题（或结算）。 */
  advance(firstTryCorrect, dontKnow) {
    this.answered += 1;
    const { messages } = this.ctx.session.record(this.currentItem, {
      firstTryCorrect,
      dontKnow,
      senseIndex: this.question.senseIndex,
      targetZh: this.question.targetSense.zh,
      combo: this.combo,
      reactionMs: this.pendingReactionMs,
    });
    for (const msg of messages) this.showBanner(msg, 'good');
    this.updateHud();
    this.nextQuestion();
  }

  showBanner(text, kind) {
    const b = this.dom.banner;
    b.textContent = text;
    b.className = `r3d-banner show ${kind || ''}`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { b.className = 'r3d-banner hidden'; }, 1500);
  }

  finishRun() {
    if (this.finished) return;
    this.finished = true;
    this.finishedAt = performance.now();
    this.inputHeld = true;
    // 终点冲刺：结算卡出现前氮气全开冲线 1.6 秒（尾焰/速度线/FOV 拉伸）
    this.finishSprint = 1.6;
    this.nitroTime = 1.6;
    this.targetSpeed = this.spec.topSpeed;
    this.dom.quiz.classList.add('hidden');
    this.dom.dontKnow.classList.add('hidden');
    this.showBanner('🏁 冲线冲刺！', 'ramp');
    if (typeof this.ctx.audio.nitro === 'function') this.ctx.audio.nitro();
    setTimeout(() => { if (!this.disposed) this.showFinishResult(); }, 1600);
  }

  showFinishResult() {
    if (typeof this.ctx.audio.stopRaceEngine === 'function') this.ctx.audio.stopRaceEngine();
    const res = this.ctx.session.finish({
      finishedAt: this.finishedAt || performance.now(),
      score: this.score,
      answered: this.answered,
      correctCount: this.correctCount,
      maxCombo: this.maxCombo,
    }) || {};
    this.dom.quiz.classList.add('hidden');
    this.dom.dontKnow.classList.add('hidden');
    const acc = res.accuracy ?? (this.answered
      ? Math.round((this.correctCount / this.answered) * 100) : 0);
    const stars = acc >= 90 ? '⭐⭐⭐' : acc >= 75 ? '⭐⭐' : acc >= 50 ? '⭐' : '🏁';
    this.dom.result.innerHTML = `
      <div class="r3d-result-card">
        <div class="r3d-result-stars">${res.trophy || stars}</div>
        <h2>${res.title || '完赛！'}</h2>
        ${res.sub ? `<p class="r3d-result-sub">${res.sub}</p>` : ''}
        <div class="r3d-result-grid">
          <div><span>特技分</span><strong>${this.score}</strong></div>
          <div><span>首答正确率</span><strong>${acc}%</strong></div>
          <div><span>最高连对</span><strong>×${this.maxCombo}</strong></div>
          <div><span>最高时速</span><strong>${Math.round(this.topSpeed)} km/h</strong></div>
          ${res.avgReactionMs != null ? `<div><span>平均反应</span><strong>${(res.avgReactionMs / 1000).toFixed(1)}s</strong></div>` : ''}
          ${res.elapsedMs != null ? `<div><span>完成用时</span><strong>${Math.floor(res.elapsedMs / 60000)}:${String(Math.floor(res.elapsedMs / 1000) % 60).padStart(2, '0')}</strong></div>` : ''}
          ${res.hp ? `<div><span>多巴胺马力</span><strong>${res.hp}</strong></div>` : ''}
          ${res.vocab ? `<div><span>预估词汇量</span><strong>${res.vocab.toLocaleString('en-US')} 词</strong></div>` : ''}
        </div>
        <p class="r3d-result-ep">⚡ +${res.ep ?? 0} EP 氮气能量点</p>
        <div class="r3d-result-actions">
          ${res.canNext ? `<button type="button" class="primary-btn" id="r3d-next">下一关 · 第 ${res.nextStage} 关 →</button>` : ''}
          <button type="button" class="${res.canNext ? 'ghost-btn' : 'primary-btn'}" id="r3d-again">再来一局</button>
          <button type="button" class="ghost-btn" id="r3d-home">返回主控台</button>
        </div>
      </div>`;
    this.dom.result.classList.remove('hidden');
    const nextBtn = this.dom.result.querySelector('#r3d-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.dispose();
        if (typeof this.ctx.onNextStage === 'function') this.ctx.onNextStage(res.nextStage);
      });
    }
    this.dom.result.querySelector('#r3d-again').addEventListener('click', () => {
      this.dispose();
      if (typeof this.ctx.onRetry === 'function') this.ctx.onRetry();
    });
    this.dom.result.querySelector('#r3d-home').addEventListener('click', () => this.exit());
  }

  /** 退出按钮：无尽=进站结算（与 2D 一致），关卡/试玩=直接离开不结算。 */
  requestExit() {
    if (!this.finished && this.ctx.session.mode === 'endless' && this.answered > 0) {
      this.finishRun();
      return;
    }
    this.exit();
  }

  updateHud() {
    this.dom.score.textContent = this.score;
    this.dom.combo.textContent = `×${this.combo}`;
    this.dom.progress.textContent = this.ctx.session.progressText();
    if (this.dom.vocab && typeof this.ctx.session.vocabText === 'function') {
      this.dom.vocab.textContent = this.ctx.session.vocabText();
    }
  }

  /* ---------------- 障碍与斜坡 ---------------- */

  spawnObstacle() {
    const kind = Math.random() < 0.55 ? 'barrier' : 'cones';
    const group = this.obstaclePool[kind].pop()
      || (kind === 'barrier' ? buildBarrier(this.glowTex) : (() => {
        const cg = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const cone = buildCone();
          cone.position.set((i - 1) * 0.85, 0, (i % 2) * 0.7);
          cg.add(cone);
        }
        return cg;
      })());
    // 慢车不避让、定道行驶，所以路障生成时避开慢车道：
    // 路障刷在慢车前方同道，慢车迟早开进路障里穿过去（旧版就是生成时避开）。
    // 慢车已越过生成点足够远（z<=-254）时路障在其身后，永远追不上，可以同道。
    // 也不刷在玩家正在走/承诺的车道；没有可用车道就跳过这次生成。
    let lane = -1;
    let bestGap = -1;
    const barrierArrival = 244 / Math.max(1, worldSpeedFor(this.speed, this.spec));
    for (const l of [0, 1, 2]) {
      if (l === this.lane || l === this.avoidLane) continue;
      if (this.completesWall(l, barrierArrival)) continue; // 不刷出三道堵墙
      if (this.slowTraffic.some((c) => c.lane === l && c.group.position.z > -254)) continue;
      let gap = Infinity;
      for (const o of this.obstacles) {
        if (o.lane === l) gap = Math.min(gap, Math.abs(o.group.position.z + 244));
      }
      if (gap > bestGap) { bestGap = gap; lane = l; }
    }
    if (lane < 0) { this.obstaclePool[kind].push(group); return; }
    group.position.set(LANES[lane], 0, -244); // 雾外生成，随接近自然浮现，不瞬现
    group.visible = true;
    if (!group.parent) this.scene.add(group);
    this.obstacles.push({ group, kind, lane, ownSpeed: 0, passed: false, nearMissed: false });
  }

  spawnRamp() {
    // 场上路障一律不删不淡出：它们在坡道前方，会先于坡道被玩家越过，
    // 自然跑到身后出屏才移除。旧版生成坡道时删/淡出路障，
    // 玩家眼看着屏幕内的障碍物消失，就是这么来的。
    // 慢车不避让：坡道选边时避开慢车所在的外侧道（慢车已越过坡体出口
    // z<=-278 时才安全同道，坡体长 30）；两侧都被慢车占就推迟生成，
    // 等慢车被超过/重生换道后再出坡，绝不让慢车穿过坡体。
    const slowBlocks = (l) => this.slowTraffic.some(
      (c) => c.lane === l && c.group.position.z > -278);
    // 坡侧车道里已有路障：玩家/跳坡车压向坡道时避让让位于上坡，
    // 路障离坡口越近越没法躲完再回来。近坡口（z<-120）两侧都有就推迟，
    // 只有一侧有就换边；路障靠玩家一侧（z>=-120）可先躲再回坡道。
    const barrierNearEntrance = (l) => this.obstacles.some(
      (o) => !o.persistent && o.lane === l && o.group.position.z < -120);
    const barrierAny = (l) => this.obstacles.some(
      (o) => !o.persistent && o.lane === l && o.group.position.z > -245);
    let side = this.rampSideNext;
    const laneOf = (s) => (s < 0 ? 0 : 2);
    if (slowBlocks(laneOf(side)) || barrierNearEntrance(laneOf(side))) {
      if (slowBlocks(laneOf(-side)) || barrierNearEntrance(laneOf(-side))) return; // 推迟
      side = -side;
    } else if (barrierAny(laneOf(side)) && !slowBlocks(laneOf(-side)) && !barrierAny(laneOf(-side))) {
      side = -side; // 优先选坡侧干净的一边
    }
    this.rampSideNext = -side;
    const rampLane = side < 0 ? 0 : 2;
    // 指定一辆前方对手车上坡飞跃（与玩家同一套爬坡/飞行/落地代码）：
    // 选玩家前方、离坡道入口还有足够距离变道上坡、且离玩家有间隔的那辆。
    const jumper = this.rivals
      .filter((r) => !r.flight && !r.recovery
        && r.group.position.z < -45 && r.group.position.z > -150)
      .sort((a, b) => a.group.position.z - b.group.position.z)[0] || null; // 选离玩家最远的，给它加速上坡的时间
    for (const c of this.rivals) { // 只清对手车；慢车定道，坡道已选边避开它
      if (c === jumper) continue; // 跳坡车不清道，它要压向坡侧
      // 只清玩家近身的（玩家马上要压向坡侧）；远处车等坡体接近时再逐辆清，
      // 避免全车队同时挤进中道互相穿模
      if (c.lane === rampLane && Math.abs(c.group.position.z) < 52) {
        c.avoidLane = null;
        c.lane = this.chooseTrafficLane(c, true);
        if (c.lane === rampLane) c.lane = 1;
        c.laneCooldown = Math.max(c.laneCooldown || 0, 4);
      }
    }
    const group = this.rampPool[side] || buildSlantRamp(side, this.glowTex);
    this.rampPool[side] = null;
    group.position.set(0, 0, -242); // 雾外生成，不瞬现
    group.visible = true;
    if (!group.parent) this.scene.add(group);
    this.ramp = { group, rolls: this.combo >= 6 ? 2 : 1, side, triggered: false, climbP: 0, jumper };
    if (jumper) {
      jumper.rampPlan = { side, rolls: this.ramp.rolls };
      jumper.avoidFor = null; jumper.avoidLane = null;
      // 不立即改 lane：离坡口还远时保持原车道正常行驶，
      // 接近坡口（dist<125）才压向坡侧，避免一生成就横穿车流穿模。
      jumper.laneCooldown = Math.max(jumper.laneCooldown || 0, 4);
    }
    this.nextRampAt = this.distance
      + RAMP_INTERVAL[0] + Math.random() * (RAMP_INTERVAL[1] - RAMP_INTERVAL[0]);
    this.showBanner(`🛫 前方${side < 0 ? '左侧' : '右侧'}斜坡！变道上坡翻滚！`, 'ramp');
  }

  startFlight(rolls, side) {
    const world = worldSpeedFor(this.speed, this.spec);
    this.flight = makeFlight(rolls, side, world, this.carX);
    // 空中不锁答题：点击必须有反应。答对/答错的速度变化只影响世界滚动，
    // 飞行轨迹按时间推进，落地物理不受影响；新斜坡只记 pending 落地后生成。
    this.nitroTime = Math.max(this.nitroTime, 0.8);
    this.showBanner(rolls >= 2 ? '🌪️ 空中 720° 双翻滚！！' : '🌀 空中 360° 翻滚！', 'ramp');
    if (typeof this.ctx.audio.raceLaunch === 'function') this.ctx.audio.raceLaunch();
    if (typeof this.ctx.audio.nitro === 'function') this.ctx.audio.nitro();
  }

  /** 落地轮胎烟尘：四轮位置喷出灰白烟团，向后扩散衰减。 */
  spawnLandingSmoke(side) {
    if (!this.glowTex) return;
    for (let i = 0; i < 16; i++) {
      const sprite = this.smokePool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xcfd4e2, transparent: true,
        opacity: 0.55, depthWrite: false,
      }));
      sprite.material.opacity = 0.55;
      sprite.visible = true;
      if (!sprite.parent) this.scene.add(sprite);
      const wheelX = this.carX + (i % 2 === 0 ? -0.85 : 0.85);
      const wheelZ = (this.carZ || 0) + (i % 4 < 2 ? -1.55 : 1.55);
      sprite.position.set(wheelX + (Math.random() - 0.5) * 0.5, 0.28, wheelZ);
      sprite.scale.setScalar(1.0 + Math.random() * 0.9);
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
    const accelScale = this.spec.topSpeed / 322;
    const accel = (this.targetSpeed > this.speed ? 46 : 120) * accelScale;
    this.speed += clamp(this.targetSpeed - this.speed, -accel * dt, accel * dt);
    this.topSpeed = Math.max(this.topSpeed, this.speed);
    if (this.finishSprint > 0) this.finishSprint -= dt;
    const sprinting = this.finishSprint > 0;
    const world = worldSpeedFor(this.speed, this.spec) * (sprinting ? 1.45 : 1);
    const speedT = sprinting ? 1 : clamp((this.speed - this.cruiseSpeed) / (this.spec.topSpeed - this.cruiseSpeed), 0, 1);
    this.speedT = speedT;

    // 路面滚动
    this.distance += world * dt;
    this.roadTex.offset.y += (world * dt) / (340 / 26);

    // 环境回收
    const recycle = (obj, span, backZ) => {
      obj.position.z += world * dt;
      if (obj.position.z > backZ) obj.position.z -= span;
    };
    for (const seg of this.railSegments) recycle(seg, this.railSegLen * this.railSegCount, 24);
    for (const prop of this.props) {
      prop.position.z += world * (prop.userData.factor || 1) * dt;
      if (prop.position.z > 40) prop.position.z -= (prop.userData.span || 380);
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

    // 障碍生成（斜坡在场时暂停生成，避免堵路；对手车常驻所以路障略疏）
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && !this.ramp && !this.flight && !this.finished) {
      this.spawnObstacle();
      const gap = lerp(5.6, 4.1, speedT) * (0.8 + Math.random() * 0.55); // 慢车补密度后路障略疏
      this.spawnTimer = gap;
    }
    // 斜坡按距离出现，不看连对：到点且不在坡/空中就生成下一座
    if (!this.finished && !this.ramp && !this.flight && !this.recovery && this.distance >= this.nextRampAt) {
      this.spawnRamp();
    }

    // 障碍移动与避让判定
    let desiredLane = this.lane;
    let nearestThreat = null; // 本车道前方最近的障碍（避让决策在循环后统一做一次）
    for (const ob of this.obstacles) {
      if (ob.persistent && !ob.procedural) {
        // 对手车 AI：油门状态机决定目标速度，加减速按真实车辆感积分——
        // 低速加速猛、逼近自身极速时加速度被风阻吃掉逐渐衰减；
        // 收油滑行减速缓，目标远低于当前速度时才重刹。
        ob.throttleTimer -= dt;
        if (ob.throttleTimer <= 0) {
          const [mode, target, hold] = this.rivalAiDecision(ob);
          ob.mode = mode;
          ob.targetSpeed = target;
          ob.throttleTimer = hold;
        }
        // 目标速度带 ±1.5% 呼吸起伏，避免 AI 速度像定速巡航一样死板
        let desired = ob.targetSpeed * (1 + Math.sin(tNow * 0.35 + ob.phase) * 0.015);
        // 同车道跟车：前方近距离有对手车时压速不重叠，并尝试变道超越
        const aheadSame = this.obstacles.find((o) => o !== ob && o.persistent && o.lane === ob.lane
          && o.group.position.z < ob.group.position.z
          && ob.group.position.z - o.group.position.z < 13);
        if (aheadSame) {
          desired = Math.min(desired, aheadSame.ownSpeed);
          if (ob.laneTimer > 1.2) ob.laneTimer = 1.2;
        }
        // 玩家在正前方近距离：压速不追尾并让道（旧版只在同 lane 判定，
        // 玩家变道途中 rival 会直接穿过去）
        if (ob.group.position.z > 0 && ob.group.position.z < 34
          && Math.abs(ob.x - this.carX) < 2.4 && ob.ownSpeed > this.speed) {
          desired = Math.min(desired, this.speed);
        }
        const cap = ob.topSpeed * ob.skill;
        // 跳坡/飞行/落地中的对手车不许慢下来：玩家紧跟上坡，
        // 它一压速玩家就从它身上穿过去（实测 ownSpeed 曾被压到 40）。
        if (ob.rampPlan || ob.flight || ob.recovery) {
          // 保底不封顶 skill：慢车当跳坡车时上限低于玩家极速，
          // 封顶的话玩家上坡直接从它身上穿过去。
          desired = Math.max(desired, this.speed * 1.0);
        }
        desired = clamp(desired, 60, (ob.rampPlan || ob.flight || ob.recovery)
          ? Math.max(cap, this.speed * 1.02) : cap);
        if (desired > ob.ownSpeed) {
          const headroom = clamp(1 - ob.ownSpeed / Math.max(1, ob.topSpeed), 0, 1);
          const accel = (18 + 58 * headroom) * (0.85 + ob.aggression * 0.3);
          ob.ownSpeed = Math.min(desired, ob.ownSpeed + accel * dt);
        } else {
          const gap = ob.ownSpeed - desired;
          const decel = gap > 70 ? 95 : gap > 30 ? 58 : 34; // 重刹 / 收油 / 滑行
          ob.ownSpeed = Math.max(desired, ob.ownSpeed - decel * dt);
        }
        const rivalWorld = worldSpeedFor(ob.ownSpeed, this.spec);
        ob.group.position.z += (world - rivalWorld) * dt;
        for (const w of ob.model.wheelSpinGroups) w.rotation.z -= rivalWorld * dt * 2.4;
        // 变道决策带迟滞与承诺，防左右横跳 flicker：
        // 1) 横移未到位（settled=false）或冷却期内绝不重新决策；
        // 2) 让道只在一次逼近中触发一次，方向按间隙确定性选择，不逐帧重掷；
        // 3) 选定后进入数秒冷却，期间方向锁定。
        ob.laneTimer -= dt;
        ob.laneCooldown = Math.max(0, (ob.laneCooldown || 0) - dt);
        const zNow = ob.group.position.z;
        const settled = Math.abs(ob.x - LANES[ob.lane]) < 0.35;
        if (zNow < 0 || zNow > 48) ob.yielded = false; // 离开逼近区，下次才可再让
        const laneClear = (l, span) => {
          if (Math.abs(LANES[l] - this.carX) < 2.3) {
            if (Math.abs(zNow) <= span) return false; // 贴着玩家：不挤
            if (zNow < 0) { // 前方变进玩家道：玩家追上时间不够横穿就不变
              const closing = world - worldSpeedFor(ob.ownSpeed || 0, this.spec);
              if (closing > 2 && (-zNow) / closing < 1.8) return false;
            }
          }
          return !this.obstacles.some((o) => o !== ob && o.persistent && o.lane === l
            && Math.abs(o.group.position.z - zNow) < span);
        };
        const threat = this.trafficThreat(ob, world);
        if (threat && !ob.rampPlan) { // 跳坡车不避让改道：坡侧已选边避开慢车/路障
          // 前方有慢车/路障/坡道：承诺变道避让；变不过去就压速跟车，绝不穿过
          if (ob.avoidFor !== threat.ob || ob.avoidLane == null) {
            ob.avoidLane = this.chooseTrafficLane(ob);
            ob.avoidFor = threat.ob;
          }
          if (ob.avoidLane !== ob.lane) {
            ob.lane = ob.avoidLane;
            ob.laneCooldown = Math.max(ob.laneCooldown, 2.5);
          } else if (threat.dist < 26) {
            ob.ownSpeed = Math.min(ob.ownSpeed, Math.max(threat.ownSpeed, 40));
          }
          ob.laneTimer = Math.max(ob.laneTimer, 3);
        } else if (ob.avoidFor && (ob.avoidFor.group.position.z > ob.group.position.z + 4
          || !this.obstacles.includes(ob.avoidFor))) {
          ob.avoidFor = null; ob.avoidLane = null;
        }
        if (!threat && !ob.rampPlan && !ob.flight && !ob.recovery && !ob.yielded && zNow > 5 && zNow < 42 && ob.lane === this.lane) {
          // 从后方同车道逼近玩家：让开一次。玩家在中道时左右都可选——
          // 优先顺着当前横移方向（不逆转），其次选间隙更大的那侧，
          // 再其次固定偏好（按车型 id 哈希），全程不掷随机数。
          let target;
          if (this.lane !== 1) {
            target = 1;
          } else {
            const drift = ob.x - LANES[ob.lane];
            const clearL = laneClear(0, 18);
            const clearR = laneClear(2, 18);
            if (drift < -0.3 && clearL) target = 0;
            else if (drift > 0.3 && clearR) target = 2;
            else if (clearL !== clearR) target = clearL ? 0 : 2;
            else target = (ob.modelId.charCodeAt(0) % 2 === 0) ? 0 : 2;
          }
          if (target !== ob.lane && laneClear(target, 10)) {
            ob.lane = target;
            ob.laneCooldown = 3.5 + Math.random() * 2;
          }
          ob.yielded = true; // 无论让没让成，本次逼近不再反复改主意
          ob.laneTimer = Math.max(ob.laneTimer, 4);
        } else if (!ob.rampPlan && !ob.flight && !ob.recovery && ob.laneTimer <= 0 && ob.laneCooldown <= 0 && settled && !this.ramp) {
          // 偶尔变道：只在完全稳住且冷却结束时决策一次
          const dir = ob.lane === 0 ? 1 : ob.lane === 2 ? -1
            : (Math.random() < 0.5 ? -1 : 1);
          const target = ob.lane + dir;
          if (laneClear(target, 15)) {
            ob.lane = target;
            ob.laneCooldown = 4 + Math.random() * 3; // 承诺期：不马上变回去
            ob.laneTimer = 6 + Math.random() * 7;
          } else {
            ob.laneTimer = 1.2; // 目标道有车：稍后再看，不换方向硬挤
          }
        }
        // 爬坡/飞行/落地：与玩家车同一套代码（makeFlight/flightPoseAt/landingBounce）
        let poseRoll = 0; let posePitch = 0;
        let poseYaw = clamp((LANES[ob.lane] - ob.x) * -0.06, -0.18, 0.18);
        if (ob.flight) {
          const f = ob.flight;
          f.t += dt / f.duration;
          if (f.t >= 1) {
            ob.flight = null;
            ob.x = f.endX; ob.y = 0;
            ob.lane = f.side < 0 ? 0 : 2;
            // 落地恢复选间隙最大的车道（多半回中道），给紧跟上坡的玩家
            // 让出坡侧落点，避免玩家落地时与它重叠。
            const recLane = this.chooseTrafficLane(ob);
            ob.lane = recLane;
            ob.recovery = { t: 0, duration: 1.45, side: f.side, startX: f.endX, targetX: LANES[recLane] };
            ob.ownSpeed *= 0.985;
          } else {
            if (f.t > 0.2) f.endX = lerp(f.endX, this.predictedLandingX(f, ob), 1 - Math.exp(-dt * 2.2));
            const pose = flightPoseAt(f, f.t);
            ob.x = pose.x; ob.y = pose.y;
            poseRoll = pose.rollZ; posePitch = pose.pitchX; poseYaw = pose.yawY;
          }
        } else if (ob.recovery) {
          const r = ob.recovery;
          r.t += dt;
          const k = smootherstep((r.t - 0.18) / (r.duration - 0.18));
          ob.x = lerp(r.startX, r.targetX, k);
          const bounce = landingBounce(r.t);
          ob.y = bounce;
          poseRoll = r.side * 0.05 * Math.exp(-3.1 * r.t) * Math.sin(Math.PI * 2 * 1.55 * r.t);
          posePitch = 0.05 * Math.exp(-3.0 * r.t) * Math.cos(Math.PI * 2 * 1.35 * r.t) - bounce * 0.42;
          if (r.t >= r.duration) { ob.recovery = null; ob.y = 0; }
        } else if (ob.rampPlan && this.ramp) {
          // 压向坡面中心线（与玩家 approach 同款缓动），入口到达车身开始爬坡
          const side = ob.rampPlan.side;
          const distToEntrance = ob.group.position.z - this.ramp.group.position.z;
          // 离坡口 >125 时保持原车道，不提前横穿车流
          if (distToEntrance < 125) ob.lane = side < 0 ? 0 : 2;
          const approach = clamp((110 - distToEntrance) / 110, 0, 1);
          const eased = approach * approach * (3 - 2 * approach);
          const targetX = distToEntrance < 125
            ? lerp(LANES[side < 0 ? 0 : 2], side * RAMP_CAR_X, eased)
            : LANES[ob.lane];
          ob.x = lerp(ob.x, targetX, 1 - Math.exp(-dt * (distToEntrance < 125 ? 3.9 : 1.6)));
          ob.climbP = clamp((this.ramp.group.position.z - ob.group.position.z) / RAMP_LENGTH, 0, 1);
          if (ob.climbP > 0) {
            const u = clamp((Math.abs(ob.x) - RAMP_INNER_X) / RAMP_WIDTH, 0.05, 1);
            ob.y = rampHeight(ob.climbP, u);
            poseRoll = side * Math.atan(rampBankSlope(ob.climbP, u));
            posePitch = -Math.atan(rampPitchSlope(ob.climbP, u));
            poseYaw = 0;
          } else ob.y = 0;
          if (ob.climbP >= 1) {
            ob.flight = makeFlight(ob.rampPlan.rolls, side, rivalWorld, ob.x);
            ob.rampPlan = null;
            ob.x = ob.flight.startX; ob.y = ob.flight.launchY;
            poseRoll = side * ob.flight.bank;
            posePitch = ob.flight.launchPitch; poseYaw = 0;
          }
        } else {
          if (ob.rampPlan && !this.ramp) ob.rampPlan = null; // 坡道已移除，取消计划
          ob.y = 0;
          ob.x = lerp(ob.x, LANES[ob.lane], 1 - Math.exp(-dt * (ob.avoidFor ? 3.3 : 1.6)));
          poseYaw = clamp((LANES[ob.lane] - ob.x) * -0.06, -0.18, 0.18);
        }
        ob.group.position.x = ob.x;
        ob.group.position.y = ob.y;
        if (ob.rollGroup) ob.rollGroup.rotation.set(posePitch, poseYaw, poseRoll);
        if (ob.blob) {
          const bs = 1 - clamp(ob.y / 6, 0, 0.55);
          ob.blob.scale.setScalar(bs);
          ob.blob.material.opacity = 0.4 * bs;
          ob.blob.position.y = 0.02 - ob.y; // blob 留在地面（group 已抬高）
        }
        if (ob.wasAhead && zNow > 3) ob.wasAhead = false;
        if (!ob.wasAhead && zNow < -3) ob.wasAhead = true;
        // 回收：被甩到身后视线外或跑进前方雾外 → 视线外重生，前后始终有车。
        // 爬坡/飞行/落地中不回收（避免空中瞬移），远到离谱才强制回收。
        const airborne = ob.flight || ob.recovery || (ob.rampPlan && ob.climbP > 0);
        if ((!airborne && (zNow > 42 || zNow < -296)) || zNow > 110 || zNow < -340) this.respawnRival(ob);
        // 不按 z 隐藏对手车：组内尾焰点光源显隐会改灯光数量，
        // 触发全部材质重编译卡顿；身后/雾外靠视锥剔除省绘制。
        ob.group.visible = true;
      } else if (ob.procedural) {
        // 程序化慢车（旧版逻辑）：摆在路上定速定道，不躲避任何东西。
        // 不穿模靠生成端保证：路障/坡道生成时避开慢车道，
        // 两辆慢车永不同道；玩家车和对手车负责避让它。
        ob.ownSpeed = ob.baseSpeed;
        const ownWorld = worldSpeedFor(ob.ownSpeed, this.spec);
        ob.group.position.z += (world - ownWorld) * dt;
        for (const w of ob.wheels) w.rotation.z += ownWorld * dt / 0.34; // 原版轮组轴向（车头 -X 向前滚）
        ob.x = LANES[ob.lane];
        ob.group.position.x = ob.x;
        ob.group.rotation.y = 0;
        if (ob.group.position.z > 42 || ob.group.position.z < -296) this.respawnSlowTraffic(ob);
        ob.group.visible = true; // 同对手车，不显隐（保持灯光/程序状态稳定）
      } else {
        // 路障只沿赛道移动，绝不在屏幕内淡出/删除
        ob.group.position.z += world * dt;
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
      // 只记录威胁，不在这里选道：逐障碍/逐帧重选会在左右等距时反复横跳
      const closing = world - (ob.persistent ? worldSpeedFor(ob.ownSpeed || 0, this.spec) : 0);
      const triggerDist = clamp(32 + Math.max(0, closing) * 1.7, 42, 105);
      if (!this.flight && !ob.flight && Math.abs(ob.group.position.x - this.carX) < 2.3
        && z > -triggerDist && z < -4
        && (!nearestThreat || z > nearestThreat.group.position.z)) {
        nearestThreat = ob;
      }
      // 贴身超车奖励
      if (!ob.passed && z > 1.5 && z < 12) {
        ob.passed = true;
        const lateral = Math.abs(ob.group.position.x - this.carX);
        if (lateral > 1.6 && lateral < 4.4 && speedT > 0.12 && !this.flight) {
          const bonus = ob.kind === 'traffic' ? 40 : 25;
          this.score += bonus;
          if (typeof this.ctx.audio.raceNearMiss === 'function') this.ctx.audio.raceNearMiss();
          this.showBanner(`💨 贴身超车 +${bonus}`, 'good');
          this.updateHud();
        }
      }
    }
    this.obstacles = this.obstacles.filter((ob) => {
      // 只在跑到玩家身后、完全出屏（相机 z≈6~7.4）之后才移除
      if (!ob.persistent && ob.group.position.z > 34) {
        ob.group.visible = false;
        this.obstaclePool[ob.kind]?.push(ob.group);
        return false;
      }
      return true;
    });

    // 玩家避让决策：按每条车道的「碰撞时间」选道（不是距离——
    // 慢车/对手车/路障相对速度完全不同，距离近不等于先撞）。
    // 旧版两大病根（600 秒无尽模拟 56 次穿模实测）：
    // 1) 选道评分间隙封顶 38、距离罚 9/单位，空着的远道输给堵着的近道，
    //    连穿两辆车/障碍就是这么来的；
    // 2) 坡道一生成（z=-242）就关掉避让并强制压向坡侧，横穿整条路
    //    穿过车流、坐在坡侧道里穿过路障，绝大多数穿模发生在坡道期间。
    // 新版：碰撞时间封顶 3.2 秒、距离只罚 0.38/道，空道必胜堵道；
    // 当前道 2.6 秒内无碰撞就不动（迟滞防 flicker），三道都堵时选
    // 碰撞最晚的那道，穿过第一辆后再重新规划躲第二辆（连环躲避）。
    // 坡道分阶段：远处（rz<-105）正常避让、安全时提前靠向坡侧；
    // 接近（rz>=-105）才压坡侧，坡侧道有障碍先躲、过后再回来；
    // 错过坡口（rz>6 未触发）立即恢复避让，不再横穿。
    const laneTTC = (l) => {
      let ttc = Infinity;
      for (const o of this.obstacles) {
        if ((o.group.position.y || 0) > 1.1) continue; // 对方在空中，不撞
        if (Math.abs(o.group.position.x - LANES[l]) > 2.25) continue;
        const oz = o.group.position.z;
        if (oz > 34 || oz < -190) continue;
        const ownWorld = o.persistent ? worldSpeedFor(o.ownSpeed || 0, this.spec) : 0;
        const closing = world - ownWorld;
        if (oz >= -9 && oz <= 10) ttc = 0; // 并排/贴身：进这道就撞
        else if (oz < -9) {
          if (closing > 1) ttc = Math.min(ttc, (-oz - 4) / closing);
          else if (oz > -26) ttc = Math.min(ttc, 2.5); // 前方快车拉开中，暂避
        } else {
          const catchUp = ownWorld - world; // 身后快车追上来
          if (catchUp > 1) ttc = Math.min(ttc, (oz - 4) / catchUp);
        }
      }
      return ttc;
    };
    this._laneTTC = laneTTC; // 落地选道复用
    const laneScore = (l) => {
      let score = Math.min(laneTTC(l), 3.2)
        - Math.abs(LANES[l] - this.carX) / 3.6 * 0.18
        + (l === this.lane ? 0.25 : 0); // 迟滞：维持当前目标道（不能压过碰撞时间差）
      // 横穿路径上的车道（当前物理道/中道）马上要有车到达时重罚：
      // 只看目标道安全不够，穿过去的路上会与它相撞。
      const physLane = this.carX < -1.8 ? 0 : this.carX > 1.8 ? 2 : 1;
      const lo = Math.min(physLane, l); const hi = Math.max(physLane, l);
      for (let m = lo + 1; m < hi; m++) { // 只罚中间道，不罚正在逃离的当前道
        if (laneTTC(m) < 0.45) score -= 1.6; // 横穿约 0.4 秒清出中道，来得及就不罚
      }
      return score;
    };
    const pickSafestLane = (exclude = -1) => {
      let best = this.lane; let bestScore = -Infinity;
      for (const l of [0, 1, 2]) {
        if (l === exclude) continue;
        const sc = laneScore(l);
        if (sc > bestScore) { bestScore = sc; best = l; }
      }
      return best;
    };
    const rampLane = this.ramp ? (this.ramp.side < 0 ? 0 : 2) : -1;
    const rampZ = this.ramp ? this.ramp.group.position.z : -999;
    const rampApproach = this.ramp && !this.ramp.triggered && !this.flight
      && rampZ >= -105 && rampZ <= 6
      && (rampZ < -25 || Math.abs(this.carX - LANES[rampLane]) < 2.6);
    this.avoidUrgent = false;
    if (this.flight) {
      this.avoidLane = null;
      this.avoidFor = null;
      desiredLane = this.lane;
    } else if (rampApproach) {
      // 坡侧道障碍（在坡口与玩家之间）会先于坡道撞上：先躲，过后再回来。
      // 离坡口太近（rz>=-22）或障碍碰撞晚于到达坡口，则直接上坡。
      const rampArrival = Math.max(0, -rampZ) / Math.max(1, world);
      const blockerTTC = laneTTC(rampLane);
      const crossBlocked = Math.abs(rampLane - (this.carX < -1.8 ? 0 : this.carX > 1.8 ? 2 : 1)) === 2
        && laneTTC(1) < 0.4;
      if (rampZ < -22 && blockerTTC < rampArrival - 0.1
        && (blockerTTC > 0.4 || Math.abs(this.carX - LANES[rampLane]) > 2.0)) {
        // 坡侧道有车贴身并排时也不横穿进去，等它过去/先躲
        desiredLane = pickSafestLane(rampLane);
        this.avoidLane = desiredLane;
        this.avoidUrgent = blockerTTC < 1.05;
      } else if (crossBlocked && rampZ < -30) {
        // 中道贴身有车：先躲到安全道（停在中道等只会与它相撞），
        // 过后再回来上坡，来不及就错过这座坡。
        desiredLane = pickSafestLane(rampLane);
        this.avoidLane = desiredLane;
        this.avoidUrgent = true;
      } else {
        desiredLane = rampLane;
        this.avoidLane = null;
        // 横穿路径上有车贴身：加速穿过去而不是停在它面前
        this.avoidUrgent = this.obstacles.some((o) => (o.group.position.y || 0) < 1.1
          && Math.abs(o.group.position.x - this.carX) < 2.6
          && o.group.position.z > -17 && o.group.position.z < 8);
      }
      this.avoidFor = null;
    } else {
      const curTTC = laneTTC(this.lane);
      if (curTTC > 2.6) {
        desiredLane = this.lane;
        // 坡道在远处且坡侧安全：提前靠过去，上坡时不用大横移
        if (this.ramp && !this.ramp.triggered && rampZ >= -175 && rampZ < -105
          && laneTTC(rampLane) > 2.2
          && !(Math.abs(rampLane - this.lane) === 2 && laneTTC(1) < 0.8)) {
          desiredLane = rampLane;
        }
      } else {
        const best = pickSafestLane();
        // 改道门槛：新道碰撞时间比当前道晚 0.3 秒以上就换（三道都堵时
        // 穿线走最晚撞的那道，过了第一辆再躲第二辆）；当前道已迫在
        // 眉睫（<0.9 秒）无条件换最安全道。迟滞只防等距 flicker，
        // 不能让玩家留在最早撞的那道里。
        desiredLane = (best !== this.lane
          && (laneTTC(best) > curTTC + 0.3 || curTTC < 0.9
            || laneScore(best) > laneScore(this.lane) + 0.25))
          ? best : this.lane;
      }
      this.avoidLane = desiredLane;
      this.avoidFor = nearestThreat;
      // 紧急判定看实际位置：横穿途中障碍贴身时加速穿过去，不磨蹭
      const physUrgent = this.obstacles.some((o) => (o.group.position.y || 0) < 1.1
        && Math.abs(o.group.position.x - this.carX) < 2.4
        && o.group.position.z > -17 && o.group.position.z < 8);
      this.avoidUrgent = physUrgent || curTTC < 1.05
        || (desiredLane !== this.lane && laneTTC(desiredLane) < 1.05);
    }

    // 侧边斜坡：变道到坡道一侧 → 爬上倾斜坡面 → 出口起飞翻滚
    const carZ = this.camera.aspect > 1.25 ? -0.4 : 0;
    this.carZ = carZ;
    let rampTargetX = null;
    if (this.ramp) {
      // 坡道在场期间持续清道：任何交通车进入坡侧车道立即承诺变出，
      // 否则坡体/玩家会与它穿模（重生与随机变道都可能把车带进来）。
      const rl = this.ramp.side < 0 ? 0 : 2;
      for (const c of this.rivals) { // 慢车定道不清除：坡道生成时已选边避开
        if (c === this.ramp.jumper || c.rampPlan || c.flight) continue; // 跳坡对手不清道
        if (c.lane === rl && ((this.flight && Math.abs(c.group.position.z) < 65)
          || (c.group.position.z > this.ramp.group.position.z - RAMP_LENGTH - 58
          && c.group.position.z < this.ramp.group.position.z + 16)
          || Math.abs(c.group.position.z) < 52)) {
          c.avoidLane = null;
          const nl = this.chooseTrafficLane(c, true);
          c.lane = nl === rl ? 1 : nl;
          c.laneCooldown = Math.max(c.laneCooldown || 0, 3);
        }
      }
      const ramp = this.ramp;
      ramp.group.position.z += world * dt;
      const rz = ramp.group.position.z; // 坡道入口 z；出口在 rz - RAMP_LENGTH
      // 只有避让规划决定上坡（desiredLane=坡侧道且已进入接近区）才压线；
      // 规划在躲坡侧障碍/等中道让开时不强制，躲完再回来。
      if (!this.flight && !ramp.triggered && rampApproach && desiredLane === rl) {
        // 接近时从外侧车道平滑压到坡面中心线
        const approach = clamp((rz + 110) / 110, 0, 1);
        const eased = approach * approach * (3 - 2 * approach);
        rampTargetX = lerp(LANES[rl], ramp.side * RAMP_CAR_X, eased);
        // 横穿路径近身有交通车（跳坡车除外，它在前方同路上坡）：
        // 先稳住不压线，等它让开再上坡（坡体临近时不再等）
        const blocked = this.obstacles.some((o) => o.persistent && o !== ramp.jumper
          && o.group.position.z > rz - 5
          && o.group.position.x > Math.min(this.carX, rampTargetX) - 1.6
          && o.group.position.x < Math.max(this.carX, rampTargetX) + 1.6
          && Math.abs(o.group.position.z) < 26);
        if (blocked && rz < -12) rampTargetX = this.carX;
      }
      // 爬坡进度：入口到达车头 → 出口到达车头。
      // 车不在坡面上（躲障碍错过坡口）不许凭空起飞，坡道直接开过去。
      // 已开始爬坡后锁定 onRamp：避让横移让 carX 短暂偏离中心线时，
      // 不能一帧掉回地面高度再弹回坡面（起跳闪一下）。
      ramp.onRamp = ramp.climbing || Math.abs(this.carX - ramp.side * RAMP_CAR_X) < 2.4;
      ramp.climbP = ramp.onRamp ? clamp((rz - carZ) / RAMP_LENGTH, 0, 1) : 0;
      if (ramp.climbP > 0.08) ramp.climbing = true;
      if (!ramp.triggered && ramp.onRamp && ramp.climbP >= 1) {
        ramp.triggered = true;
        this.startFlight(ramp.rolls, ramp.side);
      }
      // 护栏在坡道区段开缺口，避免与坡体/车身穿模
      const gapKey = ramp.side < 0 ? 'left' : 'right';
      for (const seg of this.railSegments) {
        const inSpan = seg.position.z > rz - RAMP_LENGTH - 8 && seg.position.z < rz + 10;
        seg.userData[gapKey].visible = !inSpan;
      }
      const jumperBusy = ramp.jumper && (ramp.jumper.rampPlan || ramp.jumper.flight);
      if (rz > 85 && (!jumperBusy || rz > 200)) {
        if (ramp.jumper && ramp.jumper.rampPlan) ramp.jumper.rampPlan = null;
        ramp.group.visible = false;
        this.rampPool[ramp.side] = ramp.group;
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
    // 恢复中若规划改去别的车道（落点道有车），交还普通变道逻辑
    if (this.recovery && !this.flight
      && (Math.abs(LANES[this.lane] - this.recovery.targetX) > 0.1 || this.avoidUrgent)) {
      this.recovery = null; // 紧急避让不等恢复缓动，立即横移
    }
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
        // 落地选道：三条道全看，按碰撞时间选最安全的（旧版只看中道和
        // 落点侧道，两道都堵时直接落进车堆里穿过去）。
        const recLane = [0, 1, 2].sort((a, b) => {
          const score = (l) => Math.min(this._laneTTC ? this._laneTTC(l) : 9, 3.2)
            - Math.abs(LANES[l] - f.endX) / 3.6 * 0.38;
          return score(b) - score(a);
        })[0];
        this.lane = recLane;
        this.recovery = { t: 0, duration: 1.45, side: f.side, startX: f.endX, rolls: f.rolls, targetX: LANES[recLane] };
        this.landShake = 1;
        this.speed *= 0.985; // 触地轻微速度 scrub，随后自然回升
        this.spawnLandingSmoke(f.side);
        if (typeof this.ctx.audio.raceLanding === 'function') {
          this.ctx.audio.raceLanding(f.rolls >= 2 ? 1 : 0.75);
        }
        const bonus = f.rolls >= 2 ? 220 : 120;
        this.score += bonus;
        this.showBanner(`🎯 完美落地 +${bonus}！`, 'ramp');
        this.updateHud();
      } else {
        if (f.t > 0.2) f.endX = lerp(f.endX, this.predictedLandingX(f, null), 1 - Math.exp(-dt * 2.2));
        const pose = flightPoseAt(f, f.t); // 与对手车共用同一套飞行代码
        this.carY = pose.y;
        this.carX = pose.x;
        flightPose = { rollZ: pose.rollZ, pitchX: pose.pitchX, yawY: pose.yawY };
      }
    } else if (this.recovery) {
      const r = this.recovery;
      r.t += dt;
      // 先直行稳住车身（0.18s），再用 smootherstep 渐进回正中道
      const k = smootherstep((r.t - 0.18) / (r.duration - 0.18));
      this.carX = lerp(r.startX, r.targetX ?? LANES[1], k);
      if (r.t >= r.duration) this.recovery = null;
    } else {
      // 紧急避让（碰撞 <1.05 秒）横移再快一档，连环障碍来得及第二下
      const latRate = this.avoidUrgent ? 5.4 : (this.avoidLane !== null || rampTargetX !== null ? 3.9 : 2.6);
      this.carX = lerp(this.carX, targetX, 1 - Math.exp(-dt * latRate));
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
      const bounce = landingBounce(t);
      this.carY = bounce;
      rollZ += r.side * 0.05 * Math.exp(-3.1 * t) * Math.sin(Math.PI * 2 * 1.55 * t);
      // 俯仰与悬挂联动：压缩时低头、回弹时抬头；另加飞行末端角度的衰减衔接
      pitchX += 0.05 * Math.exp(-3.0 * t) * Math.cos(Math.PI * 2 * 1.35 * t)
        - bounce * 0.42;
    } else if (this.ramp && !this.ramp.triggered && this.ramp.climbP > 0) {
      // 爬上倾斜坡面：车身高度、横倾、俯仰全部跟随坡面形状
      const p = this.ramp.climbP;
      const u = clamp((Math.abs(this.carX) - RAMP_INNER_X) / RAMP_WIDTH, 0.05, 1);
      this.carY = rampHeight(p, u);
      rollZ += this.ramp.side * Math.atan(rampBankSlope(p, u));
      pitchX = -Math.atan(rampPitchSlope(p, u));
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
          p.sprite.visible = false;
          this.smokePool.push(p.sprite);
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

    // 渐变涂装 / 彩虹尾焰动态变色
    this.customizer?.update(tNow);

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
      // 只显隐尾焰羽流、不显隐 flamesGroup：EP9 的尾焰光在组内，
      // 整组显隐会改灯光数量，氮气一开全部材质重编译卡顿。
      this.carModel.flamesGroup.visible = true;
      for (const plume of this.carModel.flamePlumes || []) plume.unit.visible = nitro;
      if (nitro) {
        const flicker = 0.85 + Math.random() * 0.5 + speedT * 0.9;
        for (const plume of this.carModel.flamePlumes) {
          plume.unit.scale.set(flicker, 0.9 + Math.random() * 0.3, 0.9 + Math.random() * 0.3);
        }
        this.carModel.flameLight.intensity = 2.2 + speedT * 3;
      }
    }

    // 相机：追车 + FOV 拉伸 + 高速震动；位置/注视点指数平滑，落地无镜头突跳
    // 宽屏答题面板占下半屏：镜头略高、注视点压低，把车抬到面板上方且更大
    const wide = this.camera.aspect > 1.25;
    const camTarget = new THREE.Vector3(
      this.carX * 0.62, (wide ? 2.34 : 2.12) + this.carY * 0.42, 6.1 + speedT * 1.25);
    const lookTarget = new THREE.Vector3(
      this.carX * 0.85, (wide ? 0.3 : 1.02) + this.carY * 0.55, -8);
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
    const targetFov = 60 + speedT * 16;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 3.2));
      this.camera.updateProjectionMatrix();
    }

    // HUD 速度
    this.dom.speed.textContent = Math.round(this.speed);
    this.dom.gear.textContent = gearFor(this.speed, this.spec);

    // 引擎/漂移音效：转速随档位内速度爬升（换挡回落），负荷随加速/氮气，
    // 漂移尖叫随横移速度与打滑强度
    if (typeof this.ctx.audio.updateRaceEngine === 'function') {
      const gear = gearFor(this.speed, this.spec);
      const gearFrac = this.spec.gears <= 1
        ? clamp(this.speed / this.spec.topSpeed, 0, 1)
        : clamp((this.speed / this.spec.topSpeed) * this.spec.gears - (gear - 1), 0, 1);
      const rpm01 = this.flight
        ? 0.92
        : clamp(0.34 + gearFrac * 0.62 + (this.nitroTime > 0 ? 0.08 : 0), 0, 1);
      const load01 = clamp(0.45 + speedT * 0.4
        + (this.targetSpeed > this.speed + 2 ? 0.25 : 0)
        - (this.targetSpeed < this.speed - 8 ? 0.3 : 0), 0.08, 1);
      const drift01 = this.flight ? 0 : clamp(
        Math.abs(lateralVel) / 7.5 + (this.skidTime > 0 ? 0.75 : 0), 0, 1);
      this.ctx.audio.updateRaceEngine(rpm01, load01, drift01);
    }
  }

  exit() {
    this.dispose();
    if (typeof this.ctx.onExit === 'function') this.ctx.onExit();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (typeof this.ctx.audio.stopRaceEngine === 'function') this.ctx.audio.stopRaceEngine(true);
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
