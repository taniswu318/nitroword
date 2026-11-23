/**
 * car.js — 风火轮 & GT 传奇赛车精雕分层 SVG 渲染器与物理姿态控制
 * 8 款独立高精度矢量车型 × 6 种涂装 × 4 种尾翼 × 4 种轮毂 × 4 种多级氮气尾焰
 * 独立分层：车身 (body) / 涂装拉花 (livery) / 尾翼 (spoiler) / 悬挂弹簧与卡钳 (suspension) / 车轮 (wheels) / 氮气尾焰 (flame)
 * 受 core.js 弹簧物理驱动：起步抬头、受击压弯、打滑抖动、车身随音乐底鼓节拍律动（Beat Pulse）、Reach 听牌蓄力颤动。
 */

import { Spring, clamp, rand, lerp } from './core.js';
import { CARS, PARTS } from './store.js';

let UID = 0;

/* ------------------------------------------------------------------ */
/* 6 种涂装配色矩阵（主亮色 / 主体色 / 暗部阴影 / 拉花强调色 / 轮眉细节） */
/* ------------------------------------------------------------------ */

export const PAINT_COLORS = {
  'flame-orange': {
    stops: ['#ffd080', '#ff7a18', '#b83200'],
    accent: '#1b6fff',
    trim: '#ffd54a',
    glow: '#ff7a18',
  },
  'gulf-blue': {
    stops: ['#b4e6ff', '#2b8cff', '#0b347a'],
    accent: '#ff7a18',
    trim: '#ffffff',
    glow: '#38bdf8',
  },
  'neon-green': {
    stops: ['#dfffb8', '#7cff3f', '#1c7808'],
    accent: '#0b1320',
    trim: '#35d6ff',
    glow: '#7cff3f',
  },
  'black-gold': {
    stops: ['#4a4e5c', '#181b22', '#07080c'],
    accent: '#ffd54a',
    trim: '#d4af37',
    glow: '#ffd54a',
  },
  'midnight-purple': {
    stops: ['#e0b8ff', '#8b2cf5', '#2a085c'],
    accent: '#35d6ff',
    trim: '#ff2bd6',
    glow: '#b14cff',
  },
  rainbow: {
    stops: ['#ff5f6d', '#ffd400', '#7cff3f', '#38bdf8', '#b14cff'],
    accent: '#ffffff',
    trim: '#ffd54a',
    glow: '#ff2bd6',
  },
};

/* ------------------------------------------------------------------ */
/* 4 种氮气尾焰配色                                                    */
/* ------------------------------------------------------------------ */

export const FLAME_COLORS = {
  blue: {
    outer: ['#0369a1', '#38bdf8', '#e0faff'],
    core: '#ffffff',
    diamond: '#7dd3fc',
    glow: '#38bdf8',
  },
  violet: {
    outer: ['#4c0a8a', '#b14cff', '#f5d0fe'],
    core: '#ffffff',
    diamond: '#e879f9',
    glow: '#d946ef',
  },
  gold: {
    outer: ['#b45309', '#ffc42e', '#fffbeb'],
    core: '#ffffff',
    diamond: '#fde047',
    glow: '#fbbf24',
  },
  rainbow: {
    outer: ['#ff2bd6', '#ffd400', '#7cff3f', '#38bdf8', '#ffffff'],
    core: '#ffffff',
    diamond: '#ffd54a',
    glow: '#ff7a18',
  },
};

/* ------------------------------------------------------------------ */
/* 8 款风火轮 & GT 传奇车型独立矢量蓝图                                 */
/* 坐标系：viewBox="0 0 440 200"，车头朝右 (+X)                        */
/* ------------------------------------------------------------------ */

