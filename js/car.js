/**
 * car.js — 高精度工业级模块化分层 SVG 赛车渲染管线与弹簧物理控制
 *
 * 架构规范：
 * 1. 零裁剪宽域视口：viewBox="-150 -20 600 220" + overflow="visible" + userSpaceOnUse 宽域发光滤镜，
 *    确保在《传奇车库》、主控台与赛道中，最长款彩虹音爆尾焰与动态等离子粒子在 2.4x 喷射倍率下也绝不被裁剪。
 * 2. 工业级车身光影细节层：多阶金属漆线性渐变 + 曲面清漆径向高光 + 碳纤维编织纹理（前铲/侧裙/扩散器/尾翼） +
 *    引擎盖进气口/导流槽 + 车窗斜切反射光带 + 车门缝线与隐藏门把手 + 前后 LED 灯组高斯光晕 + 多层地面接触阴影。
 * 3. 独立高精度轮毂与制动系统：
 *    - 静止制动层（不随车轮旋转）：避震绞牙弹簧 + 打孔划线通风刹车盘 + 彩色六活塞制动卡钳
 *    - 旋转轮组层（仅外胎与轮辐旋转）：镂空环形热熔胎与胎壁纹路/字标 + 多层立体轮辐与中央锁止螺母
 */

import { Spring, Ease, clamp, lerp, damp, rand } from './core.js';
import { CARS } from './store.js';
import { EXTRA_CAR_BLUEPRINTS } from './car-extra-models.js?v=7';
import {
  EXTRA_PAINT_COLORS,
  EXTRA_FLAME_COLORS,
  renderExtraSpoiler,
  renderExtraWheelSpokes,
} from './car-extra-parts.js?v=2';

let UID = 0;

/* SVG 视口常量：左侧预留 150 单位尾焰与粒子空间，总宽 600，高 220 */
export const CAR_VIEWBOX = { x: -150, y: -20, w: 600, h: 220 };

/* ------------------------------------------------------------------ */
/* 涂装配色矩阵（12 款金属渐变漆）                                     */
/* ------------------------------------------------------------------ */

export const PAINT_COLORS = {
  ...EXTRA_PAINT_COLORS,
  'flame-orange': {
    stops: ['#ffe4a8', '#ff922b', '#f05400', '#7c1d00', '#380b00'],
    spec: 'rgba(255,244,214,0.52)',
    accent: '#1b6fff',
    trim: '#ffd54a',
    caliper: '#ef4444',
    glow: '#ff7a18',
  },
  'gulf-blue': {
    stops: ['#dbf4ff', '#4dabf7', '#1864ab', '#08285e', '#04122e'],
    spec: 'rgba(224,248,255,0.55)',
    accent: '#ff7a18',
    trim: '#f8fafc',
    caliper: '#ff7a18',
    glow: '#38bdf8',
  },
  'midnight-purple': {
    stops: ['#f3d9fa', '#ae3ec9', '#5f159e', '#24054d', '#0f0224'],
    spec: 'rgba(245,208,254,0.5)',
    accent: '#35d6ff',
    trim: '#ff2bd6',
    caliper: '#35d6ff',
    glow: '#b14cff',
  },
  rainbow: {
    stops: ['#ff4d6d', '#ff9e00', '#7cff3f', '#00bbf9', '#9b5de5'],
    spec: 'rgba(255,255,255,0.58)',
    accent: '#ffffff',
    trim: '#ffd54a',
    caliper: '#ffd54a',
    glow: '#ff2bd6',
  },
  // 兼容别名
  'neon-green': {
    stops: ['#ecfccb', '#84cc16', '#3f6212', '#1a2e05', '#0a1402'],
    spec: 'rgba(236,252,203,0.5)',
    accent: '#0f172a',
    trim: '#35d6ff',
    caliper: '#facc15',
    glow: '#7cff3f',
  },
  'black-gold': {
    stops: ['#64748b', '#272c38', '#11141c', '#07090e', '#020305'],
    spec: 'rgba(255,235,170,0.38)',
    accent: '#ffd54a',
    trim: '#d4af37',
    caliper: '#ffd54a',
    glow: '#ffd54a',
  },
};

/* ------------------------------------------------------------------ */
/* 10 款高精氮气尾焰视觉规格                                           */
/* ------------------------------------------------------------------ */

export const FLAME_COLORS = {
  ...EXTRA_FLAME_COLORS,
  blue: {
    outer: ['#0284c7', '#38bdf8', '#bae6fd', '#ffffff'],
    inner: '#e0faff',
    core: '#ffffff',
    diamond: '#7dd3fc',
    spark: '#38bdf8',
    len: 72,
    rings: 0,
  },
  violet: {
    outer: ['#581c87', '#a855f7', '#f0abfc', '#ffffff'],
    inner: '#fae8ff',
    core: '#ffffff',
    diamond: '#e879f9',
    spark: '#d946ef',
    len: 84,
    rings: 1,
  },
  gold: {
    outer: ['#9a3412', '#f59e0b', '#fde047', '#ffffff'],
    inner: '#fef9c3',
    core: '#ffffff',
    diamond: '#facc15',
    spark: '#fbbf24',
    len: 92,
    rings: 1,
  },
  rainbow: {
    outer: ['#ff2bd6', '#ff9e00', '#7cff3f', '#38bdf8', '#ffffff'],
    inner: '#fffbeb',
    core: '#ffffff',
    diamond: '#ffd54a',
    spark: '#7cff3f',
    len: 104,
    rings: 2,
  },
};

/* ------------------------------------------------------------------ */
/* 公共工业细节辅助片段（车窗斜切高光 / 前后 LED 灯组）                  */
/* ------------------------------------------------------------------ */

function glassSheen(poly1, poly2) {
  return `
    <polygon points="${poly1}" fill="rgba(255,255,255,0.28)"/>
    <polygon points="${poly2}" fill="rgba(186,230,253,0.16)"/>
  `;
}

function headlightBeam(x, y) {
  return `<polygon points="${x},${y - 4} ${x + 42},${y - 14} ${x + 42},${y + 16} ${x},${y + 5}" fill="url(#beam-grad)" opacity="0.32" pointer-events="none"/>`;
}

/* ------------------------------------------------------------------ */
/* 14 款传奇车模高精度工业蓝图（车头朝右 +X，车身分布于 x: 44..424）    */
/* ------------------------------------------------------------------ */

export const CAR_BLUEPRINTS = {
  ...EXTRA_CAR_BLUEPRINTS,
  /* 1. 双擎烈焰 (Twin Flame) —— 美式机械增压肌肉超跑 */
  'hw-twinflame': {
    rearWheel: { x: 118, y: 144, r: 30 },
    frontWheel: { x: 332, y: 144, r: 27 },
    exhaust: { x: 58, y: 132 },
    engine: { x: 312, y: 86 },
    spoilerMount: { x: 80, y: 96 },
    underGlow: { x1: 86, x2: 360, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维前唇、侧裙与尾部扩散器 -->
        <path d="M 52 138 L 86 149 L 368 149 L 402 141 L 392 128 L 58 128 Z" fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.1"/>
        <line x1="154" y1="146" x2="294" y2="146" stroke="${p.trim}" stroke-width="1.6" opacity="0.8"/>
        <!-- 主车身金属漆曲面 -->
        <path d="M 58 132 L 66 98 L 134 92 L 174 64 L 252 64 L 292 92 L 372 100 L 400 121 L 394 142 L 365 144
                 A 32 32 0 0 0 299 144 L 153 144 A 35 35 0 0 0 83 144 L 58 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.48)" stroke-width="1.4" stroke-linejoin="round"/>
        <!-- 清漆曲面径向高光反射 -->
        <path d="M 66 98 L 134 92 L 174 64 L 252 64 L 292 92 L 372 100 L 396 118 L 62 118 Z"
              fill="url(#${u}-spec)" opacity="0.85"/>
        <!-- 侧肩折线高光与引擎盖导流槽 -->
        <path d="M 68 102 C 150 96, 268 96, 392 117" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.3"/>
        <polygon points="334,99 364,102 358,108 328,105" fill="#090d16" stroke="rgba(255,255,255,0.3)" stroke-width="0.9"/>
        <!-- 双色烈焰拉花 -->
        <g class="car-livery">
          <path d="M 390 122 C 342 108, 300 116, 260 104 C 290 120, 238 124, 182 114 C 218 128, 176 134, 148 132 L 296 138 L 364 134 Z"
                fill="${p.accent}" opacity="0.92"/>
          <path d="M 384 122 C 344 114, 304 118, 274 110 C 296 122, 252 126, 208 120 L 354 132 Z"
                fill="${p.trim}" opacity="0.9"/>
        </g>
        <!-- 车门缝线、翼子板散热鳃与隐藏式把手 -->
        <path d="M 182 94 L 176 118 L 180 141 M 274 94 L 278 120 L 272 141" fill="none" stroke="rgba(6,10,20,0.72)" stroke-width="1.3"/>
        <rect x="190" y="106" width="14" height="2.8" rx="1.4" fill="#0b101d" stroke="rgba(255,255,255,0.4)" stroke-width="0.6"/>
        <polygon points="154,106 166,105 162,122 150,121" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.25)" stroke-width="0.8"/>
        <!-- 座舱玻璃、防滚架与斜切反光带 -->
        <path d="M 178 69 L 248 69 L 282 93 L 150 93 Z" fill="url(#${u}-glass)" stroke="#d8f3ff" stroke-width="1.4"/>
        <path d="M 168 92 L 186 73 L 238 73 L 256 92" fill="none" stroke="${p.trim}" stroke-width="1.8" opacity="0.55"/>
        ${glassSheen('188,70 206,70 184,92 168,92', '214,70 224,70 202,92 192,92')}
        <line x1="215" y1="69" x2="206" y2="93" stroke="#090d16" stroke-width="3.2"/>
        <!-- 外露镀铬双机械增压器 -->
        <g filter="url(#${u}-chrome-shadow)">
          <rect x="284" y="75" width="22" height="19" rx="2.5" fill="url(#${u}-chrome)" stroke="#1e293b" stroke-width="1.2"/>
          <path d="M 287 80 H 303 M 287 84.5 H 303 M 287 89 H 303" stroke="#334155" stroke-width="1.4"/>
          <path d="M 280 63 L 309 61 L 309 75 L 280 75 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.2"/>
          <ellipse cx="308" cy="68" rx="3.5" ry="6" fill="#dc2626" stroke="#fff" stroke-width="0.9"/>
          <rect x="312" y="79" width="22" height="17" rx="2.5" fill="url(#${u}-chrome)" stroke="#1e293b" stroke-width="1.2"/>
          <path d="M 315 84 H 331 M 315 88.5 H 331" stroke="#334155" stroke-width="1.4"/>
          <path d="M 308 67 L 337 65 L 337 79 L 308 79 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.2"/>
          <ellipse cx="336" cy="72" rx="3.5" ry="6" fill="#dc2626" stroke="#fff" stroke-width="0.9"/>
        </g>
        <!-- 双出镀铬排气管 -->
        <rect x="50" y="124" width="16" height="6" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <rect x="48" y="132" width="18" height="6" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <!-- 前后高精 LED 灯组 -->
        ${headlightBeam(394, 118)}
        <g filter="url(#${u}-led-glow)">
          <polygon points="380,111 398,119 382,124" fill="#38bdf8"/>
          <polygon points="383,113 396,119 384,122" fill="#ffffff"/>
          <rect x="56" y="102" width="6" height="16" rx="2" fill="#ff1744"/>
          <rect x="57.5" y="105" width="3" height="10" rx="1" fill="#ffd6de"/>
        </g>
        <!-- 68 竞速徽章 -->
        <circle cx="224" cy="118" r="12" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8"/>
        <text x="224" y="122.5" font-size="12.5" font-weight="900" font-style="italic" text-anchor="middle" fill="#0f172a" font-family="Arial Black, system-ui">68</text>
      `;
    },
  },

  /* 2. 骷髅咆哮 (Bone Shaker GT) —— 砍顶热棒肌肉车 + 3D 骷髅头格栅 */
  'hw-boneshaker': {
    rearWheel: { x: 112, y: 142, r: 32 },
    frontWheel: { x: 338, y: 145, r: 26 },
    exhaust: { x: 58, y: 130 },
    engine: { x: 296, y: 94 },
    spoilerMount: { x: 76, y: 86 },
    underGlow: { x1: 84, x2: 358, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 碳纤与铆钉钢管底盘大梁 -->
        <path d="M 54 136 L 380 142 L 374 150 L 60 147 Z" fill="url(#${u}-carbon)" stroke="#475569" stroke-width="1.2"/>
        <!-- 砍顶低趴方正座舱 + 敞开式引擎舱 -->
        <path d="M 60 138 L 64 84 L 138 80 L 228 80 L 248 101 L 358 105 L 366 140 L 362 144
                 A 29 29 0 0 0 309 144 L 147 144 A 35 35 0 0 0 77 144 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.44)" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M 64 84 L 228 80 L 248 101 L 358 105 L 362 118 L 62 114 Z" fill="url(#${u}-spec)" opacity="0.8"/>
        <!-- 热棒烈焰拉花 -->
        <g class="car-livery">
          <path d="M 350 112 C 304 106, 266 116, 226 106 C 258 118, 206 124, 154 116 C 194 128, 168 136, 140 134 L 298 138 L 350 130 Z"
                fill="${p.trim}" opacity="0.95"/>
          <path d="M 344 116 C 306 110, 272 118, 244 112 C 266 122, 224 126, 184 122 L 336 130 Z"
                fill="#e11d48" opacity="0.9"/>
        </g>
        <!-- 车门缝线、铆钉饰条与引擎舱百叶导流槽 -->
        <path d="M 146 82 L 146 138 M 228 82 L 234 138" fill="none" stroke="rgba(6,10,20,0.75)" stroke-width="1.4"/>
        <rect x="154" y="108" width="12" height="2.6" rx="1.3" fill="url(#${u}-chrome)"/>
        <g stroke="#090d16" stroke-width="1.8" stroke-linecap="round">
          <line x1="258" y1="107" x2="262" y2="113"/><line x1="265" y1="107" x2="269" y2="113"/><line x1="272" y1="107" x2="276" y2="113"/>
        </g>
        <!-- 砍顶窄窗与斜切高光 -->
        <path d="M 150 85 L 222 85 L 238 101 L 150 101 Z" fill="url(#${u}-glass)" stroke="#cbd5e1" stroke-width="1.4"/>
        ${glassSheen('162,86 178,86 164,100 152,100', '186,86 196,86 182,100 172,100')}
        <rect x="88" y="86" width="48" height="15" rx="2" fill="url(#${u}-glass)" stroke="#cbd5e1" stroke-width="1.3"/>
        ${glassSheen('96,87 110,87 100,100 89,100', '114,87 121,87 111,100 104,100')}
        <!-- 外露 V8 鼓风机进气座 + 四出镀铬侧排气管 -->
        <g filter="url(#${u}-chrome-shadow)">
          <path d="M 272 84 L 320 86 L 318 105 L 270 104 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.3"/>
          <ellipse cx="319" cy="95" rx="4" ry="8" fill="#090d16" stroke="#f8fafc" stroke-width="1.2"/>
          <path d="M 256 116 L 236 144 M 270 116 L 250 144 M 284 116 L 264 144 M 298 116 L 278 144"
                stroke="url(#${u}-chrome)" stroke-width="6.2" stroke-linecap="round"/>
          <path d="M 256 116 L 236 144 M 270 116 L 250 144 M 284 116 L 264 144 M 298 116 L 278 144"
                stroke="rgba(255,255,255,0.75)" stroke-width="1.4" stroke-linecap="round"/>
        </g>
        <!-- 车头立体银色骷髅格栅 + LED 红瞳与尾灯 -->
        <g transform="translate(360, 99)" filter="url(#${u}-chrome-shadow)">
          <path d="M 0 10 C 0 -3, 25 -3, 27 12 C 29 20, 23 26, 21 35 L 4 35 L 2 24 Z"
                fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.5"/>
          <circle cx="15.5" cy="14" r="4.8" fill="#090d16"/>
          <polygon points="22,19 25,24 19,24" fill="#090d16"/>
          <path d="M 7 27 V 35 M 12 27 V 35 M 17 27 V 35" stroke="#090d16" stroke-width="1.8"/>
        </g>
        ${headlightBeam(384, 114)}
        <g filter="url(#${u}-led-glow)">
          <circle cx="376" cy="113" r="2.6" fill="#ff1744"/>
          <rect x="56" y="96" width="5.5" height="18" rx="2" fill="#ff1744"/>
        </g>
        <rect x="48" y="125" width="16" height="9" rx="2.5" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
      `;
    },
  },

  /* 3. 911 GT3 RS (gt-porsche) —— 赛道空气动力学标杆 */
  'gt-porsche': {
    rearWheel: { x: 118, y: 144, r: 29 },
    frontWheel: { x: 326, y: 144, r: 28 },
    exhaust: { x: 58, y: 136 },
    engine: { x: 96, y: 112 },
    spoilerMount: { x: 78, y: 92 },
    underGlow: { x1: 88, x2: 358, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维前铲风刀、侧裙与尾部双通道扩散器 -->
        <path d="M 52 140 L 82 149 L 372 149 L 404 142 L 398 133 L 56 133 Z" fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.1"/>
        <!-- 911 经典泪滴溜背金属漆车身 -->
        <path d="M 58 134 C 58 110, 76 100, 108 96 C 138 90, 162 64, 208 62 C 250 60, 278 76, 306 96
                 C 338 98, 376 107, 396 125 L 396 140 L 362 144 A 32 32 0 0 0 292 144 L 152 144 A 33 33 0 0 0 84 144 L 58 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.5)" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 74 104 C 136 88, 170 62, 226 63 C 272 64, 332 98, 392 122 L 66 120 Z" fill="url(#${u}-spec)" opacity="0.88"/>
        <!-- 碳纤维前盖双导流孔 + 后翼子板 NACA 进气道 + 侧裙拉花 -->
        <polygon points="318,99 348,103 342,110 312,106" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.3)" stroke-width="0.9"/>
        <path d="M 156 106 L 186 104 L 180 123 L 150 121 Z" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.35)" stroke-width="1"/>
        <g class="car-livery">
          <path d="M 152 130 L 292 130 L 290 141 L 154 141 Z" fill="url(#${u}-carbon)"/>
          <text x="222" y="138.5" font-size="8.2" font-weight="900" font-style="italic" letter-spacing="1.5" text-anchor="middle" fill="${p.trim}" font-family="Arial Black, system-ui">GT3 RS</text>
          <path d="M 100 101 C 164 96, 246 99, 360 112" fill="none" stroke="${p.accent}" stroke-width="2.2" opacity="0.88"/>
        </g>
        <!-- 车门缝线、把手与轮拱鲨鱼鳃百叶窗 -->
        <path d="M 188 95 L 184 120 L 188 140 M 278 96 L 282 120 L 276 140" fill="none" stroke="rgba(6,10,20,0.72)" stroke-width="1.3"/>
        <rect x="196" y="108" width="13" height="2.6" rx="1.3" fill="#0b101d" stroke="rgba(255,255,255,0.42)" stroke-width="0.6"/>
        <g stroke="#090d16" stroke-width="2" stroke-linecap="round">
          <line x1="316" y1="104" x2="322" y2="110"/><line x1="323" y1="104" x2="329" y2="110"/><line x1="330" y1="104" x2="336" y2="110"/>
          <line x1="110" y1="101" x2="116" y2="107"/><line x1="117" y1="101" x2="123" y2="107"/>
        </g>
        <!-- 弧形座舱车窗、防滚架与高光带 -->
        <path d="M 144 93 C 164 70, 194 66, 242 66 C 266 66, 284 79, 298 96 L 144 96 Z"
              fill="url(#${u}-glass)" stroke="#e2f2ff" stroke-width="1.4"/>
        <path d="M 172 95 L 190 71 L 236 71 L 248 95" fill="none" stroke="${p.accent}" stroke-width="2.1" opacity="0.72"/>
        ${glassSheen('182,68 202,67 178,95 160,95', '210,67 220,67 196,95 186,95')}
        <line x1="226" y1="66" x2="220" y2="96" stroke="#090d16" stroke-width="3.2"/>
        <!-- 保时捷四点矩阵蛙眼 LED 大灯 + 贯穿尾灯 + 中置双出钛排 -->
        ${headlightBeam(386, 118)}
        <g filter="url(#${u}-led-glow)">
          <ellipse cx="375" cy="115" rx="11" ry="6" transform="rotate(18 375 115)" fill="#0c192c" stroke="#bae6fd" stroke-width="1.2"/>
          <circle cx="371" cy="113" r="1.7" fill="#fff"/><circle cx="378" cy="114" r="1.7" fill="#fff"/>
          <circle cx="372" cy="117" r="1.7" fill="#fff"/><circle cx="379" cy="118" r="1.7" fill="#fff"/>
          <path d="M 58 110 L 84 110 L 82 115.5 L 58 115.5 Z" fill="#ff1744"/>
          <line x1="60" y1="112.7" x2="81" y2="112.7" stroke="#ffd6de" stroke-width="1.3"/>
        </g>
        <circle cx="57" cy="136" r="4.2" fill="#0f172a" stroke="url(#${u}-chrome)" stroke-width="2"/>
        <circle cx="65" cy="136" r="4.2" fill="#0f172a" stroke="url(#${u}-chrome)" stroke-width="2"/>
      `;
    },
  },

  /* 4. Skyline GT-R R34 (jdm-gtr) —— JDM 宽体战神 */
  'jdm-gtr': {
    rearWheel: { x: 118, y: 144, r: 28 },
    frontWheel: { x: 326, y: 144, r: 28 },
    exhaust: { x: 54, y: 136 },
    engine: { x: 332, y: 102 },
    spoilerMount: { x: 76, y: 94 },
    underGlow: { x1: 80, x2: 366, y: 152, forceNeon: '#39c5f3' },
    drawBody(u, p) {
      return `
        <!-- 碳纤维宽体前铲、侧裙与后下扰流 -->
        <path d="M 50 140 L 80 150 L 374 150 L 406 143 L 398 133 L 56 133 Z" fill="url(#${u}-carbon)" stroke="#38bdf8" stroke-width="1.1"/>
        <!-- R34 硬朗三厢宽体金属漆轮廓 -->
        <path d="M 58 136 L 60 95 L 122 93 L 158 65 L 248 65 L 286 93 L 384 99 L 394 122 L 394 140 L 361 144
                 A 32 32 0 0 0 293 144 L 151 144 A 32 32 0 0 0 85 144 L 58 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.48)" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 60 95 L 122 93 L 158 65 L 248 65 L 286 93 L 384 99 L 392 116 L 59 116 Z" fill="url(#${u}-spec)" opacity="0.84"/>
        <!-- 碳纤维引擎盖 NACA 进气口 + 铆钉宽体轮眉 + 闪电拉花 -->
        <polygon points="314,95 356,98 350,104 308,101" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.3)" stroke-width="0.9"/>
        <g class="car-livery">
          <polygon points="146,120 296,108 286,118 328,114 272,130 280,121 142,130" fill="${p.accent}" opacity="0.92"/>
          <polygon points="156,124 282,114 274,122 152,130" fill="${p.trim}" opacity="0.88"/>
          <path d="M 78 142 A 40 40 0 0 1 158 142 M 286 142 A 40 40 0 0 1 366 142" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.8"/>
        </g>
        <!-- 车门缝线与把手 -->
        <path d="M 186 94 L 184 140 M 274 94 L 274 140" fill="none" stroke="rgba(6,10,20,0.74)" stroke-width="1.3"/>
        <rect x="194" y="106" width="13" height="2.6" rx="1.3" fill="#0b101d" stroke="rgba(255,255,255,0.4)" stroke-width="0.6"/>
        <!-- 座舱玻璃与斜切高光 -->
        <path d="M 162 70 L 244 70 L 278 93 L 132 93 Z" fill="url(#${u}-glass)" stroke="#d8f3ff" stroke-width="1.4"/>
        ${glassSheen('172,71 192,71 168,92 150,92', '200,71 210,71 186,92 176,92')}
        <line x1="204" y1="70" x2="198" y2="93" stroke="#090d16" stroke-width="3.8"/>
        <!-- 外露中冷器 + 碳纤风刀 -->
        <rect x="376" y="121" width="17" height="16" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.2"/>
        <path d="M 378 125 H 391 M 378 129 H 391 M 378 133 H 391" stroke="#334155" stroke-width="1.2"/>
        <path d="M 372 128 L 400 134 M 370 134 L 400 140" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>
        <!-- 氙气双透镜前灯 + R34 大小四圆 LED 尾灯 + 钛合金烤蓝炮筒 -->
        ${headlightBeam(392, 111)}
        <g filter="url(#${u}-led-glow)">
          <polygon points="370,103 392,107 390,116 368,113" fill="#38bdf8"/>
          <polygon points="373,105 390,108 388,114 372,112" fill="#ffffff"/>
          <circle cx="65" cy="107" r="5.5" fill="#ff1744" stroke="#ffd6de" stroke-width="1.1"/>
          <circle cx="77" cy="109" r="4" fill="#ff1744" stroke="#ffd6de" stroke-width="1"/>
        </g>
        <rect x="46" y="131" width="18" height="9.5" rx="3" fill="url(#${u}-chrome)" stroke="#38bdf8" stroke-width="1.4"/>
      `;
    },
  },

  /* 5. 勒芒幻影 (gt-hyper) —— LMP 水滴座舱 + 碳纤中央鲨鱼鳍 */
  'gt-hyper': {
    rearWheel: { x: 116, y: 144, r: 29 },
    frontWheel: { x: 328, y: 144, r: 29 },
    exhaust: { x: 54, y: 129 },
    engine: { x: 172, y: 94 },
    spoilerMount: { x: 72, y: 92 },
    underGlow: { x1: 82, x2: 366, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 文丘里碳纤底盘风道 -->
        <path d="M 48 138 L 76 149 L 376 149 L 410 138 L 394 127 L 56 127 Z" fill="url(#${u}-carbon)" stroke="#24d6c4" stroke-width="1.2"/>
        <!-- 碳纤维中央空气动力学鲨鱼鳍 -->
        <path d="M 70 85 L 196 62 L 196 98 L 70 104 Z" fill="url(#${u}-carbon)" stroke="${p.accent}" stroke-width="1.6"/>
        <line x1="88" y1="89" x2="180" y2="72" stroke="${p.trim}" stroke-width="2" opacity="0.88"/>
        <!-- 双峰高耸轮拱与低趴流线车体 -->
        <path d="M 56 132 L 62 101 C 92 84, 134 84, 160 103 L 284 103 C 310 84, 356 86, 400 124
                 L 404 138 L 364 144 A 33 33 0 0 0 293 144 L 151 144 A 33 33 0 0 0 80 144 L 56 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.5)" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 62 101 C 92 84, 134 84, 160 103 L 284 103 C 310 84, 356 86, 400 124 L 58 122 Z" fill="url(#${u}-spec)" opacity="0.86"/>
        <!-- 轮拱泄压百叶槽 + 蝶翼门缝线 -->
        <g stroke="#090d16" stroke-width="1.9" stroke-linecap="round">
          <line x1="320" y1="95" x2="328" y2="100"/><line x1="328" y1="96" x2="336" y2="101"/>
          <line x1="108" y1="93" x2="116" y2="98"/><line x1="116" y1="94" x2="124" y2="99"/>
        </g>
        <path d="M 184 103 L 178 139 M 272 103 L 278 139" fill="none" stroke="rgba(6,10,20,0.75)" stroke-width="1.3"/>
        <!-- 水滴形全景座舱玻璃与斜切反光 -->
        <path d="M 156 102 C 174 58, 248 56, 288 102 Z" fill="url(#${u}-glass)" stroke="#a5f3fc" stroke-width="1.5"/>
        ${glassSheen('184,68 206,65 182,101 164,101', '214,65 226,67 202,101 190,101')}
        <line x1="226" y1="62" x2="236" y2="102" stroke="#090d16" stroke-width="2.6"/>
        <!-- 勒芒耐力赛拉花与 01 赛号牌 -->
        <g class="car-livery">
          <path d="M 154 114 C 210 104, 270 104, 388 126 L 368 134 C 266 116, 206 116, 154 124 Z" fill="${p.accent}" opacity="0.9"/>
          <rect x="206" y="108" width="32" height="20" rx="3" fill="#f8fafc" stroke="${p.trim}" stroke-width="1.5"/>
          <text x="222" y="122.5" font-size="12.5" font-weight="900" text-anchor="middle" fill="#090d16" font-family="Arial Black, system-ui">01</text>
        </g>
        <!-- 四道激光剑前灯 + 竖向能量尾灯带 -->
        ${headlightBeam(392, 118)}
        <g filter="url(#${u}-led-glow)">
          <line x1="364" y1="104" x2="380" y2="115" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
          <line x1="373" y1="106" x2="389" y2="117" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="57" y1="104" x2="57" y2="128" stroke="#ff1744" stroke-width="4.2" stroke-linecap="round"/>
        </g>
        <rect x="47" y="124" width="14" height="9" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
      `;
    },
  },

  /* 6. 赛博激光 (hw-cyber) —— 多面体隐身折线概念超跑 */
  'hw-cyber': {
    rearWheel: { x: 116, y: 144, r: 29 },
    frontWheel: { x: 330, y: 144, r: 29 },
    exhaust: { x: 52, y: 128 },
    engine: { x: 204, y: 92 },
    spoilerMount: { x: 72, y: 94 },
    underGlow: { x1: 76, x2: 376, y: 152, forceNeon: '#ff2bd6' },
    drawBody(u, p) {
      return `
        <!-- 碳纤赛博装甲底盘 -->
        <polygon points="46,136 76,150 380,150 412,136 394,125 54,125" fill="url(#${u}-carbon)" stroke="#ff2bd6" stroke-width="1.3"/>
        <!-- 折纸多面体楔形主车身 -->
        <path d="M 50 132 L 70 95 L 182 68 L 268 68 L 408 124 L 398 140 L 364 144
                 A 33 33 0 0 0 295 144 L 151 144 A 33 33 0 0 0 80 144 L 52 138 Z"
              fill="url(#${u}-paint)" stroke="#35d6ff" stroke-width="1.5" stroke-linejoin="bevel"/>
        <!-- 折面明暗切割层与碳纤侧进气舱 -->
        <polygon points="70,95 182,68 268,68 346,100 154,104" fill="url(#${u}-spec)" opacity="0.9"/>
        <polygon points="152,115 302,111 330,128 146,133" fill="url(#${u}-carbon)" stroke="${p.accent}" stroke-width="1.2"/>
        <!-- 剪刀门装甲缝线 -->
        <polyline points="178,98 168,120 176,141" fill="none" stroke="#050811" stroke-width="1.6"/>
        <polyline points="282,98 296,120 284,141" fill="none" stroke="#050811" stroke-width="1.6"/>
        <!-- 合成激光装甲窗与斜切高光 -->
        <polygon points="184,73 264,73 318,98 162,98" fill="url(#${u}-glass)" stroke="#ff2bd6" stroke-width="1.5"/>
        ${glassSheen('194,74 214,74 190,97 172,97', '222,74 234,74 210,97 198,97')}
        <!-- 贯穿式霓虹激光灯带 + 等离子推进器 -->
        ${headlightBeam(400, 124)}
        <g filter="url(#${u}-led-glow)">
          <polyline points="52,113 144,103 318,103 404,124" fill="none" stroke="#ff2bd6" stroke-width="3.6"/>
          <polyline points="52,113 144,103 318,103 404,124" fill="none" stroke="#ffffff" stroke-width="1.3"/>
          <line x1="176" y1="122" x2="278" y2="120" stroke="#35d6ff" stroke-width="2.4"/>
        </g>
        <polygon points="44,119 62,117 62,135 44,133" fill="#090d1a" stroke="#35d6ff" stroke-width="1.8" filter="url(#${u}-led-glow)"/>
      `;
    },
  },

  /* 7. 传奇方程式 (f1-apex) —— 开放式车轮空气动力学巅峰 */
  'f1-apex': {
    rearWheel: { x: 112, y: 142, r: 31 },
    frontWheel: { x: 336, y: 142, r: 30 },
    exhaust: { x: 50, y: 126 },
    engine: { x: 186, y: 92 },
    spoilerMount: { x: 66, y: 88 },
    underGlow: { x1: 88, x2: 366, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维文丘里底板与破风端板 -->
        <path d="M 56 143 L 356 143 L 366 135 L 62 135 Z" fill="url(#${u}-carbon)" stroke="#475569" stroke-width="1.2"/>
        <!-- 高耸进气道 + 鲨鱼鳍 + 下垂空气动力学鼻锥 -->
        <path d="M 62 134 L 68 110 L 138 104 L 176 68 L 206 68 L 216 95 L 268 101 L 386 121 L 412 130 L 410 136
                 L 292 136 L 278 138 L 146 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.5)" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 138 104 L 176 68 L 206 68 L 216 95 L 386 121 L 142 118 Z" fill="url(#${u}-spec)" opacity="0.85"/>
        <!-- 下切雕塑侧箱风道与散热百叶 -->
        <g class="car-livery">
          <path d="M 150 113 C 190 107, 242 109, 288 122 L 278 137 L 146 137 Z" fill="url(#${u}-carbon)" stroke="${p.trim}" stroke-width="1.4"/>
          <path d="M 140 105 L 182 70 L 196 70 L 166 105 Z" fill="${p.accent}"/>
          <path d="M 266 107 L 396 126 L 390 131 L 264 114 Z" fill="${p.trim}"/>
        </g>
        <g stroke="#334155" stroke-width="1.6">
          <line x1="176" y1="116" x2="182" y2="122"/><line x1="184" y1="116" x2="190" y2="122"/><line x1="192" y1="116" x2="198" y2="122"/>
        </g>
        <!-- 碳纤维双叉臂推杆悬挂 -->
        <g stroke="#1e293b" stroke-width="2.6" stroke-linecap="round">
          <line x1="296" y1="119" x2="336" y2="138"/><line x1="296" y1="132" x2="336" y2="144"/>
          <line x1="146" y1="117" x2="112" y2="138"/><line x1="146" y1="132" x2="112" y2="144"/>
        </g>
        <!-- 车手头盔与钛合金 Halo 拱架 -->
        <circle cx="226" cy="93" r="9.5" fill="${p.trim}" stroke="#ffffff" stroke-width="1.4"/>
        <path d="M 228 89 L 236 91 L 235 96 L 227 95 Z" fill="url(#${u}-glass)"/>
        <path d="M 206 95 C 222 79, 246 81, 266 101 M 238 85 L 244 99" fill="none" stroke="url(#${u}-chrome)" stroke-width="3.6" stroke-linecap="round"/>
        <!-- 三层碳纤维前定风翼 -->
        <path d="M 366 131 L 420 127 L 422 142 L 364 142 Z" fill="url(#${u}-carbon)" stroke="${p.trim}" stroke-width="1.4"/>
        <line x1="370" y1="136.5" x2="418" y2="134.5" stroke="${p.accent}" stroke-width="2"/>
        <!-- FIA 尾部高频 LED 雨灯 + 中置涡轮排气管 -->
        <g filter="url(#${u}-led-glow)">
          <rect x="52" y="128" width="6" height="10" rx="1.5" fill="#ff1744"/>
          <circle cx="414" cy="131" r="2" fill="#38bdf8"/>
        </g>
        <rect x="46" y="119" width="18" height="7.5" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <text x="312" y="122" font-size="12.5" font-weight="900" font-style="italic" fill="#ffffff" font-family="Arial Black, system-ui">1</text>
      `;
    },
  },

  /* 8. 黄金暴龙 (hw-dragon) —— 50 关终极传奇装甲神兽 */
  'hw-dragon': {
    rearWheel: { x: 116, y: 144, r: 31 },
    frontWheel: { x: 332, y: 144, r: 28 },
    exhaust: { x: 52, y: 128 },
    engine: { x: 248, y: 88 },
    spoilerMount: { x: 76, y: 90 },
    underGlow: { x1: 82, x2: 370, y: 152, forceNeon: '#ffd54a' },
    drawBody(u, p) {
      return `
        <!-- 碳纤黑金龙爪底盘与后扩散刺 -->
        <path d="M 48 138 L 78 150 L 374 150 L 402 138 L 388 125 L 56 125 Z" fill="url(#${u}-carbon)" stroke="#ffd54a" stroke-width="1.4"/>
        <!-- 黄金电镀龙鳞背脊棘刺 -->
        <path d="M 94 92 L 110 70 L 122 87 L 144 62 L 158 81 L 180 54 L 196 75 L 220 52 L 236 75 Z"
              fill="url(#${u}-gold-chrome)" stroke="#fffbeb" stroke-width="1.3" filter="url(#${u}-chrome-shadow)"/>
        <!-- 暴龙重装流线车身 + 巨颚獠牙前鼻 -->
        <path d="M 54 134 L 66 93 L 144 83 L 194 67 L 268 71 L 324 91 L 400 104 L 380 118 L 406 126 L 388 140 L 364 144
                 A 32 32 0 0 0 296 144 L 152 144 A 35 35 0 0 0 80 144 L 54 138 Z"
              fill="url(#${u}-paint)" stroke="#fff3b0" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M 66 93 L 194 67 L 268 71 L 396 104 L 380 118 L 58 118 Z" fill="url(#${u}-spec)" opacity="0.9"/>
        <!-- 龙鳃导流风道 + 装甲门缝线 + 黄金电镀龙翼侧甲 -->
        <path d="M 182 94 L 174 122 L 182 140 M 280 94 L 288 120 L 278 140" fill="none" stroke="rgba(10,6,0,0.75)" stroke-width="1.5"/>
        <g class="car-livery" filter="url(#${u}-chrome-shadow)">
          <path d="M 148 118 L 246 96 L 232 112 L 294 104 L 262 122 L 314 118 L 254 134 L 146 132 Z"
                fill="url(#${u}-gold-chrome)" stroke="#ffffff" stroke-width="1"/>
        </g>
        <!-- 龙晶座舱玻璃与斜切高光 -->
        <path d="M 196 72 L 264 75 L 302 94 L 174 94 Z" fill="url(#${u}-glass)" stroke="#fde047" stroke-width="1.5"/>
        ${glassSheen('206,73 226,74 202,93 184,93', '234,74 244,75 220,93 210,93')}
        <!-- 暴龙激光竖瞳 + 镀铬利齿 + 龙息双排气管 -->
        ${headlightBeam(396, 108)}
        <g filter="url(#${u}-led-glow)">
          <polygon points="354,99 380,104 364,112" fill="#ff1744" stroke="#fde047" stroke-width="1.1"/>
          <polygon points="360,101 375,104 365,109" fill="#ffffff"/>
          <path d="M 55 102 L 72 99 L 68 112 L 54 112 Z" fill="#ff1744"/>
        </g>
        <polygon points="376,116 382,126 388,117 394,127 400,118" fill="url(#${u}-chrome)" stroke="#78350f" stroke-width="1"/>
        <path d="M 42 119 L 64 117 L 64 137 L 42 135 Z" fill="url(#${u}-gold-chrome)" stroke="#ffffff" stroke-width="1.2"/>
      `;
    },
  },
};

/* Ferrari F80 新增车暂无专属 2D 蓝图，借用 FXX K 红色法拉利蓝图（palette 上色） */
CAR_BLUEPRINTS['ferrari-f80'] = CAR_BLUEPRINTS['hw-cyber'];
/* 新增 10 辆暂借通用蓝图（palette 上色） */
CAR_BLUEPRINTS['toyota-ae86'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['vw-idr'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mercedes-silver-lightning'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['vencer-sarthe'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lamborghini-temerario'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['byd-yangwang-u9'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lamborghini-temerario-gt3'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lamborghini-countach-lpi'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['apollo-ie'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['pininfarina-battista'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['nissan-gtr-r35'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ferrari-499p'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['rimac-nevera-r'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ford-mustang-rtr'] = CAR_BLUEPRINTS['hw-cyber'];

/* 原厂涂装（2D）：按车型 palette 主色生成金属渐变，近似该车出厂漆面 */
function shadeHex(hex, f) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (Number.isNaN(n)) return '#64748b';
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return `#${[16, 8, 0].map((s) => ch((n >> s) & 255).toString(16).padStart(2, '0')).join('')}`;
}
function factoryPaint(model) {
  const base = model?.palette?.[0] || '#64748b';
  const accent = model?.palette?.[1] || '#38bdf8';
  return {
    stops: [shadeHex(base, 0.55), shadeHex(base, 0.18), base, shadeHex(base, -0.45), shadeHex(base, -0.75)],
    spec: 'rgba(255,255,255,0.42)',
    accent,
    trim: accent,
    caliper: '#ef4444',
    glow: base,
  };
}

export class Car {
  /**
   * @param {HTMLElement} container 放置 SVG 的容器
   * @param {object} config { car, paint, spoiler, wheels, flame }
   */
  constructor(container, config = {}) {
    this.container = container;
    this.config = {
      car: config.car || 'hw-twinflame',
      paint: config.paint || 'flame-orange',
      spoiler: config.spoiler || 'stock',
      wheels: config.wheels || 'five-spoke',
      flame: config.flame || 'blue',
    };
    this.uid = `car${++UID}`;
    this.susp = new Spring(0, { stiffness: 260, damping: 16 });
    this.pitch = new Spring(0, { stiffness: 170, damping: 13 });
    this.tilt = new Spring(0, { stiffness: 130, damping: 11 });
    this.squash = new Spring(1, { stiffness: 250, damping: 15 });
    this.boostTimer = 0;
    this.reachMode = false;
    this.beatPulse = 0;
    this.spin = 0;
    this.time = 0;
    this.stageEl = null;
    this.motionPhase = 'idle'; // idle | entering | racing | exiting
    this.phaseTime = 0;
    this.phaseDuration = 1;
    this.enterStartX = 0;
    this.exitStartX = 0;
    this.exitEndX = 0;
    this.trackX = 0;
    this.prevTrackX = 0;
    this.paceTime = 0;
    this.pacePhase = 0;
    this.surgeSpring = new Spring(0, { stiffness: 65, damping: 10 });
    this._build();
  }

  setConfig(config = {}) {
    let rebuild = false;
    for (const k of ['car', 'paint', 'spoiler', 'wheels', 'flame']) {
      if (config[k] && config[k] !== this.config[k]) {
        this.config[k] = config[k];
        rebuild = true;
      }
    }
    if (rebuild) this._build();
  }

  setCar(id) { this.setConfig({ car: id }); }
  setPaint(id) { this.setConfig({ paint: id }); }
  setSpoiler(id) { this.setConfig({ spoiler: id }); }
  setWheels(id) { this.setConfig({ wheels: id }); }
  setFlame(id) { this.setConfig({ flame: id }); }

  setReach(on) {
    this.reachMode = !!on;
  }

  pulseBeat(strength = 1) {
    this.beatPulse = Math.max(this.beatPulse, strength);
    this.susp.impulse(-38 * strength);
    this.squash.set(1 + 0.045 * strength);
  }

  /**
   * 将当前车模的引擎舱与排气管 SVG 坐标精确换算为舞台像素坐标（供 NOS 合体与尾焰粒子对齐）
   */
  getStageAnchors(stageEl) {
    if (!this.svg || !stageEl) return null;
    const sr = stageEl.getBoundingClientRect();
    const cr = this.svg.getBoundingClientRect();
    const bp = this.blueprint || CAR_BLUEPRINTS['hw-twinflame'];
    const mapPt = (pt) => ({
      x: cr.left - sr.left + ((pt.x - CAR_VIEWBOX.x) / CAR_VIEWBOX.w) * cr.width,
      y: cr.top - sr.top + ((pt.y - CAR_VIEWBOX.y) / CAR_VIEWBOX.h) * cr.height,
    });
    const roofX = bp.roof?.x ?? (((bp.rearWheel?.x ?? 118) + (bp.frontWheel?.x ?? 332)) * 0.5 + 18);
    const roofY = bp.roof?.y ?? 76;
    return {
      engine: mapPt(bp.engine || { x: 310, y: 92 }),
      roof: mapPt({ x: roofX, y: roofY }),
      exhaust: mapPt(bp.exhaust || { x: 56, y: 132 }),
    };
  }

  /**
   * 获取各改装部位在容器内的精确像素锚点（供车库换装扫描高光与脉冲光圈定位）
   */
  getPartAnchors(containerEl) {
    if (!this.svg || !containerEl) return null;
    const sr = containerEl.getBoundingClientRect();
    const cr = this.svg.getBoundingClientRect();
    const bp = this.blueprint || CAR_BLUEPRINTS['hw-twinflame'];
    const mapPt = (pt) => ({
      x: cr.left - sr.left + ((pt.x - CAR_VIEWBOX.x) / CAR_VIEWBOX.w) * cr.width,
      y: cr.top - sr.top + ((pt.y - CAR_VIEWBOX.y) / CAR_VIEWBOX.h) * cr.height,
    });
    const rearW = bp.rearWheel || { x: 118, y: 144, r: 30 };
    const frontW = bp.frontWheel || { x: 332, y: 144, r: 27 };
    const sp = bp.spoilerMount || { x: 80, y: 96 };
    const ex = bp.exhaust || { x: 56, y: 132 };
    return {
      body: mapPt({ x: (rearW.x + frontW.x) * 0.5, y: 108 }),
      spoiler: mapPt({ x: sp.x - 10, y: sp.y - 12 }),
      rearWheel: mapPt(rearW),
      frontWheel: mapPt(frontW),
      exhaust: mapPt({ x: ex.x - 20, y: ex.y }),
      scale: cr.width / CAR_VIEWBOX.w,
    };
  }

  /* -------------------------------------------------------------- */
  /* 模块化分层 SVG 构建                                             */
  /* -------------------------------------------------------------- */

  _build() {
    if (!this.container) return;
    this.container.style.overflow = 'visible';

    const model = CARS.find((c) => c.id === this.config.car) || CARS[0];
    const bp = CAR_BLUEPRINTS[model.id] || CAR_BLUEPRINTS['hw-twinflame'];
    this.blueprint = bp;

    const paint = this.config.paint === 'factory'
      ? factoryPaint(model)
      : PAINT_COLORS[this.config.paint] || PAINT_COLORS['flame-orange'];
    const flame = FLAME_COLORS[this.config.flame] || FLAME_COLORS.blue;
    const u = this.uid;

    const paintStops = paint.stops
      .map((c, i) => `<stop offset="${((i / Math.max(1, paint.stops.length - 1)) * 100).toFixed(1)}%" stop-color="${c}"/>`)
      .join('');

    const flameStops = flame.outer
      .map((c, i) => `<stop offset="${((i / Math.max(1, flame.outer.length - 1)) * 100).toFixed(1)}%" stop-color="${c}"/>`)
      .join('');

    const underColor = bp.underGlow.forceNeon
      || (this.config.wheels === 'neon-disc' ? '#ff2bd6'
        : this.config.wheels === 'plasma-reactor' ? '#35d6ff'
          : paint.glow);

    const { x: vx, y: vy, w: vw, h: vh } = CAR_VIEWBOX;

    this.container.innerHTML = `
<svg class="car-svg" viewBox="${vx} ${vy} ${vw} ${vh}" overflow="visible" style="overflow:visible" xmlns="http://www.w3.org/2000/svg" aria-label="${model.name}">
  <defs>
    <!-- 金属车漆多阶线性渐变 -->
    <linearGradient id="${u}-paint" x1="0.12" y1="0" x2="0.22" y2="1">
      ${paintStops}
    </linearGradient>
    <!-- 清漆曲面径向高光层 -->
    <radialGradient id="${u}-spec" cx="0.56" cy="0.16" r="0.62">
      <stop offset="0%" stop-color="${paint.spec}"/>
      <stop offset="55%" stop-color="rgba(255,255,255,0.08)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </radialGradient>
    <!-- 碳纤维斜纹编织图案 -->
    <pattern id="${u}-carbon" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
      <rect width="6" height="6" fill="#090d16"/>
      <rect x="0" y="0" width="3" height="3" fill="#1e293b"/>
      <rect x="3" y="3" width="3" height="3" fill="#172033"/>
      <line x1="0" y1="0" x2="6" y2="0" stroke="rgba(255,255,255,0.07)" stroke-width="0.6"/>
    </pattern>
    <!-- 高对比天际线镀铬渐变 -->
    <linearGradient id="${u}-chrome" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="36%" stop-color="#dbeafe"/>
      <stop offset="50%" stop-color="#334155"/>
      <stop offset="82%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
    <!-- 黄金电镀渐变 -->
    <linearGradient id="${u}-gold-chrome" x1="0" y1="0" x2="0.18" y2="1">
      <stop offset="0%" stop-color="#fffbeb"/>
      <stop offset="34%" stop-color="#ffd54a"/>
      <stop offset="52%" stop-color="#92400e"/>
      <stop offset="84%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#78350f"/>
    </linearGradient>
    <!-- 制动盘拉丝钢径向渐变 -->
    <radialGradient id="${u}-rotor">
      <stop offset="30%" stop-color="#1e293b"/>
      <stop offset="55%" stop-color="#94a3b8"/>
      <stop offset="82%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#475569"/>
    </radialGradient>
    <!-- 防炫目镀膜座舱玻璃渐变 -->
    <linearGradient id="${u}-glass" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0%" stop-color="#e0faff" stop-opacity="0.96"/>
      <stop offset="42%" stop-color="#0ea5e9" stop-opacity="0.84"/>
      <stop offset="100%" stop-color="#061124" stop-opacity="0.97"/>
    </linearGradient>
    <!-- 车头大灯投射光束渐变 -->
    <linearGradient id="beam-grad" x1="0" y1="0.5" x2="1" y2="0.5">
      <stop offset="0%" stop-color="#e0faff" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </linearGradient>
    <!-- 地面多层环境遮蔽接触阴影渐变 -->
    <radialGradient id="${u}-ao">
      <stop offset="0%" stop-color="rgba(0,0,0,0.88)"/>
      <stop offset="56%" stop-color="rgba(0,0,0,0.52)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </radialGradient>
    <!-- 路面霓虹反光倒影渐变 -->
    <linearGradient id="${u}-road-reflect" x1="0" y1="0.5" x2="1" y2="0.5">
      <stop offset="0%" stop-color="transparent"/>
      <stop offset="22%" stop-color="${underColor}" stop-opacity="0.72"/>
      <stop offset="52%" stop-color="${paint.glow || '#38bdf8'}" stop-opacity="0.88"/>
      <stop offset="80%" stop-color="#ff2bd6" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="transparent"/>
    </linearGradient>
    <!-- 氮气尾焰水平能量渐变 -->
    <linearGradient id="${u}-flame" x1="1" y1="0.5" x2="0" y2="0.5">
      ${flameStops}
    </linearGradient>
    <!-- 宽域 userSpaceOnUse LED 与尾焰发光滤镜（彻底杜绝滤镜边界裁剪） -->
    <filter id="${u}-led-glow" filterUnits="userSpaceOnUse" x="-40" y="-10" width="520" height="210">
      <feGaussianBlur stdDeviation="3.8" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="${u}-flame-glow" filterUnits="userSpaceOnUse" x="-340" y="20" width="440" height="190">
      <feGaussianBlur stdDeviation="5.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="${u}-chrome-shadow" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="2" stdDeviation="1.4" flood-color="#000000" flood-opacity="0.58"/>
    </filter>
  </defs>

  <!-- ==================== LAYER 0: 多层地面接触阴影与霓虹底盘漫反射 ==================== -->
  <ellipse class="car-contact-shadow" cx="228" cy="176" rx="184" ry="16" fill="url(#${u}-ao)" style="transform-origin:228px 176px"/>
  <ellipse cx="${bp.rearWheel.x}" cy="${bp.rearWheel.y + bp.rearWheel.r + 1}" rx="34" ry="5.5" fill="rgba(0,0,0,0.78)"/>
  <ellipse cx="${bp.frontWheel.x}" cy="${bp.frontWheel.y + bp.frontWheel.r + 1}" rx="32" ry="5.5" fill="rgba(0,0,0,0.78)"/>
  <ellipse class="car-underglow" cx="226" cy="171" rx="146" ry="7.5" fill="${underColor}" opacity="0.4" filter="url(#${u}-led-glow)"/>
  <ellipse class="car-road-reflection" cx="224" cy="184" rx="166" ry="9.5" fill="url(#${u}-road-reflect)" opacity="0.2" filter="url(#${u}-led-glow)" style="transform-origin:224px 184px"/>

  <!-- 整体侧倾旋转层 -->
  <g class="car-tilt" style="transform-origin:224px 136px">

    <!-- ==================== LAYER 1: 零裁剪高能氮气尾焰与动态等离子粒子层 ==================== -->
    ${this._flameLayer(bp.exhaust.x, bp.exhaust.y, flame, u)}

    <!-- ==================== LAYER 2: 独立车身、碳纤维空气套件、尾翼与涂装层 ==================== -->
    <g class="car-body" style="transform-origin:220px 140px">
      <g class="car-spoiler">
        ${this._spoiler(bp.spoilerMount.x, bp.spoilerMount.y, paint, u)}
      </g>
      ${bp.drawBody(u, paint)}
      <line x1="${bp.underGlow.x1}" y1="${bp.underGlow.y}" x2="${bp.underGlow.x2}" y2="${bp.underGlow.y}"
            stroke="${underColor}" stroke-width="2.8" stroke-linecap="round" opacity="0.92" filter="url(#${u}-led-glow)"/>
    </g>

    <!-- ==================== LAYER 3: 独立高精度制动盘、静止卡钳与旋转轮毂外胎系统 ==================== -->
    <g class="car-wheels">
      ${this._wheelAssembly(bp.rearWheel.x, bp.rearWheel.y, bp.rearWheel.r, false, paint, u)}
      ${this._wheelAssembly(bp.frontWheel.x, bp.frontWheel.y, bp.frontWheel.r, true, paint, u)}
    </g>

  </g>
</svg>`;

    this.svg = this.container.querySelector('svg');
    this.bodyEl = this.svg.querySelector('.car-body');
    this.tiltEl = this.svg.querySelector('.car-tilt');
    this.flameEl = this.svg.querySelector('.car-flame');
    this.flameParticles = Array.from(this.svg.querySelectorAll('.flame-spark'));
    this.contactShadowEl = this.svg.querySelector('.car-contact-shadow');
    this.roadReflectionEl = this.svg.querySelector('.car-road-reflection');
    this.underglowEl = this.svg.querySelector('.car-underglow');
    this.suspEls = Array.from(this.svg.querySelectorAll('.wheel-strut'));
    this.wheelEls = Array.from(this.svg.querySelectorAll('.wheel-spin'));
    this.wheelSpokeEls = Array.from(this.svg.querySelectorAll('.wheel-spokes'));
    this.wheelBlurEls = Array.from(this.svg.querySelectorAll('.wheel-blur'));
  }

  /* -------------------------------------------------------------- */
  /* 4 款氮气尾焰改装件（含马赫激波环与实时流动等离子粒子）            */
  /* -------------------------------------------------------------- */

  _flameLayer(ex, ey, flame, u) {
    const L = flame.len;
    let shockRings = '';
    for (let i = 0; i < flame.rings; i++) {
      const rx = ex - 18 - i * 24;
      shockRings += `<ellipse cx="${rx}" cy="${ey}" rx="4.5" ry="${11 - i * 2}" fill="none" stroke="${flame.diamond}" stroke-width="1.8" opacity="0.82"/>`;
    }

    let sparks = '';
    for (let i = 0; i < 6; i++) {
      const sy = ey + (i % 2 === 0 ? -1 : 1) * (2 + (i * 2.1) % 8);
      const r = 1.6 + (i % 3) * 0.9;
      const col = i % 2 === 0 ? '#ffffff' : flame.spark;
      sparks += `<circle class="flame-spark" data-idx="${i}" cx="${ex - 16 - i * 15}" cy="${sy.toFixed(1)}" r="${r}" fill="${col}" opacity="0.9"/>`;
    }

    return `
      <g class="car-flame" style="transform-origin:${ex}px ${ey}px" filter="url(#${u}-flame-glow)">
        <!-- 外层超音速等离子火舌 -->
        <path d="M ${ex} ${ey - 12}
                 C ${ex - L * 0.34} ${ey - 22}, ${ex - L * 0.78} ${ey - 11}, ${ex - L} ${ey}
                 C ${ex - L * 0.78} ${ey + 11}, ${ex - L * 0.34} ${ey + 22}, ${ex} ${ey + 12} Z"
              fill="url(#${u}-flame)" opacity="0.95"/>
        <!-- 次外层高热激波流束 -->
        <path d="M ${ex} ${ey - 8}
                 C ${ex - L * 0.28} ${ey - 13}, ${ex - L * 0.65} ${ey - 6}, ${ex - L * 0.82} ${ey}
                 C ${ex - L * 0.65} ${ey + 6}, ${ex - L * 0.28} ${ey + 13}, ${ex} ${ey + 8} Z"
              fill="url(#${u}-flame)" opacity="0.9"/>
        <!-- 白炽高温喷口核心 -->
        <path d="M ${ex} ${ey - 5.2} L ${ex - L * 0.56} ${ey} L ${ex} ${ey + 5.2} Z"
              fill="${flame.core}" opacity="0.96"/>
        <!-- 马赫激波晶格与音爆环 -->
        <polygon points="${ex - 14},${ey} ${ex - 23},${ey - 4.4} ${ex - 32},${ey} ${ex - 23},${ey + 4.4}" fill="${flame.diamond}" opacity="0.92"/>
        <polygon points="${ex - 35},${ey} ${ex - 43},${ey - 3.3} ${ex - 51},${ey} ${ex - 43},${ey + 3.3}" fill="#ffffff" opacity="0.88"/>
        <polygon points="${ex - 54},${ey} ${ex - 60},${ey - 2.3} ${ex - 66},${ey} ${ex - 60},${ey + 2.3}" fill="${flame.diamond}" opacity="0.8"/>
        ${shockRings}
        <!-- 动态尾流等离子火星粒子 -->
        <g class="flame-particles">${sparks}</g>
      </g>`;
  }

  /* -------------------------------------------------------------- */
  /* 独立高精度轮毂与制动总成（卡钳/刹车盘静止，外胎纹路+多层轮辐旋转） */
  /* -------------------------------------------------------------- */

  _wheelAssembly(x, y, r, isFront, paint, u) {
    const rimR = Math.round(r * 0.71);
    const tireMidR = ((r + rimR) / 2).toFixed(1);
    const tireThick = (r - rimR).toFixed(1);
    const rotorR = (rimR * 0.78).toFixed(1);

    // 打孔划线通风制动盘孔位
    let drillHoles = '';
    for (let i = 0; i < 6; i++) {
      const a = i * 60;
      drillHoles += `
        <g transform="rotate(${a})">
          <line x1="0" y1="${-rimR * 0.42}" x2="0" y2="${-rimR * 0.72}" stroke="#1e293b" stroke-width="1.3" stroke-linecap="round"/>
          <circle cx="3.2" cy="${(-rimR * 0.56).toFixed(1)}" r="1" fill="#0f172a"/>
        </g>`;
    }

    // 刹车卡钳安装角：前轮靠后侧（155°）、后轮靠前侧（25°），模拟中置重心布局，且严格在 .wheel-spin 之外保持静止！
    const caliperAngle = isFront ? 152 : 28;
    const cr = Number(rotorR);
    const caliperCol = (this.config.car === 'nio-ep9' && this.config.paint === 'nio-blue')
      ? '#64748b'
      : this.config.car === 'koenigsegg-jesko-attack'
        ? '#4ade80'
        : this.config.car === 'lego-mclaren-senna-gtr'
          ? '#facc15'
          : this.config.car === 'tesla-cybertruck'
            ? '#38bdf8'
            : (this.config.car === 'pagani-zonda-r' || this.config.car === 'lego-ferrari-fxxk')
              ? '#dc2626'
              : paint.caliper;

    // 11 款多层立体轮辐结构（NIO EP9 默认双 Y 花瓣轮，Pagani Zonda R 默认十辐分叉锻造金轮，Jesko Attack 默认碳纤星形轮）
    const effectiveWheels = (this.config.car === 'nio-ep9' && this.config.wheels === 'five-spoke')
      ? 'nio-petal'
      : (this.config.car === 'pagani-zonda-r' && this.config.wheels === 'five-spoke')
        ? 'bbs-gold'
        : ((this.config.car === 'koenigsegg-jesko-attack' || this.config.car === 'tesla-cybertruck') && this.config.wheels === 'five-spoke')
          ? 'carbon-star'
          : this.config.wheels;
    const tireStripeCol = this.config.car === 'pagani-zonda-r'
      ? '#facc15'
      : this.config.car === 'koenigsegg-jesko-attack'
        ? '#4ade80'
        : this.config.car === 'lego-ferrari-fxxk'
          ? '#ef4444'
          : this.config.car === 'lego-mclaren-senna-gtr'
            ? '#facc15'
            : this.config.car === 'tesla-cybertruck'
              ? '#94a3b8'
              : paint.trim;
    let spokes = renderExtraWheelSpokes(effectiveWheels, rimR, paint, u) || '';
    if (!spokes) switch (effectiveWheels) {
      case 'bbs-gold': {
        for (let i = 0; i < 10; i++) {
          const a = i * 36;
          spokes += `
            <g transform="rotate(${a})">
              <path d="M 0 -4.5 L -3.6 ${-rimR + 2} M 0 -4.5 L 3.6 ${-rimR + 2}" stroke="#78350f" stroke-width="2.6" stroke-linecap="round"/>
              <path d="M 0 -4.5 L -3.4 ${-rimR + 2.2} M 0 -4.5 L 3.4 ${-rimR + 2.2}" stroke="#ffd54a" stroke-width="1.5" stroke-linecap="round"/>
            </g>`;
        }
        spokes += `
          <circle r="${rimR}" fill="none" stroke="#e2e8f0" stroke-width="2.4"/>
          <circle r="${rimR - 1.8}" fill="none" stroke="#ffd54a" stroke-width="1.2"/>
          <circle r="6.2" fill="#991b1b" stroke="#ffd54a" stroke-width="1.6"/>
          <circle r="2.2" fill="#fffbeb"/>`;
        break;
      }
      case 'flame-blade': {
        for (let i = 0; i < 5; i++) {
          spokes += `
            <g transform="rotate(${i * 72})">
              <path d="M -1 -5 C 8 -8, 13 -14, 11 ${-rimR + 1.5} C 5 ${-rimR + 3}, 1 -13, -3.5 -5.5 Z"
                    fill="#9a3412" stroke="#431407" stroke-width="0.9"/>
              <path d="M 0 -5.5 C 7 -8.5, 11.5 -14, 9.8 ${-rimR + 2.2} C 5.2 ${-rimR + 3.2}, 2 -12.5, -2 -5.5 Z"
                    fill="#ff7a18" stroke="#fde047" stroke-width="0.7"/>
            </g>`;
        }
        spokes += `
          <circle r="${rimR}" fill="none" stroke="#ff7a18" stroke-width="2.3"/>
          <circle r="6" fill="#0f172a" stroke="#fde047" stroke-width="1.6"/>
          <circle r="2.2" fill="#ff7a18"/>`;
        break;
      }
      case 'neon-disc': {
        // 半透明烟熏碳纤涡扇罩，既展现未来封闭涡扇质感，又隐约透出内部静止发光卡钳
        let fins = '';
        for (let i = 0; i < 8; i++) {
          fins += `<line x1="0" y1="${-rimR + 2}" x2="3" y2="${-rimR + 7}" transform="rotate(${i * 45})" stroke="#35d6ff" stroke-width="1.5"/>`;
        }
        spokes = `
          <circle r="${rimR - 1}" fill="#090718" fill-opacity="0.62"/>
          ${fins}
          <circle r="${rimR}" fill="none" stroke="#ff2bd6" stroke-width="2.5"/>
          <circle r="${(rimR * 0.58).toFixed(1)}" fill="none" stroke="#35d6ff" stroke-width="1.8" stroke-dasharray="7 4"/>
          <circle r="5.8" fill="#ff2bd6" stroke="#ffffff" stroke-width="1.1"/>`;
        break;
      }
      default: {
        // five-spoke 双层切削五辐竞速轮
        for (let i = 0; i < 5; i++) {
          spokes += `
            <g transform="rotate(${i * 72})">
              <polygon points="-3.6,-5 3.6,-5 5.2,${-rimR + 1.5} -5.2,${-rimR + 1.5}" fill="#334155"/>
              <polygon points="-2.4,-5.5 0.4,-5.5 3.4,${-rimR + 2} 0.8,${-rimR + 2}" fill="#f8fafc"/>
              <polygon points="-0.4,-5.5 2.4,-5.5 -0.8,${-rimR + 2} -3.4,${-rimR + 2}" fill="#cbd5e1"/>
            </g>`;
        }
        spokes += `
          <circle r="${rimR}" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>
          <circle r="6" fill="#0f172a" stroke="#cbd5e1" stroke-width="1.5"/>
          <circle r="2" fill="${paint.caliper}"/>`;
      }
    }

    return `
      <g class="wheel-unit" transform="translate(${x} ${y})">
        <!-- 轮拱深色内衬背景 -->
        <circle r="${r + 2}" fill="#050811"/>
        <!-- 静止悬挂减震器（随车身小幅压缩，不旋转） -->
        <g class="wheel-strut">
          <line x1="0" y1="${(-r * 0.9).toFixed(1)}" x2="0" y2="0" stroke="#334155" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M -3.5 ${(-r * 0.76).toFixed(1)} L 3.5 ${(-r * 0.66).toFixed(1)} L -3.5 ${(-r * 0.56).toFixed(1)} L 3.5 ${(-r * 0.46).toFixed(1)}"
                fill="none" stroke="${paint.caliper}" stroke-width="1.6" stroke-linejoin="round"/>
        </g>
        <!-- 静止内部制动刹车盘 + 彩色六活塞刹车卡钳（行驶时保持静止！） -->
        <g class="wheel-brake-static">
          <circle r="${rotorR}" fill="url(#${u}-rotor)" stroke="#64748b" stroke-width="1"/>
          ${drillHoles}
          <circle r="${(rimR * 0.34).toFixed(1)}" fill="#1e293b" stroke="#94a3b8" stroke-width="1"/>
          <g transform="rotate(${caliperAngle})">
            <path d="M ${(-cr - 1.5).toFixed(1)} -7.5
                     C ${(-cr - 2.5).toFixed(1)} -2, ${(-cr - 2.5).toFixed(1)} 2, ${(-cr - 1.5).toFixed(1)} 7.5
                     L ${(-cr + 6).toFixed(1)} 5.5 L ${(-cr + 6).toFixed(1)} -5.5 Z"
                  fill="${caliperCol}" stroke="#ffffff" stroke-width="0.9" stroke-linejoin="round"/>
            <line x1="${(-cr + 1.5).toFixed(1)}" y1="-4" x2="${(-cr + 1.5).toFixed(1)}" y2="4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
          </g>
        </g>
        <!-- 旋转层：镂空环形外胎 + 胎壁防滑纹路/竞速涂装线 + 多层轮辐 -->
        <g class="wheel-spin" style="transform-origin:0px 0px">
          <!-- 镂空环形橡胶外胎（不遮挡内部刹车盘与卡钳） -->
          <circle r="${tireMidR}" fill="none" stroke="#141923" stroke-width="${tireThick}"/>
          <!-- 外胎胎肩热熔块纹路 -->
          <circle r="${(r - 1.2).toFixed(1)}" fill="none" stroke="#283244" stroke-width="2.2" stroke-dasharray="5 4"/>
          <circle r="${r}" fill="none" stroke="#070a10" stroke-width="1.4"/>
          <!-- 胎壁风火轮竞速彩条与字标弧线 -->
          <circle r="${(r - 3.6).toFixed(1)}" fill="none" stroke="${tireStripeCol}" stroke-width="1.1" stroke-dasharray="18 26" opacity="0.82"/>
          <circle r="${(r - 3.6).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="0.9" stroke-dasharray="8 36" stroke-dashoffset="22"/>
          <!-- 多层立体轮辐（6档以上平滑切换为高速旋转光环） -->
          <g class="wheel-spokes">
            ${spokes}
          </g>
        </g>
        <!-- 高速半透明旋转光环（6档以上显著激活，取代离散辐条并呈现极速流光环效果） -->
        <g class="wheel-blur" style="transform-origin:0px 0px" opacity="0">
          <circle r="${(rimR * 0.84).toFixed(1)}" fill="none" stroke="${paint.glow || '#38bdf8'}" stroke-width="${(rimR * 0.34).toFixed(1)}" opacity="0.34"/>
          <circle r="${(rimR * 0.82).toFixed(1)}" fill="none" stroke="rgba(235,248,255,0.68)" stroke-width="${(rimR * 0.22).toFixed(1)}" stroke-dasharray="16 10 8 12"/>
          <circle r="${(rimR * 0.52).toFixed(1)}" fill="none" stroke="${paint.trim}" stroke-width="2.2" stroke-dasharray="12 10" opacity="0.78"/>
          <circle r="${(r - 3.6).toFixed(1)}" fill="none" stroke="${paint.trim}" stroke-width="2" stroke-dasharray="30 16" opacity="0.82"/>
        </g>
      </g>`;
  }

  /* -------------------------------------------------------------- */
  /* 10 款高精度尾翼套件                                             */
  /* -------------------------------------------------------------- */

  _spoiler(mx, my, paint, u) {
    const extra = renderExtraSpoiler(this.config.spoiler, mx, my, paint, u);
    if (extra) return extra;
    switch (this.config.spoiler) {
      case 'gt-wing':
        return `
          <path d="M ${mx + 6} ${my + 8} C ${mx + 1} ${my - 14}, ${mx + 8} ${my - 26}, ${mx + 18} ${my - 23}
                   M ${mx + 26} ${my + 8} C ${mx + 21} ${my - 14}, ${mx + 28} ${my - 26}, ${mx + 36} ${my - 23}"
                fill="none" stroke="#334155" stroke-width="4.2" stroke-linecap="round"/>
          <path d="M ${mx - 16} ${my - 23} L ${mx + 50} ${my - 28} L ${mx + 46} ${my - 17} L ${mx - 12} ${my - 14} Z"
                fill="url(#${u}-carbon)" stroke="${paint.trim}" stroke-width="1.5"/>
          <polygon points="${mx - 18},${my - 27} ${mx - 4},${my - 27} ${mx - 8},${my - 10} ${mx - 22},${my - 10}"
                   fill="${paint.accent}" stroke="#ffffff" stroke-width="1"/>
        `;
      case 'rocket-wing':
        return `
          <path d="M ${mx + 4} ${my + 8} L ${mx - 6} ${my - 26} M ${mx + 28} ${my + 8} L ${mx + 20} ${my - 26}"
                stroke="#1e293b" stroke-width="4.8" stroke-linecap="round"/>
          <path d="M ${mx - 22} ${my - 14} L ${mx + 44} ${my - 20} L ${mx + 40} ${my - 10} L ${mx - 18} ${my - 5} Z"
                fill="#ff7a18" stroke="#ffffff" stroke-width="1.3"/>
          <path d="M ${mx - 26} ${my - 29} L ${mx + 38} ${my - 34} L ${mx + 34} ${my - 24} L ${mx - 22} ${my - 20} Z"
                fill="#1b6fff" stroke="#ffd54a" stroke-width="1.3"/>
          <rect x="${mx - 26}" y="${my - 19}" width="18" height="7.5" rx="3.5" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
          <circle cx="${mx - 26}" cy="${my - 15.2}" r="2.8" fill="#38bdf8" filter="url(#${u}-led-glow)"/>
        `;
      case 'cyber-blade':
        return `
          <polygon points="${mx + 2},${my + 8} ${mx - 12},${my - 22} ${mx + 8},${my - 22} ${mx + 22},${my + 8}"
                   fill="url(#${u}-carbon)" stroke="#35d6ff" stroke-width="1.4"/>
          <path d="M ${mx - 30} ${my - 19} L ${mx + 54} ${my - 32} L ${mx + 46} ${my - 19} L ${mx - 24} ${my - 8} Z"
                fill="#090d1a" stroke="#ff2bd6" stroke-width="2.2" filter="url(#${u}-led-glow)"/>
          <line x1="${mx - 22}" y1="${my - 14}" x2="${mx + 46}" y2="${my - 25}" stroke="#ffffff" stroke-width="1.5"/>
        `;
      default:
        if (this.config.car === 'koenigsegg-jesko-attack') {
          // Koenigsegg Jesko Attack 标志性顶置天鹅颈回旋镖高耸碳纤大尾翼（荧光绿饰边）
          return `
            <g stroke-linecap="round" stroke-linejoin="round">
              <!-- 双顶置天鹅颈碳纤支撑臂 -->
              <path d="M ${mx + 58} ${my - 14} C ${mx + 46} ${my - 32}, ${mx + 22} ${my - 36}, ${mx + 6} ${my - 28}
                       L ${mx + 12} ${my - 22} C ${mx + 26} ${my - 28}, ${mx + 42} ${my - 24}, ${mx + 50} ${my - 10} Z"
                    fill="#181c24" stroke="#64748b" stroke-width="0.95"/>
              <!-- 巨大后掠曲面主翼片 -->
              <path d="M ${mx - 28} ${my - 33}
                       C ${mx - 6} ${my - 35}, ${mx + 18} ${my - 29}, ${mx + 34} ${my - 20}
                       L ${mx + 30} ${my - 13}
                       C ${mx + 14} ${my - 20}, ${mx - 8} ${my - 25}, ${mx - 25} ${my - 24} Z"
                    fill="url(#${u}-carbon)" stroke="#94a3b8" stroke-width="1"/>
              <!-- 回旋镖碳纤端板 + 荧光绿切边 -->
              <path d="M ${mx - 31} ${my - 36} L ${mx + 2} ${my - 31} L ${mx - 4} ${my - 13} L ${mx - 26} ${my - 17} Z"
                    fill="#141820" stroke="#4ade80" stroke-width="1.2"/>
            </g>
          `;
        }
        if (this.config.car === 'lego-mclaren-senna-gtr') {
          // 乐高机械组 42123 迈凯伦塞纳 GTR 高耸蓝黄黑孔梁赛道大尾翼
          return `
            <g stroke-linejoin="round">
              <path d="M ${mx + 4} ${my + 8} L ${mx - 8} ${my - 28} L ${mx + 6} ${my - 28} L ${mx + 16} ${my + 8} Z"
                    fill="#0284c7" stroke="#18181b" stroke-width="1.15"/>
              <circle cx="${mx + 3}" cy="${my - 6}" r="1.4" fill="#09090b"/>
              <circle cx="${mx}" cy="${my - 17}" r="1.4" fill="#09090b"/>
              <path d="M ${mx - 26} ${my - 30} L ${mx + 22} ${my - 26} L ${mx + 20} ${my - 17} L ${mx - 24} ${my - 20} Z"
                    fill="#09090b" stroke="#0ea5e9" stroke-width="1.2"/>
              <path d="M ${mx - 28} ${my - 34} L ${mx - 4} ${my - 31} L ${mx - 6} ${my - 11} L ${mx - 22} ${my - 15} Z"
                    fill="#facc15" stroke="#18181b" stroke-width="1"/>
              <line x1="${mx - 24}" y1="${my - 29}" x2="${mx + 20}" y2="${my - 25}" stroke="#f8fafc" stroke-width="0.9" opacity="0.82"/>
            </g>
          `;
        }
        if (this.config.car === 'tesla-cybertruck') {
          // Cybertruck 原厂无 GT 尾翼，仅贴合货斗尾缘的极简赛博哑黑金属尾唇
          return `
            <path d="M ${mx - 10} ${my - 4} L ${mx + 4} ${my - 8} L ${mx + 5} ${my - 3} L ${mx - 10} ${my + 1} Z"
                  fill="#0f172a" stroke="#64748b" stroke-width="0.85" stroke-linejoin="round"/>
          `;
        }
        if (this.config.car === 'lego-ferrari-fxxk') {
          // 乐高机械组 42212 法拉利 FXX K 红黑拼接分体斜切定风小翼
          return `
            <g stroke-linejoin="round">
              <!-- 带圆孔阶梯式积木立柱 -->
              <path d="M ${mx + 2} ${my + 8} L ${mx - 8} ${my - 22} L ${mx + 4} ${my - 22} L ${mx + 14} ${my + 8} Z"
                    fill="#dc2626" stroke="#18181b" stroke-width="1.15"/>
              <circle cx="${mx + 2}" cy="${my - 6}" r="1.4" fill="#09090b"/>
              <circle cx="${mx - 1}" cy="${my - 15}" r="1.4" fill="#09090b"/>
              <!-- 标志性分体上扬红黑翼板与端板 -->
              <path d="M ${mx - 22} ${my - 25} L ${mx + 20} ${my - 21} L ${mx + 18} ${my - 13} L ${mx - 20} ${my - 16} Z"
                    fill="#18181b" stroke="#ef4444" stroke-width="1.2"/>
              <path d="M ${mx - 24} ${my - 28} L ${mx - 6} ${my - 26} L ${mx - 4} ${my - 9} L ${mx - 18} ${my - 12} Z"
                    fill="#dc2626" stroke="#18181b" stroke-width="1"/>
              <line x1="${mx - 20}" y1="${my - 24}" x2="${mx + 18}" y2="${my - 20}" stroke="#f8fafc" stroke-width="0.9" opacity="0.8"/>
            </g>
          `;
        }
        if (this.config.car === 'pagani-zonda-r') {
          // Pagani Zonda R 标志性高耸后掠式碳纤维 GT 大尾翼（双银色中置立柱 + 曲面大端板）
          return `
            <!-- 双金属银中置支撑立柱 -->
            <g stroke-linecap="round">
              <path d="M ${mx + 2} ${my + 10} L ${mx - 6} ${my - 28} L ${mx - 1} ${my - 28} L ${mx + 9} ${my + 10} Z"
                    fill="#1f242e" stroke="#94a3b8" stroke-width="0.9"/>
              <path d="M ${mx + 12} ${my + 9} L ${mx + 6} ${my - 27} L ${mx + 11} ${my - 27} L ${mx + 18} ${my + 9} Z"
                    fill="url(#${u}-chrome)" stroke="#334155" stroke-width="0.8"/>
            </g>
            <!-- 高位碳纤维双层主翼片 -->
            <path d="M ${mx - 28} ${my - 32} L ${mx + 16} ${my - 30} L ${mx + 14} ${my - 22} L ${mx - 26} ${my - 24} Z"
                  fill="url(#${u}-carbon)" stroke="#64748b" stroke-width="1" stroke-linejoin="round"/>
            <!-- 标志性大面积后掠式曲面碳纤端板 -->
            <path d="M ${mx - 31} ${my - 35}
                     C ${mx - 16} ${my - 33}, ${mx + 4} ${my - 30}, ${mx + 17} ${my - 29}
                     C ${mx + 14} ${my - 14}, ${mx + 8} ${my + 2}, ${mx + 2} ${my + 8}
                     L ${mx - 8} ${my + 5}
                     C ${mx - 14} ${my - 8}, ${mx - 24} ${my - 22}, ${mx - 31} ${my - 35} Z"
                  fill="#171b22" stroke="#64748b" stroke-width="1.05" stroke-linejoin="round"/>
            <path d="M ${mx - 31} ${my - 35}
                     C ${mx - 16} ${my - 33}, ${mx + 4} ${my - 30}, ${mx + 17} ${my - 29}
                     C ${mx + 14} ${my - 14}, ${mx + 8} ${my + 2}, ${mx + 2} ${my + 8}
                     L ${mx - 8} ${my + 5}
                     C ${mx - 14} ${my - 8}, ${mx - 24} ${my - 22}, ${mx - 31} ${my - 35} Z"
                  fill="url(#${u}-carbon)" opacity="0.7"/>
            <path d="M ${mx - 29} ${my - 34} L ${mx + 15} ${my - 28.5}" fill="none" stroke="rgba(255,255,255,0.48)" stroke-width="1"/>
          `;
        }
        if (this.config.car === 'nio-ep9') {
          // NIO EP9 标志性悬浮式多连杆可调大尾翼（纤细金属斜向支架 + 同色平滑弧形翼片微上翘）
          return `
            <!-- 多根纤细斜向支撑连杆（远近两组，金属银暗立体感） -->
            <g stroke-linecap="round">
              <line x1="${mx + 12}" y1="${my + 7}" x2="${mx + 3}" y2="${my - 17}" stroke="#1e222b" stroke-width="3.2"/>
              <line x1="${mx + 26}" y1="${my + 6}" x2="${mx + 18}" y2="${my - 16}" stroke="#1e222b" stroke-width="3"/>
              <line x1="${mx + 12}" y1="${my + 7}" x2="${mx + 3}" y2="${my - 17}" stroke="url(#${u}-chrome)" stroke-width="1.8"/>
              <line x1="${mx + 26}" y1="${my + 6}" x2="${mx + 18}" y2="${my - 16}" stroke="url(#${u}-chrome)" stroke-width="1.6"/>
              <line x1="${mx + 19}" y1="${my + 6}" x2="${mx + 10}" y2="${my - 15}" stroke="#64748b" stroke-width="1.3"/>
            </g>
            <!-- 底座碳纤锚固座 -->
            <rect x="${mx + 8}" y="${my + 4}" width="22" height="4" rx="1.5" fill="#1e222b" stroke="#475569" stroke-width="0.7"/>
            <!-- 悬浮弧形同色烤漆主翼片（平滑微上翘，无方正端板） -->
            <path d="M ${mx - 24} ${my - 23}
                     C ${mx - 5} ${my - 27}, ${mx + 22} ${my - 24}, ${mx + 39} ${my - 16}
                     L ${mx + 36} ${my - 10}
                     C ${mx + 19} ${my - 17}, ${mx - 4} ${my - 19}, ${mx - 21} ${my - 15} Z"
                  fill="url(#${u}-paint)" stroke="rgba(224,238,255,0.6)" stroke-width="1.15" stroke-linejoin="round"/>
            <!-- 翼片底部暗碳纤切边与顶部高光刃线 -->
            <path d="M ${mx - 21} ${my - 15} C ${mx - 4} ${my - 19}, ${mx + 19} ${my - 17}, ${mx + 36} ${my - 10}"
                  fill="none" stroke="#1e222b" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M ${mx - 22} ${my - 22.5} C ${mx - 5} ${my - 26}, ${mx + 21} ${my - 23}, ${mx + 37} ${my - 16}"
                  fill="none" stroke="rgba(255,255,255,0.58)" stroke-width="0.95" stroke-linecap="round"/>
          `;
        }
        return `
          <path d="M ${mx + 4} ${my + 6} L ${mx + 1} ${my - 7} M ${mx + 24} ${my + 6} L ${mx + 21} ${my - 7}"
                stroke="#1e293b" stroke-width="3.8" stroke-linecap="round"/>
          <path d="M ${mx - 10} ${my - 9} L ${mx + 36} ${my - 12} L ${mx + 34} ${my - 3} L ${mx - 7} ${my - 1} Z"
                fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.5)" stroke-width="1.2"/>
        `;
    }
  }

  /* -------------------------------------------------------------- */
  /* 弹簧物理姿态、赛道水平竞速位移动画与尾焰动态粒子驱动              */
  /* -------------------------------------------------------------- */

  _applyTrackX(x) {
    this.trackX = x;
    if (this.container) {
      this.container.style.setProperty('--car-x', `${x.toFixed(2)}px`);
    }
  }

  resetTrackMotion() {
    this.motionPhase = 'idle';
    this.phaseTime = 0;
    this.paceTime = 0;
    this.pacePhase = 0;
    this.surgeSpring.set(0);
    this.prevTrackX = 0;
    this._applyTrackX(0);
  }

  enterStage(stageEl, opts = {}) {
    this.stageEl = stageEl || this.container?.parentElement || null;
    const stageW = this.stageEl?.clientWidth || window.innerWidth || 1200;
    const carW = this.container?.offsetWidth || Math.min(700, stageW * 0.82);
    this.enterStartX = -(stageW * 0.54 + carW * 0.58);
    this.motionPhase = 'entering';
    this.phaseTime = 0;
    this.phaseDuration = opts.duration ?? 1.05;
    this.paceTime = 0;
    this.pacePhase = 0;
    this.surgeSpring.set(0);
    this.prevTrackX = this.enterStartX;
    this._applyTrackX(this.enterStartX);
    this.boostTimer = Math.max(this.boostTimer, 0.85);
    this.pitch.impulse(-125);
    this.susp.impulse(-55);
  }

  exitStage(stageEl, opts = {}) {
    if (stageEl) this.stageEl = stageEl;
    const stageW = this.stageEl?.clientWidth || window.innerWidth || 1200;
    const carW = this.container?.offsetWidth || Math.min(700, stageW * 0.82);
    this.exitStartX = this.trackX;
    this.exitEndX = stageW * 0.68 + carW * 0.72;
    this.motionPhase = 'exiting';
    this.phaseTime = 0;
    this.phaseDuration = opts.duration ?? 1.05;
    this.boostTimer = Math.max(this.boostTimer, this.phaseDuration + 0.25);
    this.pitch.impulse(-190);
    this.susp.impulse(-90);
    this.squash.set(1.1);
  }

  wheelie() {
    this.pitch.impulse(-225);
    this.susp.impulse(-95);
    this.squash.set(1.13);
    this.boostTimer = Math.max(this.boostTimer, 0.75);
    if (this.motionPhase === 'racing') {
      this.surgeSpring.impulse(145);
    }
  }

  skid() {
    this.tilt.impulse(rand(-320, 320));
    this.pitch.impulse(140);
    this.susp.impulse(135);
    this.squash.set(0.88);
    if (this.motionPhase === 'racing') {
      this.surgeSpring.impulse(-240);
    }
  }

  boost() {
    this.wheelie();
    this.susp.impulse(-180);
    this.boostTimer = 1.15;
    if (this.motionPhase === 'racing') {
      this.surgeSpring.impulse(130);
    }
  }

  /**
   * 连击升档（GEAR UP）瞬间：触发约 1.5° 车头上仰（Pitch）弹性动画
   */
  gearUp() {
    this.pitch.impulse(-38);
    this.susp.impulse(20);
    this.squash.set(1.03);
    this.boostTimer = Math.max(this.boostTimer, 0.28);
  }

  land() {
    this.susp.impulse(140);
    this.squash.set(0.9);
  }

  update(dt, opts = {}) {
    const speed = opts.speed ?? 0;
    const gear = opts.gear ?? 1;
    this.time += dt;
    this.boostTimer = Math.max(0, this.boostTimer - dt);
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4.5);

    let vx = 0;
    let vxNorm = 0;
    if (this.motionPhase !== 'idle') {
      this.prevTrackX = this.trackX;
      if (this.motionPhase === 'entering') {
        this.phaseTime += dt;
        const t = clamp(this.phaseTime / this.phaseDuration, 0, 1);
        this._applyTrackX(lerp(this.enterStartX, 0, Ease.outQuart(t)));
        if (t >= 1) {
          this.motionPhase = 'racing';
          this.paceTime = 0;
          this.pacePhase = 0;
        }
      } else if (this.motionPhase === 'racing') {
        this.paceTime += dt;
        // 持续积分相位，升/降档时赛车水平节奏绝对连续无跳变
        const paceFreq = 0.24 + gear * 0.024 + (this.reachMode ? 0.14 : 0);
        this.pacePhase += dt * paceFreq * Math.PI * 2;
        // 主竞速节奏波 + 二次谐波（模拟跟车蓄力 -> 抽头前冲的赛车竞速感）
        const wave = Math.sin(this.pacePhase) * 0.72 + Math.sin(this.pacePhase * 2 - 0.65) * 0.28;
        const stageW = this.stageEl?.clientWidth || window.innerWidth || 1200;
        const reduced = typeof document !== 'undefined' && document.body?.classList.contains('no-motion');
        const motionScale = reduced ? 0.2 : 1;
        const baseAmp = clamp(stageW * 0.088, 24, 98) * motionScale;
        const gearAmp = baseAmp * (0.74 + Math.min(gear, 10) * 0.04);
        const leadBias = clamp(stageW * 0.024, 6, 28) * (clamp(gear - 1, 0, 9) / 9) * motionScale;
        const blend = Ease.outQuad(clamp(this.paceTime / 0.85, 0, 1));
        this.surgeSpring.update(dt);
        const targetX = clamp(
          (leadBias + wave * gearAmp) * blend + this.surgeSpring.value * motionScale,
          -stageW * 0.22,
          stageW * 0.24,
        );
        this._applyTrackX(damp(this.trackX, targetX, 7.5, dt));
      } else if (this.motionPhase === 'exiting') {
        this.phaseTime += dt;
        const t = clamp(this.phaseTime / this.phaseDuration, 0, 1);
        this._applyTrackX(lerp(this.exitStartX, this.exitEndX, Ease.inCubic(t)));
      }
      vx = (this.trackX - this.prevTrackX) / Math.max(dt, 0.001);
      vxNorm = clamp(vx / 260, -1, 1.35);
    }

    // 与路面滚动像素速度物理联动：v = ω * R（低中速 1:1 匹配，极高速平滑压缩防 60fps 频闪倒转）
    const showroom = !!opts.showroom;
    let rawDegPerSec = 0;
    let effectiveDegPerSec = 0;
    if (showroom) {
      // 展厅转盘模式：保持极慢速匀速微转，不产生高速动态模糊
      effectiveDegPerSec = 26;
      rawDegPerSec = 26;
    } else {
      const baseRoadPx = opts.roadPxPerSec ?? (speed * 2.85);
      const boostExtraPx = (this.boostTimer > 0 ? 180 : 0) + (this.reachMode ? 140 : 0);
      const groundPxPerSec = Math.max(0, baseRoadPx + vx + boostExtraPx);
      const carW = this.container?.offsetWidth || 600;
      const avgWheelR = ((this.blueprint?.rearWheel.r ?? 30) + (this.blueprint?.frontWheel.r ?? 29)) * 0.5;
      const wheelRadiusPx = Math.max(16, avgWheelR * (carW / CAR_VIEWBOX.w));
      rawDegPerSec = (groundPxPerSec / (2 * Math.PI * wheelRadiusPx)) * 360;
      const softCap = 1480;
      effectiveDegPerSec = rawDegPerSec <= 900
        ? rawDegPerSec
        : 900 + (softCap - 900) * (1 - Math.exp(-(rawDegPerSec - 900) / 950));
    }
    this.spin = (this.spin + effectiveDegPerSec * dt) % 360;

    const bpmFreq = (114 + gear * 2.5) / 60;
    const autoBeat = (!showroom && gear >= 7) ? Math.pow(Math.max(0, Math.sin(this.time * Math.PI * 2 * bpmFreq)), 6) * (0.9 + (gear - 7) * 0.45) : 0;
    const reachJitter = this.reachMode ? Math.sin(this.time * 75) * 2.2 : 0;
    const idleBounce = showroom
      ? Math.sin(this.time * 2.0) * 0.35
      : Math.sin(this.time * (7 + gear * 1.6)) * (0.45 + gear * 0.14) - autoBeat * 3.8 + reachJitter;

    this.susp.setTarget(idleBounce);
    const surgePitch = -vxNorm * 1.6;
    this.pitch.setTarget((this.reachMode ? -2.4 + Math.sin(this.time * 55) * 0.9 : -autoBeat * 1.4) + surgePitch);
    this.tilt.setTarget(showroom ? Math.sin(this.time * 0.55) * 0.35 : Math.sin(this.time * 0.9) * 1.1);
    this.squash.setTarget(1 + autoBeat * 0.035 + Math.max(0, vxNorm) * 0.025);

    this.susp.update(dt);
    this.pitch.update(dt);
    this.tilt.update(dt);
    this.squash.update(dt);

    if (this.bodyEl) {
      const sy = 1 / this.squash.value;
      const sx = this.squash.value;
      this.bodyEl.style.transform =
        `translateY(${this.susp.value.toFixed(2)}px) rotate(${this.pitch.value.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    }
    for (const s of this.suspEls) {
      s.style.transform = `translateY(${(this.susp.value * 0.45).toFixed(2)}px)`;
    }
    if (this.tiltEl) {
      this.tiltEl.style.transform = `rotate(${this.tilt.value.toFixed(2)}deg)`;
    }
    if (this.flameEl) {
      const flicker = 0.8 + Math.sin(this.time * 48) * 0.14 + Math.random() * 0.18;
      const surgeFlame = vxNorm > 0 ? vxNorm * 0.28 : vxNorm * 0.12;
      const boostAdd = (this.boostTimer > 0 ? 0.72 : this.reachMode ? 0.42 : 0) + surgeFlame;
      // 最大拉伸控制在 1.85x，使最长 104 单位尾焰延伸至 x ≈ -135，仍在 viewBox(-150) 留白内，配合 overflow:visible 双重防裁切
      const powerX = clamp((0.52 + gear * 0.11 + boostAdd + autoBeat * 0.25) * flicker, 0.3, 1.85);
      const powerY = clamp(0.86 + (this.boostTimer > 0 ? 0.28 : 0) + Math.sin(this.time * 60) * 0.1, 0.72, 1.38);
      this.flameEl.style.transform = `scale(${powerX.toFixed(2)}, ${powerY.toFixed(2)})`;
      this.flameEl.style.opacity = String(clamp(0.45 + gear * 0.065 + boostAdd * 0.4, 0, 1));

      const ex = this.blueprint?.exhaust.x ?? 56;
      const ey = this.blueprint?.exhaust.y ?? 132;
      for (let i = 0; i < this.flameParticles.length; i++) {
        const p = this.flameParticles[i];
        const phase = (this.time * 2.6 + i * 0.19) % 1;
        const px = ex - 10 - phase * 92;
        const py = ey + Math.sin(this.time * 18 + i * 2.1) * (2.5 + phase * 7.5);
        p.setAttribute('cx', px.toFixed(1));
        p.setAttribute('cy', py.toFixed(1));
        p.setAttribute('opacity', (1 - phase * 0.88).toFixed(2));
      }
    }
    const speedNorm = showroom ? 0.12 : clamp((speed - 60) / 420, 0, 1.15);
    if (this.contactShadowEl) {
      const shScaleX = 1 + speedNorm * 0.14;
      const shScaleY = 1 - speedNorm * 0.14;
      const shShiftX = -speedNorm * 10;
      const shOpacity = clamp(0.68 + speedNorm * 0.3, 0.65, 0.98);
      this.contactShadowEl.style.transform = `translateX(${shShiftX.toFixed(1)}px) scale(${shScaleX.toFixed(3)}, ${shScaleY.toFixed(3)})`;
      this.contactShadowEl.setAttribute('opacity', shOpacity.toFixed(2));
    }
    if (this.roadReflectionEl) {
      const shimmer = 0.05 * Math.sin(this.time * 16);
      const refAlpha = showroom
        ? 0.22
        : clamp(0.16 + speedNorm * 0.28 + (gear >= 6 ? 0.16 : 0) + (this.boostTimer > 0 ? 0.14 : 0) + shimmer, 0.14, 0.78);
      const refScaleX = 1 + speedNorm * 0.16;
      this.roadReflectionEl.style.transform = `scale(${refScaleX.toFixed(3)}, 1)`;
      this.roadReflectionEl.setAttribute('opacity', refAlpha.toFixed(2));
    }
    if (this.underglowEl) {
      const glowAlpha = clamp(0.32 + gear * 0.04 + autoBeat * 0.25 + (this.boostTimer > 0 ? 0.25 : 0), 0.25, 0.9);
      this.underglowEl.setAttribute('opacity', glowAlpha.toFixed(2));
    }
    for (const w of this.wheelEls) {
      w.style.transform = `rotate(${this.spin.toFixed(1)}deg)`;
    }
    const highSpeedRing = !showroom && gear >= 6;
    if (this.wheelSpokeEls?.length) {
      const spokeAlpha = highSpeedRing
        ? clamp(0.26 - (gear - 6) * 0.04, 0.14, 0.26)
        : 1;
      for (const sp of this.wheelSpokeEls) {
        sp.setAttribute('opacity', spokeAlpha.toFixed(2));
      }
    }
    if (this.wheelBlurEls?.length) {
      const blurAlpha = showroom
        ? 0
        : highSpeedRing
          ? clamp(0.76 + (gear - 6) * 0.06, 0.76, 0.95)
          : clamp((rawDegPerSec - 650) / 1600, 0, 0.45);
      const blurRot = (this.spin * (highSpeedRing ? 1.85 : 1.35)) % 360;
      for (const b of this.wheelBlurEls) {
        b.setAttribute('opacity', blurAlpha.toFixed(2));
        if (blurAlpha > 0.01) b.style.transform = `rotate(${blurRot.toFixed(1)}deg)`;
      }
    }
  }

  destroy() {
    if (this.container) this.container.innerHTML = '';
  }
}

CAR_BLUEPRINTS['mazda-rx7'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['nissan-r34'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mercedes-g63'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['porsche-911-gt3rs'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ferrari-sf90'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lamborghini-revuelto'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['czinger-21c'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['rimac-nevera'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['bugatti-bolide'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ssc-tuatara'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['aspark-owl'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ferrari-daytona-sp3'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['minecraft-minecart'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['benz-patent-motorwagen'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['hongqi-s9'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['aston-valkyrie-amr-pro'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lotus-evija'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lotus-evija-x'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lotus-e-r9'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lamborghini-scv12'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['tushek-aeon-e'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['tushek-aeon-r'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['koenigsegg-jesko-absolut'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mclaren-senna'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mclaren-senna-gtr'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['porsche-mission-r'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['toyota-gr-gt'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['hennessey-venom-f5'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['hennessey-venom-f5-revolution'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['vanda-dendrobium'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['koenigsegg-chimera'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['arash-imperium'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['raesr-tartarus'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['maserati-mc12'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['maserati-mc20'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mcmurtry-speirling'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mercedes-amg-one'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['genty-akylone'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['lamborghini-sesto-elemento'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['bentley-continental-gt3'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['toyota-gr-super-sport'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['koenigsegg-cc850'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['dodge-tomahawk-vision-gt'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['pagani-utopia'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['pagani-imola'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['pagani-huayra-codalunga'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['peugeot-9x8'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['mercedes-biome'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ferrari-f40'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ferrari-512s-modulo'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ferrari-j50'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['cadillac-cien'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['tvr-cerbera-speed12'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['faraday-ff91'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['faraday-ffzero1'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['ginetta-g60'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['brabham-bt62'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['italdesign-davinci'] = CAR_BLUEPRINTS['hw-cyber'];
CAR_BLUEPRINTS['inferno-exotic-car'] = CAR_BLUEPRINTS['hw-cyber'];