const CAR_BLUEPRINTS = {
  /* 1. 风火轮·双擎烈焰 (Twin Flame) —— 经典风火轮橙蓝涂装 + 外露镀铬双机械增压器 */
  'hw-twinflame': {
    rearWheel: { x: 118, y: 144, r: 30 },
    frontWheel: { x: 332, y: 144, r: 27 },
    exhaust: { x: 64, y: 132, dual: true },
    spoilerMount: { x: 82, y: 96 },
    underGlow: { x1: 88, x2: 356, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 底盘护板与后扩散器 -->
        <path d="M 56 138 L 90 148 L 366 148 L 392 138 L 382 128 L 62 128 Z" fill="#0d111a" stroke="#263042" stroke-width="1.2"/>
        <!-- 主车身：美式流线肌肉 + 前倾鲨鱼鼻 -->
        <path d="M 62 132 L 68 100 L 136 94 L 172 66 L 252 66 L 288 94 L 368 102 L 396 122 L 390 142 L 366 144
                 A 33 33 0 0 0 298 144 L 154 144 A 36 36 0 0 0 82 144 L 64 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.45)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- 风火轮标志性双色烈焰拉花 (Livery Layer) -->
        <g class="car-livery">
          <path d="M 388 122 C 340 108, 300 116, 262 104 C 292 120, 240 124, 184 114 C 220 128, 178 134, 146 132 L 296 138 L 364 134 Z"
                fill="${p.accent}" opacity="0.92"/>
          <path d="M 382 122 C 344 114, 304 118, 274 110 C 296 122, 252 126, 210 120 L 354 132 Z"
                fill="${p.trim}" opacity="0.9"/>
          <!-- 引擎盖竞速条纹 -->
          <path d="M 140 95 L 366 104 L 364 110 L 138 101 Z" fill="rgba(255,255,255,0.32)"/>
        </g>
        <!-- 座舱防滚架与挡风玻璃 -->
        <path d="M 178 71 L 248 71 L 278 94 L 154 94 Z" fill="url(#${u}-glass)" stroke="#d8f3ff" stroke-width="1.5"/>
        <line x1="214" y1="71" x2="204" y2="94" stroke="rgba(15,23,42,0.75)" stroke-width="3"/>
        <path d="M 184 74 L 242 74 L 252 82 L 176 82 Z" fill="rgba(255,255,255,0.22)"/>
        <!-- 外露镀铬双机械增压器 (Twin Chrome Superchargers) -->
        <g class="twin-blowers" filter="url(#${u}-chrome-shadow)">
          <!-- 后增压塔 -->
          <rect x="284" y="76" width="22" height="20" rx="3" fill="url(#${u}-chrome)" stroke="#1e293b" stroke-width="1.3"/>
          <line x1="287" y1="81" x2="303" y2="81" stroke="#334155" stroke-width="1.6"/>
          <line x1="287" y1="86" x2="303" y2="86" stroke="#334155" stroke-width="1.6"/>
          <line x1="287" y1="91" x2="303" y2="91" stroke="#334155" stroke-width="1.6"/>
          <path d="M 280 64 L 308 62 L 308 76 L 280 76 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.3"/>
          <ellipse cx="307" cy="69" rx="3.5" ry="6.5" fill="#dc2626" stroke="#fff" stroke-width="1"/>
          <!-- 前增压塔 -->
          <rect x="312" y="80" width="22" height="18" rx="3" fill="url(#${u}-chrome)" stroke="#1e293b" stroke-width="1.3"/>
          <line x1="315" y1="85" x2="331" y2="85" stroke="#334155" stroke-width="1.6"/>
          <line x1="315" y1="90" x2="331" y2="90" stroke="#334155" stroke-width="1.6"/>
          <path d="M 308 68 L 336 66 L 336 80 L 308 80 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.3"/>
          <ellipse cx="335" cy="73" rx="3.5" ry="6.5" fill="#dc2626" stroke="#fff" stroke-width="1"/>
        </g>
        <!-- 双出镀铬尾排气管 -->
        <path d="M 56 125 L 70 125 L 70 131 L 56 131 Z M 54 133 L 70 133 L 70 139 L 54 139 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <!-- 车头 LED 怒目大灯 + 尾灯 -->
        <polygon points="384,114 395,121 382,124" fill="#ffffff" filter="url(#${u}-glow)"/>
        <rect x="61" y="104" width="6" height="14" rx="2" fill="#ff1e42" filter="url(#${u}-glow)"/>
        <!-- Hot Wheels 68 编号徽章 -->
        <circle cx="218" cy="118" r="13" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
        <text x="218" y="123" font-size="14" font-weight="900" font-style="italic" text-anchor="middle" fill="#0f172a" font-family="Arial Black, system-ui">68</text>
      `;
    },
  },

  /* 2. 风火轮·骷髅咆哮 (Bone Shaker GT) —— 美式狂野热棒肌肉车 + 车头立体银色骷髅格栅 + 侧排气管 + 火焰拉花 */
  'hw-boneshaker': {
    rearWheel: { x: 112, y: 142, r: 32 },
    frontWheel: { x: 338, y: 145, r: 26 },
    exhaust: { x: 64, y: 130, dual: true },
    spoilerMount: { x: 78, y: 88 },
    underGlow: { x1: 86, x2: 356, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 裸露大梁底盘 -->
        <path d="M 58 136 L 376 142 L 372 149 L 64 146 Z" fill="#111520" stroke="#334155" stroke-width="1.2"/>
        <!-- Hot Rod 方正低趴砍顶车厢 + 裸露前引擎舱 -->
        <path d="M 64 138 L 66 86 L 138 82 L 228 82 L 248 102 L 356 106 L 364 140 L 360 144
                 A 30 30 0 0 0 308 144 L 148 144 A 35 35 0 0 0 78 144 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.4)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- 经典美式热棒火焰拉花 -->
        <g class="car-livery">
          <path d="M 348 112 C 304 106, 266 116, 226 106 C 258 118, 206 124, 156 116 C 194 128, 168 136, 140 134 L 296 138 L 348 130 Z"
                fill="${p.trim}" opacity="0.95"/>
          <path d="M 344 116 C 306 110, 272 118, 244 112 C 266 122, 224 126, 184 122 L 336 130 Z"
                fill="#e11d48" opacity="0.9"/>
        </g>
        <!-- 砍顶窄窗 (Chopped Roof Window) -->
        <path d="M 148 87 L 220 87 L 236 102 L 146 102 Z" fill="url(#${u}-glass)" stroke="#cbd5e1" stroke-width="1.5"/>
        <rect x="92" y="88" width="44" height="14" rx="2" fill="url(#${u}-glass)" stroke="#cbd5e1" stroke-width="1.3"/>
        <!-- 狂野镀铬四出侧排气管 (Zoomie Side Headers) -->
        <g filter="url(#${u}-chrome-shadow)">
          <path d="M 256 116 L 236 144 M 270 116 L 250 144 M 284 116 L 264 144 M 298 116 L 278 144"
                stroke="url(#${u}-chrome)" stroke-width="6.5" stroke-linecap="round"/>
          <path d="M 256 116 L 236 144 M 270 116 L 250 144 M 284 116 L 264 144 M 298 116 L 278 144"
                stroke="rgba(255,255,255,0.7)" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <!-- 外露 V8 机械增压进气口 -->
        <path d="M 272 86 L 318 88 L 316 106 L 270 105 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.3"/>
        <ellipse cx="317" cy="96" rx="4" ry="8" fill="#111827" stroke="#f8fafc" stroke-width="1.2"/>
        <!-- 车头标志性银色立体骷髅头格栅 (3D Chrome Skull Grille) -->
        <g transform="translate(358, 100)" filter="url(#${u}-chrome-shadow)">
          <!-- 骷髅头骨 -->
          <path d="M 0 10 C 0 -2, 24 -2, 26 12 C 28 20, 22 26, 20 34 L 4 34 L 2 24 Z"
                fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.6"/>
          <!-- 恶魔眼窝 -->
          <circle cx="15" cy="14" r="4.5" fill="#090d16"/>
          <circle cx="16" cy="14" r="2" fill="#ff2a2a" filter="url(#${u}-glow)"/>
          <!-- 鼻腔与獠牙格栅 -->
          <polygon points="22,19 25,24 19,24" fill="#090d16"/>
          <line x1="7" y1="27" x2="7" y2="34" stroke="#090d16" stroke-width="1.8"/>
          <line x1="12" y1="27" x2="12" y2="34" stroke="#090d16" stroke-width="1.8"/>
          <line x1="17" y1="27" x2="17" y2="34" stroke="#090d16" stroke-width="1.8"/>
        </g>
        <!-- 门板骷髅交叉骨徽章 -->
        <circle cx="182" cy="122" r="12" fill="rgba(10,14,24,0.8)" stroke="${p.trim}" stroke-width="1.5"/>
        <text x="182" y="127" font-size="14" text-anchor="middle" fill="#ffffff">☠</text>
      `;
    },
  },

  /* 3. 911 GT3 RS 赛道版 (gt-porsche) —— 经典蛙眼圆灯 + 前翼子板鲨鱼鳃导流孔 + 宽体侧进气口 + 巨型鹅颈尾翼 */
  'gt-porsche': {
    rearWheel: { x: 118, y: 144, r: 29 },
    frontWheel: { x: 326, y: 144, r: 28 },
    exhaust: { x: 64, y: 136, dual: true },
    spoilerMount: { x: 80, y: 92 },
    underGlow: { x1: 88, x2: 356, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维前唇、侧裙与后中置扩散器 -->
        <path d="M 56 140 L 84 148 L 368 148 L 398 142 L 396 135 L 58 134 Z" fill="#10141d" stroke="#2d3748" stroke-width="1.2"/>
        <!-- 911 标志性溜背泪滴流线车身 -->
        <path d="M 60 134 C 60 112, 76 102, 108 98 C 138 92, 162 66, 206 64 C 248 62, 276 76, 304 98
                 C 336 100, 374 108, 394 126 L 394 140 L 362 144 A 33 33 0 0 0 292 144 L 152 144 A 34 34 0 0 0 84 144 L 60 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.48)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- GT3 RS 侧裙黑色拉花与赛道色块 -->
        <g class="car-livery">
          <path d="M 152 130 L 292 130 L 290 140 L 154 140 Z" fill="#0d111a" opacity="0.88"/>
          <text x="222" y="138" font-size="8.5" font-weight="900" font-style="italic" letter-spacing="1.5" text-anchor="middle" fill="${p.trim}" font-family="Arial Black, system-ui">GT3 RS</text>
          <path d="M 104 102 C 160 98, 240 100, 356 112" fill="none" stroke="${p.accent}" stroke-width="2.5" opacity="0.85"/>
        </g>
        <!-- 911 弧形座舱玻璃与防滚架 -->
        <path d="M 146 92 C 166 72, 194 68, 242 68 C 264 68, 282 80, 296 96 L 146 96 Z"
              fill="url(#${u}-glass)" stroke="#e2f2ff" stroke-width="1.5"/>
        <path d="M 176 96 L 192 72 L 234 72 L 246 96" fill="none" stroke="rgba(255,122,24,0.65)" stroke-width="2.2"/>
        <line x1="226" y1="68" x2="220" y2="96" stroke="#0f172a" stroke-width="3"/>
        <!-- 碳纤维后轮前侧 NACA 进气口 -->
        <path d="M 158 106 L 188 104 L 182 122 L 152 120 Z" fill="#0b0f19" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
        <!-- 前后轮拱上方 RS 鲨鱼鳃百叶窗导流孔 (Louvers) -->
        <g stroke="#0b0f19" stroke-width="2" stroke-linecap="round">
          <line x1="316" y1="104" x2="322" y2="110"/>
          <line x1="322" y1="104" x2="328" y2="110"/>
          <line x1="328" y1="104" x2="334" y2="110"/>
          <line x1="112" y1="102" x2="118" y2="108"/>
          <line x1="118" y1="102" x2="124" y2="108"/>
        </g>
        <!-- 保时捷倾斜蛙眼四点式矩阵 LED 大灯 -->
        <ellipse cx="374" cy="116" rx="11" ry="6" transform="rotate(18 374 116)" fill="#e0f7ff" stroke="#0f172a" stroke-width="1.2" filter="url(#${u}-glow)"/>
        <!-- 贯穿式尾灯带 -->
        <path d="M 60 112 L 82 112 L 80 117 L 60 117 Z" fill="#ff1744" filter="url(#${u}-glow)"/>
        <!-- 中置双筒钛合金排气管 -->
        <circle cx="63" cy="136" r="4" fill="#1e293b" stroke="url(#${u}-chrome)" stroke-width="2"/>
      `;
    },
  },

  /* 4. Skyline GT-R R34 宽体 (jdm-gtr) —— 硬朗方正 JDM 宽体 + 四圆尾灯 + 前置大中冷器 + 霓虹底盘灯 */
  'jdm-gtr': {
    rearWheel: { x: 118, y: 144, r: 28 },
    frontWheel: { x: 326, y: 144, r: 28 },
    exhaust: { x: 60, y: 136, dual: false },
    spoilerMount: { x: 78, y: 94 },
    underGlow: { x1: 80, x2: 364, y: 152, forceNeon: '#39c5f3' },
    drawBody(u, p) {
      return `
        <!-- JDM 碳纤维前铲、侧裙与后扰流 -->
        <path d="M 54 140 L 82 149 L 372 149 L 402 143 L 396 134 L 58 134 Z" fill="#0b0e17" stroke="#38bdf8" stroke-width="1"/>
        <!-- R34 标志性硬朗三厢 GT 棱线车身 -->
        <path d="M 60 136 L 62 96 L 122 94 L 158 66 L 248 66 L 284 94 L 382 100 L 392 122 L 392 140 L 362 144
                 A 33 33 0 0 0 292 144 L 152 144 A 33 33 0 0 0 84 144 L 60 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.48)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- Bayside 竞速拉花与宽体铆钉轮眉 -->
        <g class="car-livery">
          <!-- 侧面闪电速度拉花 -->
          <polygon points="146,120 296,108 286,118 328,114 272,130 280,121 142,130" fill="${p.accent}" opacity="0.92"/>
          <polygon points="156,124 282,114 274,122 152,130" fill="${p.trim}" opacity="0.88"/>
          <!-- 前后铆钉宽体叶子板 (Overfenders) -->
          <path d="M 78 142 A 40 40 0 0 1 158 142" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="3"/>
          <path d="M 286 142 A 40 40 0 0 1 366 142" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="3"/>
        </g>
        <!-- R34 硬朗座舱车窗 + B柱 -->
        <path d="M 164 71 L 244 71 L 276 94 L 134 94 Z" fill="url(#${u}-glass)" stroke="#d8f3ff" stroke-width="1.5"/>
        <line x1="202" y1="71" x2="196" y2="94" stroke="#0b0f19" stroke-width="4"/>
        <!-- 车头外露大型铝合金中冷器 (Front-Mount Intercooler) + 风刀 -->
        <rect x="376" y="122" width="16" height="15" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.2"/>
        <line x1="378" y1="126" x2="390" y2="126" stroke="#334155" stroke-width="1.2"/>
        <line x1="378" y1="130" x2="390" y2="130" stroke="#334155" stroke-width="1.2"/>
        <line x1="378" y1="134" x2="390" y2="134" stroke="#334155" stroke-width="1.2"/>
        <path d="M 374 128 L 398 134 M 372 134 L 398 140" stroke="#111827" stroke-width="2.5" stroke-linecap="round"/>
        <!-- 凌厉氙气前大灯 -->
        <polygon points="372,104 391,108 389,116 370,114" fill="#e0faff" stroke="#38bdf8" stroke-width="1.2" filter="url(#${u}-glow)"/>
        <!-- R34 灵魂：一大一小双圆尾灯 -->
        <circle cx="67" cy="108" r="5.5" fill="#ff1744" stroke="#fff" stroke-width="0.8" filter="url(#${u}-glow)"/>
        <circle cx="78" cy="110" r="4" fill="#ff1744" stroke="#fff" stroke-width="0.8" filter="url(#${u}-glow)"/>
        <!-- 粗壮钛合金烤蓝大炮筒排气管 -->
        <path d="M 50 132 L 66 132 L 66 141 L 50 141 Z" rx="3" fill="url(#${u}-chrome)" stroke="#38bdf8" stroke-width="1.4"/>
      `;
    },
  },

  /* 5. 勒芒幻影原型车 (gt-hyper) —— 水滴形战斗机座舱 + 贯通式中央鲨鱼鳍导流板 + 高耸轮拱 */
  'gt-hyper': {
    rearWheel: { x: 116, y: 144, r: 29 },
    frontWheel: { x: 328, y: 144, r: 29 },
    exhaust: { x: 58, y: 130, dual: true },
    spoilerMount: { x: 74, y: 92 },
    underGlow: { x1: 82, x2: 364, y: 151 },
    drawBody(u, p) {
      return `
        <!-- LMP1 碳纤维文丘里底盘风道 -->
        <path d="M 50 138 L 78 148 L 374 148 L 406 138 L 392 128 L 58 128 Z" fill="#090d16" stroke="#24d6c4" stroke-width="1.2"/>
        <!-- 中央巨型空气动力学鲨鱼鳍 (LMP Shark Fin) -->
        <path d="M 72 86 L 194 64 L 194 98 L 72 104 Z" fill="#0e172a" stroke="${p.accent}" stroke-width="1.8"/>
        <line x1="92" y1="90" x2="176" y2="74" stroke="${p.trim}" stroke-width="2" opacity="0.85"/>
        <!-- 勒芒双峰高耸轮拱与低趴中段车身 -->
        <path d="M 58 132 L 64 102 C 92 86, 134 86, 160 104 L 284 104 C 310 86, 354 88, 398 124
                 L 402 138 L 364 144 A 34 34 0 0 0 292 144 L 152 144 A 34 34 0 0 0 80 144 L 58 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.5)" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- 战斗机水滴形全景座舱罩 (Teardrop Canopy) -->
        <path d="M 158 102 C 176 60, 246 58, 286 102 Z" fill="url(#${u}-glass)" stroke="#a5f3fc" stroke-width="1.6"/>
        <path d="M 178 90 C 194 68, 236 68, 262 90" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
        <!-- 勒芒原型车流线拉花与号码牌 -->
        <g class="car-livery">
          <path d="M 154 114 C 210 104, 270 104, 386 126 L 366 134 C 266 116, 206 116, 154 124 Z" fill="${p.accent}" opacity="0.9"/>
          <rect x="206" y="108" width="32" height="20" rx="3" fill="#ffffff" stroke="${p.trim}" stroke-width="1.5"/>
          <text x="222" y="123" font-size="13" font-weight="900" text-anchor="middle" fill="#090d16" font-family="Arial Black, system-ui">01</text>
        </g>
        <!-- 四道激光竖条前大灯 -->
        <g stroke="#e0faff" stroke-width="2.4" stroke-linecap="round" filter="url(#${u}-glow)">
          <line x1="364" y1="106" x2="378" y2="116"/>
          <line x1="372" y1="108" x2="386" y2="118"/>
        </g>
        <!-- 贯穿式尾翼端板灯带 -->
        <line x1="60" y1="106" x2="60" y2="128" stroke="#ff1744" stroke-width="4" stroke-linecap="round" filter="url(#${u}-glow)"/>
      `;
    },
  },

  /* 6. 风火轮·赛博激光 (hw-cyber) —— 未来极端折线楔形超跑 + 贯穿式霓虹灯带 + 发光装甲缝隙 */
  'hw-cyber': {
    rearWheel: { x: 116, y: 144, r: 29 },
    frontWheel: { x: 330, y: 144, r: 29 },
    exhaust: { x: 56, y: 128, dual: true },
    spoilerMount: { x: 74, y: 94 },
    underGlow: { x1: 76, x2: 374, y: 152, forceNeon: '#ff2bd6' },
    drawBody(u, p) {
      return `
        <!-- 赛博装甲底盘 -->
        <polygon points="48,136 78,149 378,149 408,136 392,126 56,126" fill="#070913" stroke="#ff2bd6" stroke-width="1.4"/>
        <!-- 极端楔形多边形折线车身 (Origami Wedge Polygon) -->
        <path d="M 52 132 L 72 96 L 182 70 L 266 70 L 404 124 L 396 140 L 364 144
                 A 34 34 0 0 0 294 144 L 152 144 A 34 34 0 0 0 80 144 L 54 138 Z"
              fill="url(#${u}-paint)" stroke="#35d6ff" stroke-width="1.6" stroke-linejoin="bevel"/>
        <!-- 装甲折面高光与暗面 -->
        <polygon points="72,96 182,70 266,70 342,100 156,104" fill="rgba(255,255,255,0.14)"/>
        <polygon points="154,116 300,112 328,128 148,132" fill="#070a14" stroke="${p.accent}" stroke-width="1.2"/>
        <!-- 赛博装甲合成激光座舱窗 -->
        <polygon points="184,75 262,75 314,98 164,98" fill="url(#${u}-glass)" stroke="#ff2bd6" stroke-width="1.6"/>
        <!-- 贯穿式霓虹脉冲激光灯带 (Full-Width Cyber Laser Strip) -->
        <g class="car-livery" filter="url(#${u}-glow)">
          <polyline points="56,114 144,104 316,104 400,124" fill="none" stroke="#ff2bd6" stroke-width="3.2"/>
          <polyline points="56,114 144,104 316,104 400,124" fill="none" stroke="#ffffff" stroke-width="1.2"/>
          <line x1="176" y1="122" x2="278" y2="120" stroke="#35d6ff" stroke-width="2.5"/>
        </g>
        <!-- 等离子推进尾喷口 -->
        <polygon points="48,120 64,118 64,134 48,132" fill="#090d1a" stroke="#35d6ff" stroke-width="1.8" filter="url(#${u}-glow)"/>
      `;
    },
  },

  /* 7. F1 传奇方程式 (f1-apex) —— 开放式车轮 + 空气动力学下垂鼻锥 + Halo 钛合金座舱保护架 + 侧箱与高耸进气道 */
  'f1-apex': {
    rearWheel: { x: 112, y: 142, r: 31 },
    frontWheel: { x: 336, y: 142, r: 30 },
    exhaust: { x: 54, y: 126, dual: false },
    spoilerMount: { x: 68, y: 88 },
    underGlow: { x1: 88, x2: 364, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维底板 (Floor & Plank) 与前鼻翼托架 -->
        <path d="M 60 142 L 352 142 L 360 136 L 64 136 Z" fill="#0b0e17" stroke="#334155" stroke-width="1.2"/>
        <!-- F1 高耸引擎进气道 (Airbox) + 鲨鱼鳍 + 下沉式侧箱 + 细长下垂前鼻锥 -->
        <path d="M 64 134 L 70 112 L 138 106 L 176 70 L 204 70 L 214 96 L 266 102 L 382 122 L 408 130 L 406 136
                 L 292 136 L 278 138 L 146 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 侧箱空气动力学下切雕塑风道 (Sidepod Undercut) -->
        <g class="car-livery">
          <path d="M 152 114 C 190 108, 240 110, 286 122 L 276 136 L 148 136 Z" fill="#0d1322" stroke="${p.trim}" stroke-width="1.5"/>
          <path d="M 140 106 L 182 72 L 194 72 L 166 106 Z" fill="${p.accent}"/>
          <path d="M 266 108 L 392 126 L 386 131 L 264 114 Z" fill="${p.trim}"/>
        </g>
        <!-- 开放式前后碳纤维多连杆叉臂悬挂 -->
        <g stroke="#1e293b" stroke-width="2.6" stroke-linecap="round">
          <line x1="296" y1="120" x2="336" y2="138"/>
          <line x1="296" y1="132" x2="336" y2="144"/>
          <line x1="146" y1="118" x2="112" y2="138"/>
          <line x1="146" y1="132" x2="112" y2="144"/>
        </g>
        <!-- 车手头盔与 Halo 钛合金安全拱架 -->
        <circle cx="226" cy="94" r="9.5" fill="${p.trim}" stroke="#ffffff" stroke-width="1.5"/>
        <path d="M 228 90 L 236 92 L 235 97 L 227 96 Z" fill="#090d16"/>
        <path d="M 206 96 C 222 80, 246 82, 264 102 M 238 86 L 244 100"
              fill="none" stroke="#e2e8f0" stroke-width="3.5" stroke-linecap="round"/>
        <!-- 多层碳纤维前定风翼 (Multi-Element Front Wing) -->
        <path d="M 366 132 L 416 128 L 418 142 L 364 142 Z" fill="#0f172a" stroke="${p.trim}" stroke-width="1.5"/>
        <line x1="370" y1="137" x2="414" y2="135" stroke="${p.accent}" stroke-width="2"/>
        <!-- FIA 尾部高频闪烁雨灯 + 中置单出涡轮排气管 -->
        <rect x="55" y="128" width="6" height="10" rx="1.5" fill="#ff1744" filter="url(#${u}-glow)"/>
        <path d="M 52 120 L 66 120 L 66 127 L 52 127 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <!-- 鼻锥冠军 1 号 -->
        <text x="312" y="123" font-size="13" font-weight="900" font-style="italic" fill="#ffffff" font-family="Arial Black, system-ui">1</text>
      `;
    },
  },

  /* 8. 风火轮·黄金暴龙 (hw-dragon) —— 终极隐藏款：暴龙装甲头骨车头 + 背脊金色龙鳞棘刺 + 龙翼尾翼 + 黄金电镀光泽 */
  'hw-dragon': {
    rearWheel: { x: 116, y: 144, r: 31 },
    frontWheel: { x: 332, y: 144, r: 28 },
    exhaust: { x: 56, y: 128, dual: true },
    spoilerMount: { x: 78, y: 90 },
    underGlow: { x1: 82, x2: 368, y: 152, forceNeon: '#ffd54a' },
    drawBody(u, p) {
      return `
        <!-- 龙爪底盘与后部黄金排刺 -->
        <path d="M 52 138 L 80 149 L 372 149 L 398 138 L 386 126 L 60 126 Z" fill="#1c1406" stroke="#ffd54a" stroke-width="1.4"/>
        <!-- 背脊一排黄金暴龙背刺 (Golden Dorsal Spikes) -->
        <path d="M 96 92 L 112 72 L 124 88 L 144 64 L 158 82 L 180 56 L 196 76 L 218 54 L 234 76 Z"
              fill="url(#${u}-gold-chrome)" stroke="#fff3b0" stroke-width="1.3"/>
        <!-- 暴龙装甲流线车身 + 巨口獠牙车头 -->
        <path d="M 58 134 L 68 94 L 144 84 L 194 68 L 266 72 L 322 92 L 396 104 L 378 118 L 402 126 L 386 140 L 364 144
                 A 33 33 0 0 0 296 144 L 152 144 A 36 36 0 0 0 80 144 L 58 138 Z"
              fill="url(#${u}-paint)" stroke="#fff3b0" stroke-width="1.8" stroke-linejoin="round"/>
        <!-- 黄金电镀龙翼侧甲拉花 -->
        <g class="car-livery">
          <path d="M 148 118 L 246 96 L 232 112 L 292 104 L 262 122 L 312 118 L 254 134 L 146 132 Z"
                fill="url(#${u}-gold-chrome)" stroke="#ffffff" stroke-width="1"/>
        </g>
        <!-- 琥珀红龙晶座舱玻璃 -->
        <path d="M 196 73 L 262 76 L 298 94 L 176 94 Z" fill="url(#${u}-glass)" stroke="#fde047" stroke-width="1.6"/>
        <!-- 暴龙怒目激光眼 + 镀金上下颚獠牙 -->
        <polygon points="354,100 376,104 362,111" fill="#ff1744" stroke="#fde047" stroke-width="1.2" filter="url(#${u}-glow)"/>
        <polygon points="374,116 380,125 385,117 391,126 396,118" fill="url(#${u}-chrome)" stroke="#78350f" stroke-width="1"/>
        <!-- 龙息双排气管 -->
        <path d="M 46 120 L 66 118 L 66 136 L 46 134 Z" fill="url(#${u}-gold-chrome)" stroke="#fff" stroke-width="1.2"/>
      `;
    },
  },
};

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

  /** Reach 听牌时刻：赛车原地拉高转速蓄力高频颤动 */
  setReach(on) {
    this.reachMode = !!on;
  }

  /** 音乐底鼓触发的车身节拍律动 */
  pulseBeat(strength = 1) {
    this.beatPulse = Math.max(this.beatPulse, strength);
    this.susp.impulse(-38 * strength);
    this.squash.set(1 + 0.045 * strength);
  }

  /* -------------------------------------------------------------- */
  /* 分层 SVG 构建                                                   */
  /* -------------------------------------------------------------- */

  _build() {
    if (!this.container) return;
    const model = CARS.find((c) => c.id === this.config.car) || CARS[0];
    const bp = CAR_BLUEPRINTS[model.id] || CAR_BLUEPRINTS['hw-twinflame'];
    const paint = PAINT_COLORS[this.config.paint] || PAINT_COLORS['flame-orange'];
    const flame = FLAME_COLORS[this.config.flame] || FLAME_COLORS.blue;
    const u = this.uid;

    const paintStops = paint.stops
      .map((c, i) => `<stop offset="${((i / Math.max(1, paint.stops.length - 1)) * 100).toFixed(1)}%" stop-color="${c}"/>`)
      .join('');

    const flameStops = flame.outer
      .map((c, i) => `<stop offset="${((i / Math.max(1, flame.outer.length - 1)) * 100).toFixed(1)}%" stop-color="${c}"/>`)
      .join('');

    const underColor = bp.underGlow.forceNeon
      || (this.config.wheels === 'neon-disc' ? '#ff2bd6' : paint.glow);

    this.container.innerHTML = `
<svg class="car-svg" viewBox="0 0 440 200" xmlns="http://www.w3.org/2000/svg" aria-label="${model.name}">
  <defs>
    <!-- 车身主涂装渐变 -->
    <linearGradient id="${u}-paint" x1="0.1" y1="0" x2="0.25" y2="1">
      ${paintStops}
    </linearGradient>
    <!-- 高光镀铬渐变 -->
    <linearGradient id="${u}-chrome" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="38%" stop-color="#cbd5e1"/>
      <stop offset="52%" stop-color="#475569"/>
      <stop offset="85%" stop-color="#f1f5f9"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <!-- 黄金电镀渐变 -->
    <linearGradient id="${u}-gold-chrome" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#fffbeb"/>
      <stop offset="35%" stop-color="#ffd54a"/>
      <stop offset="55%" stop-color="#b45309"/>
      <stop offset="85%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#78350f"/>
    </linearGradient>
    <!-- 座舱防炫目玻璃渐变 -->
    <linearGradient id="${u}-glass" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#e0faff" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="#38bdf8" stop-opacity="0.82"/>
      <stop offset="100%" stop-color="#0b1e36" stop-opacity="0.96"/>
    </linearGradient>
    <!-- 轮胎橡胶径向渐变 -->
    <radialGradient id="${u}-tire">
      <stop offset="55%" stop-color="#1e2430"/>
      <stop offset="82%" stop-color="#0f131a"/>
      <stop offset="96%" stop-color="#283040"/>
      <stop offset="100%" stop-color="#07090e"/>
    </radialGradient>
    <!-- 氮气尾焰渐变 -->
    <linearGradient id="${u}-flame" x1="1" y1="0" x2="0" y2="0">
      ${flameStops}
    </linearGradient>
    <!-- 霓虹发光滤镜 -->
    <filter id="${u}-glow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="4.5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <!-- 镀铬零件投影 -->
    <filter id="${u}-chrome-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="#000000" flood-opacity="0.55"/>
    </filter>
  </defs>

  <!-- 赛道地面接触阴影与霓虹底盘反射 -->
  <ellipse cx="228" cy="174" rx="168" ry="13" fill="rgba(0,0,0,0.58)"/>
  <ellipse class="car-underglow" cx="228" cy="171" rx="142" ry="7" fill="${underColor}" opacity="0.38" filter="url(#${u}-glow)"/>

  <!-- 整体侧倾旋转层 (Roll / Tilt Layer) -->
  <g class="car-tilt" style="transform-origin:224px 136px">

    <!-- ==================== LAYER 1: 独立氮气尾焰层 (Nitro Flame Layer — 车尾向左侧 -X 猛烈喷射) ==================== -->
    <g class="car-flame" style="transform-origin:${bp.exhaust.x}px ${bp.exhaust.y}px" filter="url(#${u}-glow)">
      <!-- 外层超音速等离子火舌（向左侧 -X 延伸拉长） -->
      <path d="M ${bp.exhaust.x} ${bp.exhaust.y - 12}
               C ${bp.exhaust.x - 32} ${bp.exhaust.y - 20}, ${bp.exhaust.x - 74} ${bp.exhaust.y - 10}, -14 ${bp.exhaust.y}
               C ${bp.exhaust.x - 74} ${bp.exhaust.y + 10}, ${bp.exhaust.x - 32} ${bp.exhaust.y + 20}, ${bp.exhaust.x} ${bp.exhaust.y + 12} Z"
            fill="url(#${u}-flame)" opacity="0.96"/>
      <!-- 次外层后掠流光焰尾 -->
      <path d="M ${bp.exhaust.x} ${bp.exhaust.y - 8}
               C ${bp.exhaust.x - 24} ${bp.exhaust.y - 12}, ${bp.exhaust.x - 56} ${bp.exhaust.y - 5}, 0 ${bp.exhaust.y}
               C ${bp.exhaust.x - 56} ${bp.exhaust.y + 5}, ${bp.exhaust.x - 24} ${bp.exhaust.y + 12}, ${bp.exhaust.x} ${bp.exhaust.y + 8} Z"
            fill="url(#${u}-flame)" opacity="0.88"/>
      <!-- 高温白炽内芯 -->
      <path d="M ${bp.exhaust.x} ${bp.exhaust.y - 5.5}
               L ${Math.max(8, bp.exhaust.x - 52)} ${bp.exhaust.y}
               L ${bp.exhaust.x} ${bp.exhaust.y + 5.5} Z"
            fill="${flame.core}" opacity="0.95"/>
      <!-- 马赫环激波菱形晶格 (Shock Diamonds，沿左侧尾流排列) -->
      <polygon points="${bp.exhaust.x - 14},${bp.exhaust.y} ${bp.exhaust.x - 22},${bp.exhaust.y - 4.2} ${bp.exhaust.x - 30},${bp.exhaust.y} ${bp.exhaust.x - 22},${bp.exhaust.y + 4.2}"
               fill="${flame.diamond}" opacity="0.92"/>
      <polygon points="${bp.exhaust.x - 33},${bp.exhaust.y} ${bp.exhaust.x - 40},${bp.exhaust.y - 3.2} ${bp.exhaust.x - 47},${bp.exhaust.y} ${bp.exhaust.x - 40},${bp.exhaust.y + 3.2}"
               fill="#ffffff" opacity="0.88"/>
      <polygon points="${bp.exhaust.x - 49},${bp.exhaust.y} ${bp.exhaust.x - 54},${bp.exhaust.y - 2.2} ${bp.exhaust.x - 59},${bp.exhaust.y} ${bp.exhaust.x - 54},${bp.exhaust.y + 2.2}"
               fill="${flame.diamond}" opacity="0.78"/>
    </g>

    <!-- ==================== LAYER 2: 独立悬挂弹簧与刹车盘卡钳层 (Suspension Layer) ==================== -->
    <g class="car-suspension">
      ${this._suspensionUnit(bp.rearWheel.x, bp.rearWheel.y, bp.rearWheel.r, paint.accent)}
      ${this._suspensionUnit(bp.frontWheel.x, bp.frontWheel.y, bp.frontWheel.r, paint.accent)}
    </g>

    <!-- ==================== LAYER 3: 独立车身、尾翼与涂装层 (Body + Spoiler + Livery Layer) ==================== -->
    <g class="car-body" style="transform-origin:220px 140px">
      <!-- 独立尾翼改装层 (Spoiler Layer) -->
      <g class="car-spoiler">
        ${this._spoiler(bp.spoilerMount.x, bp.spoilerMount.y, paint)}
      </g>
      <!-- 车型专属矢量车身与涂装 -->
      ${bp.drawBody(u, paint)}
      <!-- 底盘霓虹灯管 -->
      <line x1="${bp.underGlow.x1}" y1="${bp.underGlow.y}" x2="${bp.underGlow.x2}" y2="${bp.underGlow.y}"
            stroke="${underColor}" stroke-width="2.8" stroke-linecap="round" opacity="0.92" filter="url(#${u}-glow)"/>
    </g>

    <!-- ==================== LAYER 4: 独立前后车轮旋转层 (Wheels Layer) ==================== -->
    <g class="car-wheels">
      ${this._wheel(bp.rearWheel.x, bp.rearWheel.y, bp.rearWheel.r)}
      ${this._wheel(bp.frontWheel.x, bp.frontWheel.y, bp.frontWheel.r)}
    </g>

  </g>
</svg>`;

    this.svg = this.container.querySelector('svg');
    this.bodyEl = this.svg.querySelector('.car-body');
    this.suspEl = this.svg.querySelector('.car-suspension');
    this.tiltEl = this.svg.querySelector('.car-tilt');
    this.flameEl = this.svg.querySelector('.car-flame');
    this.underglowEl = this.svg.querySelector('.car-underglow');
    this.wheelEls = Array.from(this.svg.querySelectorAll('.wheel-spin'));
  }

  /* -------------------------------------------------------------- */
  /* 独立悬挂减震筒 + 打孔通风刹车盘 + 竞速卡钳                        */
  /* -------------------------------------------------------------- */

  _suspensionUnit(x, y, r, caliperColor) {
    const discR = Math.round(r * 0.56);
    return `
      <g transform="translate(${x} ${y})">
        <!-- 螺旋避震弹簧 (Coilover Spring) -->
        <line x1="0" y1="${-r * 0.85}" x2="0" y2="0" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
        <path d="M -4 ${-r * 0.72} L 4 ${-r * 0.62} L -4 ${-r * 0.52} L 4 ${-r * 0.42} L -4 ${-r * 0.32}"
              fill="none" stroke="${caliperColor}" stroke-width="2" stroke-linejoin="round"/>
        <!-- 打孔通风碳陶刹车盘 -->
        <circle r="${discR}" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
        <circle r="${discR * 0.7}" fill="none" stroke="#1e293b" stroke-width="1.2" stroke-dasharray="3 3"/>
        <!-- 高性能四活塞刹车卡钳 (固定不随车轮旋转) -->
        <path d="M ${-discR - 2} -7 L ${-discR + 5} -9 L ${-discR + 5} 3 L ${-discR - 2} 2 Z"
              fill="#ff2a2a" stroke="#ffffff" stroke-width="0.8"/>
      </g>`;
  }

  /* -------------------------------------------------------------- */
  /* 4 款轮毂改装件                                                  */
  /* -------------------------------------------------------------- */

  _wheel(x, y, r) {
    const rimR = Math.round(r * 0.72);
    let spokes = '';

    switch (this.config.wheels) {
      case 'bbs-gold': {
        // BBS 金色 Y 字交叉网状轮毂
        for (let i = 0; i < 10; i++) {
          const a = i * 36;
          spokes += `<path d="M 0 -4 L -3 ${-rimR + 2} M 0 -4 L 3 ${-rimR + 2}" transform="rotate(${a})" stroke="#ffd54a" stroke-width="1.8" stroke-linecap="round"/>`;
        }
        spokes += `<circle r="${rimR}" fill="none" stroke="#fde047" stroke-width="2.4"/>`;
        spokes += `<circle r="6" fill="#b45309" stroke="#ffd54a" stroke-width="1.5"/>`;
        break;
      }
      case 'flame-blade': {
        // 风火轮火焰旋风刀锋轮毂
        for (let i = 0; i < 5; i++) {
          spokes += `<path d="M 0 -4 C 9 -8, 14 -14, 12 ${-rimR + 1} C 5 ${-rimR + 3}, 1 -13, -3 -5 Z"
                           transform="rotate(${i * 72})" fill="#ff7a18" stroke="#fde047" stroke-width="0.9"/>`;
        }
        spokes += `<circle r="${rimR}" fill="none" stroke="#ff7a18" stroke-width="2.2"/>`;
        spokes += `<circle r="5.5" fill="#fff" stroke="#ff7a18" stroke-width="1.5"/>`;
        break;
      }
      case 'neon-disc': {
        // 赛博霓虹涡扇发光封闭轮
        spokes = `
          <circle r="${rimR}" fill="#0d0b1e" stroke="#ff2bd6" stroke-width="2.6"/>
          <circle r="${rimR * 0.62}" fill="none" stroke="#35d6ff" stroke-width="2" stroke-dasharray="8 5"/>
          <path d="M ${-rimR + 3} 0 L ${rimR - 3} 0 M 0 ${-rimR + 3} L 0 ${rimR - 3}" stroke="#ff2bd6" stroke-width="1.8"/>
          <circle r="6" fill="#ff2bd6"/>
        `;
        break;
      }
      default: {
        // 经典五辐星形竞速轮毂 (five-spoke)
        for (let i = 0; i < 5; i++) {
          spokes += `<polygon points="-2.8,-5 2.8,-5 4.6,${-rimR + 1} -4.6,${-rimR + 1}" transform="rotate(${i * 72})" fill="#e2e8f0" stroke="#475569" stroke-width="0.8"/>`;
        }
        spokes += `<circle r="${rimR}" fill="none" stroke="#cbd5e1" stroke-width="2.2"/>`;
        spokes += `<circle r="5.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>`;
      }
    }

    return `
      <g class="wheel-unit" transform="translate(${x} ${y})">
        <!-- 热熔胎外圈 + 风火轮高速胎壁线 -->
        <circle r="${r}" fill="url(#${this.uid}-tire)" stroke="#090c12" stroke-width="2"/>
        <circle r="${r - 3.5}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" stroke-dasharray="14 8"/>
        <!-- 旋转轮毂层 -->
        <g class="wheel-spin" style="transform-origin:0px 0px">
          ${spokes}
        </g>
      </g>`;
  }

  /* -------------------------------------------------------------- */
  /* 4 款尾翼改装套件                                                */
  /* -------------------------------------------------------------- */

  _spoiler(mx, my, paint) {
    switch (this.config.spoiler) {
      case 'gt-wing':
        // GT3 鹅颈式高耸碳纤维大尾翼 (Swan-Neck GT Wing)
        return `
          <path d="M ${mx + 6} ${my + 8} C ${mx + 2} ${my - 14}, ${mx + 8} ${my - 24}, ${mx + 18} ${my - 22}
                   M ${mx + 26} ${my + 8} C ${mx + 22} ${my - 14}, ${mx + 28} ${my - 24}, ${mx + 36} ${my - 22}"
                fill="none" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M ${mx - 14} ${my - 22} L ${mx + 48} ${my - 26} L ${mx + 44} ${my - 16} L ${mx - 10} ${my - 14} Z"
                fill="#0f172a" stroke="${paint.trim}" stroke-width="1.6"/>
          <polygon points="${mx - 16},${my - 25} ${mx - 4},${my - 25} ${mx - 8},${my - 10} ${mx - 20},${my - 10}"
                   fill="${paint.accent}" stroke="#ffffff" stroke-width="1"/>
        `;
      case 'rocket-wing':
        // 风火轮双层火箭推进翼 (Twin-Deck Rocket Booster Wing)
        return `
          <path d="M ${mx + 4} ${my + 8} L ${mx - 6} ${my - 24} M ${mx + 28} ${my + 8} L ${mx + 20} ${my - 24}"
                stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
          <!-- 下层主翼 + 火箭助推筒 -->
          <path d="M ${mx - 20} ${my - 14} L ${mx + 44} ${my - 20} L ${mx + 40} ${my - 10} L ${mx - 16} ${my - 5} Z"
                fill="#ff7a18" stroke="#ffffff" stroke-width="1.4"/>
          <!-- 上层副翼 -->
          <path d="M ${mx - 24} ${my - 28} L ${mx + 38} ${my - 33} L ${mx + 34} ${my - 23} L ${mx - 20} ${my - 19} Z"
                fill="#1b6fff" stroke="#ffd54a" stroke-width="1.4"/>
          <rect x="${mx - 22}" y="${my - 18}" width="16" height="7" rx="3" fill="url(#${this.uid}-chrome)" stroke="#0f172a" stroke-width="1"/>
        `;
      case 'cyber-blade':
        // 赛博等离子光刃尾翼 (Cyber Laser Blade Wing)
        return `
          <path d="M ${mx + 2} ${my + 8} L ${mx - 12} ${my - 20} L ${mx + 8} ${my - 20} L ${mx + 22} ${my + 8} Z"
                fill="#0b0f1d" stroke="#35d6ff" stroke-width="1.5"/>
          <path d="M ${mx - 28} ${my - 18} L ${mx + 52} ${my - 30} L ${mx + 44} ${my - 18} L ${mx - 22} ${my - 8} Z"
                fill="#090d1a" stroke="#ff2bd6" stroke-width="2.2" filter="url(#${this.uid}-glow)"/>
          <line x1="${mx - 20}" y1="${my - 14}" x2="${mx + 44}" y2="${my - 24}" stroke="#ffffff" stroke-width="1.4"/>
        `;
      default:
        // 原厂运动小尾翼 (Stock Ducktail / Low Wing)
        return `
          <path d="M ${mx + 4} ${my + 6} L ${mx + 2} ${my - 6} M ${mx + 24} ${my + 6} L ${mx + 22} ${my - 6}"
                stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
          <path d="M ${mx - 8} ${my - 8} L ${mx + 36} ${my - 11} L ${mx + 34} ${my - 3} L ${mx - 6} ${my - 1} Z"
                fill="#111827" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/>
        `;
    }
  }

  /* -------------------------------------------------------------- */
  /* 弹簧物理姿态驱动                                                */
  /* -------------------------------------------------------------- */

  /** 起步 / 救车回正抬头 */
  wheelie() {
    this.pitch.impulse(-225);
    this.susp.impulse(-95);
    this.squash.set(1.13);
    this.boostTimer = Math.max(this.boostTimer, 0.75);
  }

  /** 答错轮胎打滑抖动 + 受击压弯 */
  skid() {
    this.tilt.impulse(rand(-320, 320));
    this.pitch.impulse(140);
    this.susp.impulse(135);
    this.squash.set(0.88);
  }

  /** 氮气罐合体射入引擎：抬头冲刺 + 排气管猛烈喷火 */
  boost() {
    this.wheelie();
    this.susp.impulse(-180);
    this.boostTimer = 1.15;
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
    this.spin = (this.spin + (speed * 1.45 + (this.reachMode ? 260 : 0)) * dt * 0.1) % 360;

    // 1. 引擎怠速震动 + Gear 7+ 随底鼓节拍律动 (Beat Pulse) + Reach 听牌蓄力高频颤动
    const bpmFreq = (114 + gear * 2.5) / 60;
    const autoBeat = gear >= 7 ? Math.pow(Math.max(0, Math.sin(this.time * Math.PI * 2 * bpmFreq)), 6) * (0.9 + (gear - 7) * 0.45) : 0;
    const reachJitter = this.reachMode ? Math.sin(this.time * 75) * 2.2 : 0;
    const idleBounce = Math.sin(this.time * (7 + gear * 1.6)) * (0.45 + gear * 0.14) - autoBeat * 3.8 + reachJitter;

    this.susp.setTarget(idleBounce);
    this.pitch.setTarget(this.reachMode ? -2.4 + Math.sin(this.time * 55) * 0.9 : -autoBeat * 1.4);
    this.tilt.setTarget(Math.sin(this.time * 0.9) * 1.1);
    this.squash.setTarget(1 + autoBeat * 0.035);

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
    if (this.suspEl) {
      this.suspEl.style.transform = `translateY(${(this.susp.value * 0.45).toFixed(2)}px)`;
    }
    if (this.tiltEl) {
      this.tiltEl.style.transform = `rotate(${this.tilt.value.toFixed(2)}deg)`;
    }
    if (this.flameEl) {
      const flicker = 0.78 + Math.sin(this.time * 48) * 0.15 + Math.random() * 0.22;
      const boostAdd = this.boostTimer > 0 ? 0.95 : this.reachMode ? 0.55 : 0;
      const powerX = clamp((0.55 + gear * 0.14 + boostAdd + autoBeat * 0.35) * flicker, 0.28, 2.35);
      const powerY = clamp(0.85 + (this.boostTimer > 0 ? 0.35 : 0) + Math.sin(this.time * 60) * 0.12, 0.7, 1.45);
      this.flameEl.style.transform = `scale(${powerX.toFixed(2)}, ${powerY.toFixed(2)})`;
      this.flameEl.style.opacity = String(clamp(0.38 + gear * 0.07 + boostAdd * 0.4, 0, 1));
    }
    if (this.underglowEl) {
      const glowAlpha = clamp(0.32 + gear * 0.04 + autoBeat * 0.25 + (this.boostTimer > 0 ? 0.25 : 0), 0.25, 0.9);
      this.underglowEl.setAttribute('opacity', glowAlpha.toFixed(2));
    }
    for (const w of this.wheelEls) {
      w.style.transform = `rotate(${this.spin.toFixed(1)}deg)`;
    }
  }

  destroy() {
    if (this.container) this.container.innerHTML = '';
  }
}
