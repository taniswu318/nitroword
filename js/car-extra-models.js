/**
 * car-extra-models.js — 6 款扩展高精度工业级分层 SVG 车模蓝图
 *
 * 复用主渲染管线 (car.js) 提供的 SVG <defs> ID：
 *   ${u}-paint / ${u}-spec / ${u}-carbon / ${u}-chrome / ${u}-gold-chrome
 *   ${u}-glass / ${u}-led-glow / ${u}-chrome-shadow / beam-grad
 */

/* ------------------------------------------------------------------ */
/* 本地工业细节辅助片段（独立内联，避免与 car.js 循环引用）             */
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
/* 6 款扩展车模高精度工业蓝图（车头朝右 +X，车身分布于 x: 44..424）       */
/* ------------------------------------------------------------------ */

export const EXTRA_CAR_BLUEPRINTS = {
  /* 1. 雷霆肌肉皮卡 (us-muscle-pickup) —— 经典美式肌肉皮卡 */
  'us-muscle-pickup': {
    rearWheel: { x: 114, y: 142, r: 31 },
    frontWheel: { x: 334, y: 142, r: 31 },
    exhaust: { x: 54, y: 132 },
    engine: { x: 326, y: 94 },
    spoilerMount: { x: 74, y: 94 },
    underGlow: { x1: 80, x2: 368, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维前唇下护板、后扩散底梁与重型侧踏杠底架 -->
        <path d="M 52 138 L 76 149 L 374 149 L 404 141 L 398 130 L 58 130 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 开放式货斗内壁凹槽 + 双发发光氮气罐 (NOS) -->
        <path d="M 66 95 L 172 95 L 172 108 L 68 108 Z"
              fill="#070b14" stroke="#334155" stroke-width="1.1"/>
        <g filter="url(#${u}-led-glow)">
          <rect x="88" y="84" width="42" height="10" rx="4.5" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1.1"/>
          <rect x="94" y="86.5" width="26" height="3.2" rx="1.5" fill="#7dd3fc"/>
          <rect x="128" y="85.5" width="7" height="7" rx="1.5" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.8"/>
          <rect x="96" y="74" width="38" height="9.5" rx="4.2" fill="#0284c7" stroke="#bae6fd" stroke-width="1.1"/>
          <rect x="102" y="76.2" width="22" height="3" rx="1.4" fill="#e0f2fe"/>
          <rect x="132" y="75.5" width="6.5" height="6.5" rx="1.5" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.8"/>
        </g>
        <line x1="103" y1="73" x2="103" y2="95" stroke="url(#${u}-chrome)" stroke-width="2.2"/>
        <line x1="121" y1="73" x2="121" y2="95" stroke="url(#${u}-chrome)" stroke-width="2.2"/>
        <!-- 镀铬防滚龙门架与车顶越野射灯组 -->
        <g filter="url(#${u}-chrome-shadow)">
          <path d="M 142 96 L 164 53 L 182 53 L 174 96"
                fill="none" stroke="url(#${u}-chrome)" stroke-width="5.2" stroke-linejoin="round" stroke-linecap="round"/>
          <line x1="149" y1="81" x2="176" y2="81" stroke="url(#${u}-chrome)" stroke-width="3.6"/>
          <rect x="164" y="45" width="12" height="8" rx="2" fill="#1e293b" stroke="url(#${u}-chrome)" stroke-width="1.2"/>
          <rect x="178" y="45" width="12" height="8" rx="2" fill="#1e293b" stroke="url(#${u}-chrome)" stroke-width="1.2"/>
        </g>
        <g filter="url(#${u}-led-glow)">
          <circle cx="174" cy="49" r="2.6" fill="#fef08a"/>
          <circle cx="188" cy="49" r="2.6" fill="#fef08a"/>
        </g>
        <!-- 美式肌肉皮卡主金属漆车身（高耸方正机盖 + 隆起进气鼓包 + 精密圆形轮拱切割） -->
        <path d="M 56 136 L 60 95 L 176 95 L 184 57 L 266 57 L 296 90 L 352 84 L 380 94 L 402 100 L 404 138 L 370 142
                 A 36 36 0 0 0 298 142 L 150 142 A 36 36 0 0 0 78 142 L 56 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 清漆曲面径向高光层 -->
        <path d="M 60 95 L 176 95 L 184 57 L 266 57 L 296 90 L 352 84 L 402 100 L 403 116 L 59 116 Z"
              fill="url(#${u}-spec)" opacity="0.86"/>
        <!-- 肌肉腰线折棱与机盖机械锁销 (Hood Pins) -->
        <path d="M 62 104 L 180 104 L 298 96 L 398 103" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.3"/>
        <path d="M 304 92 L 352 86 L 374 94 L 306 96 Z" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.32)" stroke-width="0.9"/>
        <g stroke="url(#${u}-chrome)" stroke-width="1.3">
          <circle cx="384" cy="96" r="2.4" fill="#0f172a"/>
          <line x1="384" y1="96" x2="391" y2="98"/>
          <circle cx="368" cy="94" r="2.2" fill="#0f172a"/>
          <line x1="368" y1="94" x2="374" y2="96"/>
        </g>
        <!-- 经典美式粗犷双色竞速条纹拉花 -->
        <g class="car-livery">
          <path d="M 64 114 L 396 114 L 396 125 L 64 125 Z" fill="${p.accent}" opacity="0.92"/>
          <path d="M 64 127 L 396 127 L 396 131 L 64 131 Z" fill="${p.trim}" opacity="0.92"/>
          <path d="M 294 94 L 376 94 L 368 101 L 298 101 Z" fill="${p.trim}" opacity="0.88"/>
        </g>
        <!-- 车门缝线、货斗分缝、外拉门把手与轮眉高光轮廓 -->
        <path d="M 176 95 L 176 140 M 192 95 L 190 140 M 286 92 L 288 140" fill="none" stroke="rgba(6,10,20,0.75)" stroke-width="1.4"/>
        <rect x="200" y="107" width="15" height="3.2" rx="1.5" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.7"/>
        <path d="M 76 141 A 38 38 0 0 1 152 141 M 296 141 A 38 38 0 0 1 372 141"
              fill="none" stroke="url(#${u}-carbon)" stroke-width="3.2"/>
        <!-- 镀铬侧踏步杠 (Side Step Rail) -->
        <g filter="url(#${u}-chrome-shadow)">
          <rect x="164" y="142" width="122" height="5.5" rx="2.7" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
          <line x1="176" y1="143.8" x2="274" y2="143.8" stroke="#1e293b" stroke-width="1.2"/>
        </g>
        <!-- 方正驾驶室防炫目玻璃 + 斜切反光 -->
        <path d="M 189 62 L 263 62 L 290 91 L 185 91 Z" fill="url(#${u}-glass)" stroke="#d8f3ff" stroke-width="1.4"/>
        ${glassSheen('198,63 216,63 198,90 187,90', '224,63 234,63 216,90 206,90')}
        <line x1="234" y1="62" x2="232" y2="91" stroke="#090d16" stroke-width="3.6"/>
        <!-- 镀铬横条肌肉前格栅 + 重型镀铬前保险杠 -->
        <g filter="url(#${u}-chrome-shadow)">
          <rect x="394" y="102" width="14" height="24" rx="2.5" fill="#090d16" stroke="url(#${u}-chrome)" stroke-width="1.6"/>
          <line x1="395" y1="108" x2="407" y2="108" stroke="url(#${u}-chrome)" stroke-width="2.2"/>
          <line x1="395" y1="114" x2="407" y2="114" stroke="url(#${u}-chrome)" stroke-width="2.2"/>
          <line x1="395" y1="120" x2="407" y2="120" stroke="url(#${u}-chrome)" stroke-width="2.2"/>
          <rect x="394" y="128" width="16" height="9" rx="2.5" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.1"/>
        </g>
        <!-- 堆叠双出镀铬排气管（与 exhaust {x:54, y:132} 对齐） -->
        <rect x="46" y="123" width="16" height="6" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <rect x="46" y="131" width="18" height="6.5" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <!-- 前后矩阵 LED 大灯与竖向尾灯 -->
        ${headlightBeam(404, 112)}
        <g filter="url(#${u}-led-glow)">
          <rect x="386" y="103" width="14" height="12" rx="2" fill="#38bdf8" stroke="#ffffff" stroke-width="1"/>
          <rect x="389" y="105.5" width="9" height="3" rx="1" fill="#ffffff"/>
          <rect x="389" y="110" width="9" height="3" rx="1" fill="#ffffff"/>
          <rect x="55" y="99" width="6.5" height="20" rx="2" fill="#ff1744"/>
          <rect x="57" y="102" width="2.8" height="14" rx="1" fill="#ffd6de"/>
        </g>
      `;
    },
  },

  /* 2. 赤影跳灯跑车 (jdm-popup) —— 90年代经典日式 JDM 跳灯溜背跑车 */
  'jdm-popup': {
    rearWheel: { x: 118, y: 144, r: 28 },
    frontWheel: { x: 330, y: 144, r: 28 },
    exhaust: { x: 54, y: 136 },
    engine: { x: 328, y: 104 },
    spoilerMount: { x: 74, y: 95 },
    underGlow: { x1: 82, x2: 368, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 碳纤维前唇、侧裙与后下扩散器 -->
        <path d="M 52 140 L 82 150 L 372 150 L 408 142 L 398 133 L 58 133 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.1"/>
        <line x1="154" y1="147" x2="294" y2="147" stroke="${p.accent}" stroke-width="1.5" opacity="0.85"/>
        <!-- 90年代 JDM 楔形溜背宽体金属漆车身 -->
        <path d="M 58 137 L 62 98 L 116 94 L 166 66 L 244 66 L 288 94 L 386 102 L 402 122 L 396 141 L 363 144
                 A 33 33 0 0 0 297 144 L 151 144 A 33 33 0 0 0 85 144 L 58 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.48)" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 62 98 L 116 94 L 166 66 L 244 66 L 288 94 L 386 102 L 398 118 L 60 118 Z"
              fill="url(#${u}-spec)" opacity="0.85"/>
        <!-- 碳纤维双百叶散热引擎盖 -->
        <polygon points="294,95 362,100 356,107 288,103" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.3)" stroke-width="0.9"/>
        <g stroke="#090d16" stroke-width="1.6" stroke-linecap="round">
          <line x1="316" y1="98" x2="322" y2="103"/>
          <line x1="326" y1="99" x2="332" y2="104"/>
          <line x1="336" y1="100" x2="342" y2="105"/>
        </g>
        <!-- 宽体轮眉外抛弧线与侧肩流线 -->
        <path d="M 68 102 C 148 96, 268 98, 384 109" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="1.2"/>
        <path d="M 81 142 A 37 37 0 0 1 155 142 M 293 142 A 37 37 0 0 1 367 142"
              fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="2.6"/>
        <!-- 日式街头竞速斜切侧条纹拉花 -->
        <g class="car-livery">
          <polygon points="146,120 296,112 290,122 142,129" fill="${p.accent}" opacity="0.92"/>
          <polygon points="154,129 286,123 280,129 150,134" fill="${p.trim}" opacity="0.9"/>
          <polygon points="298,112 316,111 304,128 286,129" fill="${p.trim}" opacity="0.92"/>
          <polygon points="320,111 330,110 318,127 308,128" fill="${p.accent}" opacity="0.9"/>
        </g>
        <!-- 车门缝线、隐藏把手与翼子板导流腮 -->
        <path d="M 186 95 L 182 141 M 276 95 L 280 141" fill="none" stroke="rgba(6,10,20,0.74)" stroke-width="1.3"/>
        <rect x="192" y="108" width="13" height="2.6" rx="1.3" fill="#0b101d" stroke="rgba(255,255,255,0.42)" stroke-width="0.6"/>
        <polygon points="282,108 294,109 290,122 278,121" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.25)" stroke-width="0.8"/>
        <!-- 熏黑 B 柱环绕式 Fastback 溜背车窗 + 斜切反光 -->
        <path d="M 118 94 L 168 69 L 242 69 L 278 94 Z" fill="url(#${u}-glass)" stroke="#d8f3ff" stroke-width="1.4"/>
        ${glassSheen('174,70 194,70 170,93 152,93', '202,70 212,70 188,93 178,93')}
        <polygon points="200,69 212,69 206,94 194,94" fill="#090d16"/>
        <line x1="158" y1="74" x2="132" y2="94" stroke="#090d16" stroke-width="2.4"/>
        <!-- 标志性升起式 JDM 跳灯灯壳 + 双透镜大灯与光束 -->
        <path d="M 366 101 L 372 87 L 393 89 L 394 104 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.58)" stroke-width="1.3" stroke-linejoin="round"/>
        <rect x="387" y="90" width="7.5" height="13" rx="1.5" fill="#0b1220" stroke="#cbd5e1" stroke-width="0.9"/>
        ${headlightBeam(395, 96)}
        <g filter="url(#${u}-led-glow)">
          <circle cx="390.5" cy="93.5" r="2.2" fill="#e0faff" stroke="#38bdf8" stroke-width="0.8"/>
          <circle cx="390.5" cy="99.5" r="2.2" fill="#e0faff" stroke="#38bdf8" stroke-width="0.8"/>
          <!-- 贯穿式熏黑红光尾灯组 + 转向橙灯 -->
          <rect x="57" y="102" width="16" height="9" rx="2" fill="#ff1744"/>
          <line x1="59" y1="106.5" x2="71" y2="106.5" stroke="#ffd6de" stroke-width="1.5"/>
          <rect x="58" y="112" width="10" height="3.2" rx="1" fill="#f59e0b"/>
        </g>
        <!-- 前包围中冷气坝 -->
        <rect x="380" y="124" width="16" height="12" rx="2" fill="#090d16" stroke="#334155" stroke-width="1"/>
        <line x1="382" y1="128" x2="394" y2="128" stroke="#475569" stroke-width="1.1"/>
        <line x1="382" y1="132" x2="394" y2="132" stroke="#475569" stroke-width="1.1"/>
        <!-- 斜出烧蓝钛合金炮筒排气管（与 exhaust {x:54, y:136} 对齐） -->
        <g transform="rotate(-10 55 136)">
          <rect x="45" y="131" width="19" height="9.5" rx="2.5" fill="url(#${u}-chrome)" stroke="#38bdf8" stroke-width="1.5"/>
          <line x1="47" y1="132" x2="47" y2="139.5" stroke="#a855f7" stroke-width="2"/>
        </g>
      `;
    },
  },

  /* 3. 泰坦装甲越野 (armor-offroad) —— 重型装甲越野 4x4 */
  'armor-offroad': {
    rearWheel: { x: 114, y: 139, r: 34 },
    frontWheel: { x: 330, y: 139, r: 34 },
    exhaust: { x: 54, y: 124 },
    engine: { x: 320, y: 84 },
    spoilerMount: { x: 80, y: 66 },
    underGlow: { x1: 76, x2: 366, y: 148 },
    drawBody(u, p) {
      return `
        <!-- 高离地间隙重型碳纤维底盘护甲与下摆臂托架 -->
        <path d="M 60 126 L 82 138 L 366 138 L 392 126 L 386 116 L 64 116 Z"
              fill="url(#${u}-carbon)" stroke="#475569" stroke-width="1.3"/>
        <rect x="156" y="130" width="132" height="6" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
        <!-- 尾部外挂全尺寸装甲备胎 -->
        <g filter="url(#${u}-chrome-shadow)">
          <rect x="46" y="76" width="18" height="42" rx="5" fill="#0b101d" stroke="#334155" stroke-width="1.4"/>
          <path d="M 48 82 H 55 M 48 90 H 55 M 48 98 H 55 M 48 106 H 55 M 48 113 H 55" stroke="#1e293b" stroke-width="2.2"/>
          <rect x="52" y="88" width="10" height="18" rx="2" fill="url(#${u}-carbon)" stroke="url(#${u}-chrome)" stroke-width="1.1"/>
        </g>
        <!-- 车顶重型行李架 + 4 联装越野 LED 探照灯条 -->
        <path d="M 140 53 L 266 53 L 270 59 L 136 59 Z" fill="url(#${u}-carbon)" stroke="#64748b" stroke-width="1.2"/>
        <line x1="152" y1="53" x2="152" y2="59" stroke="#94a3b8" stroke-width="2"/>
        <line x1="192" y1="53" x2="192" y2="59" stroke="#94a3b8" stroke-width="2"/>
        <line x1="232" y1="53" x2="232" y2="59" stroke="#94a3b8" stroke-width="2"/>
        <g filter="url(#${u}-led-glow)">
          <rect x="242" y="44" width="24" height="9" rx="2.5" fill="#0f172a" stroke="#cbd5e1" stroke-width="1.1"/>
          <circle cx="246.5" cy="48.5" r="2" fill="#fef08a"/>
          <circle cx="251.5" cy="48.5" r="2" fill="#ffffff"/>
          <circle cx="256.5" cy="48.5" r="2" fill="#ffffff"/>
          <circle cx="261.5" cy="48.5" r="2" fill="#fef08a"/>
        </g>
        <!-- 多面倾角防弹装甲车身 + 巨大梯形高离地轮拱开口 -->
        <path d="M 60 128 L 66 84 L 84 64 L 138 60 L 268 60 L 296 84 L 378 88 L 398 106 L 394 128 L 369 138
                 A 39 39 0 0 0 291 138 L 153 138 A 39 39 0 0 0 75 138 L 60 132 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.52)" stroke-width="1.5" stroke-linejoin="bevel"/>
        <path d="M 66 84 L 84 64 L 268 60 L 296 84 L 378 88 L 394 106 L 64 106 Z"
              fill="url(#${u}-spec)" opacity="0.82"/>
        <!-- 装甲强化轮眉护板 -->
        <path d="M 73 137 A 41 41 0 0 1 155 137 M 289 137 A 41 41 0 0 1 371 137"
              fill="none" stroke="url(#${u}-carbon)" stroke-width="4.5"/>
        <!-- 倾角防弹装甲分割线 + 铆钉阵列 + 迷彩战术拉花 -->
        <g class="car-livery">
          <polygon points="148,108 288,106 278,124 156,124" fill="url(#${u}-carbon)" stroke="${p.trim}" stroke-width="1.2"/>
          <polygon points="154,96 276,94 268,103 152,103" fill="${p.accent}" opacity="0.9"/>
          <polygon points="296,92 368,94 358,100 298,99" fill="${p.trim}" opacity="0.85"/>
        </g>
        <path d="M 150 86 L 146 130 M 214 86 L 214 130 M 282 86 L 288 130"
              fill="none" stroke="#090d16" stroke-width="1.7"/>
        <g fill="#cbd5e1" opacity="0.82">
          <circle cx="154" cy="90" r="1.2"/><circle cx="154" cy="104" r="1.2"/><circle cx="154" cy="126" r="1.2"/>
          <circle cx="208" cy="90" r="1.2"/><circle cx="208" cy="126" r="1.2"/>
          <circle cx="278" cy="90" r="1.2"/><circle cx="278" cy="126" r="1.2"/>
          <circle cx="304" cy="91" r="1.2"/><circle cx="334" cy="92" r="1.2"/><circle cx="364" cy="93" r="1.2"/>
        </g>
        <!-- 防弹狭缝式观测车窗 + 装甲窗框 -->
        <path d="M 88 68 L 136 65 L 138 83 L 82 83 Z" fill="url(#${u}-glass)" stroke="#94a3b8" stroke-width="1.8"/>
        <path d="M 148 66 L 208 66 L 208 83 L 148 83 Z" fill="url(#${u}-glass)" stroke="#94a3b8" stroke-width="1.8"/>
        <path d="M 218 66 L 263 66 L 286 84 L 218 84 Z" fill="url(#${u}-glass)" stroke="#94a3b8" stroke-width="1.8"/>
        ${glassSheen('156,67 172,67 160,82 149,82', '226,67 242,67 230,83 219,83')}
        <!-- A 柱涉水高位进气喉 (Snorkel) -->
        <path d="M 294 94 L 280 78 L 274 56 L 282 54 L 288 75 L 302 92 Z"
              fill="#090d16" stroke="#475569" stroke-width="1.2" stroke-linejoin="round"/>
        <rect x="271" y="51" width="12" height="6" rx="1.5" fill="url(#${u}-carbon)" stroke="#94a3b8" stroke-width="1"/>
        <!-- 车头重型防撞牛栏杆 (Bullbar) + 电动绞盘 -->
        <g filter="url(#${u}-chrome-shadow)">
          <path d="M 388 128 L 414 128 L 418 112 L 408 92 L 386 92"
                fill="none" stroke="#94a3b8" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round"/>
          <line x1="394" y1="106" x2="416" y2="106" stroke="#cbd5e1" stroke-width="2.6"/>
          <rect x="396" y="114" width="14" height="10" rx="2" fill="#1e293b" stroke="url(#${u}-chrome)" stroke-width="1.2"/>
          <circle cx="412" cy="119" r="3" fill="${p.accent}" stroke="#ffffff" stroke-width="0.8"/>
        </g>
        <!-- 前后重装 LED 灯组与尾排（与 exhaust {x:54, y:124} 对齐） -->
        ${headlightBeam(402, 98)}
        <g filter="url(#${u}-led-glow)">
          <rect x="382" y="93" width="14" height="9" rx="1.8" fill="#38bdf8" stroke="#ffffff" stroke-width="1"/>
          <rect x="385" y="95.5" width="8" height="4" rx="1" fill="#ffffff"/>
          <rect x="59" y="88" width="5.5" height="15" rx="1.5" fill="#ff1744"/>
        </g>
        <rect x="46" y="120" width="17" height="7.5" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.1"/>
      `;
    },
  },

  /* 4. 银箭勒芒 66 (retro-lemans) —— 1960s 经典复古勒芒耐力赛车 */
  'retro-lemans': {
    rearWheel: { x: 116, y: 144, r: 30 },
    frontWheel: { x: 330, y: 144, r: 28 },
    exhaust: { x: 52, y: 132 },
    engine: { x: 162, y: 96 },
    spoilerMount: { x: 74, y: 96 },
    underGlow: { x1: 80, x2: 366, y: 151 },
    drawBody(u, p) {
      return `
        <!-- 复古铝制碳纤导流下护裙 -->
        <path d="M 52 139 L 80 148 L 368 148 L 404 140 L 396 132 L 56 132 Z"
              fill="url(#${u}-carbon)" stroke="#475569" stroke-width="1.1"/>
        <!-- 1960s GT40 / 917 经典长尾 Kamm-tail 金属漆流线车身 -->
        <path d="M 54 134 L 58 95 L 146 93 C 164 70, 192 64, 232 64 C 266 64, 286 78, 306 96
                 C 346 98, 386 108, 410 128 L 402 140 L 363 144
                 A 33 33 0 0 0 297 144 L 151 144 A 35 35 0 0 0 81 144 L 54 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.52)" stroke-width="1.4" stroke-linejoin="round"/>
        <!-- 清漆曲面径向高光反射 -->
        <path d="M 58 95 L 146 93 C 164 70, 192 64, 232 64 C 266 64, 286 78, 306 96 C 346 98, 386 108, 404 123 L 57 120 Z"
              fill="url(#${u}-spec)" opacity="0.88"/>
        <!-- 后置引擎盖百叶散热窗 + 外露镀铬机械喇叭进气口 (Velocity Stacks) -->
        <path d="M 78 93 L 144 93 L 138 102 L 72 102 Z" fill="#090d16" stroke="rgba(255,255,255,0.3)" stroke-width="0.9"/>
        <g stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round">
          <line x1="86" y1="95" x2="90" y2="100"/><line x1="95" y1="95" x2="99" y2="100"/>
          <line x1="104" y1="95" x2="108" y2="100"/><line x1="113" y1="95" x2="117" y2="100"/>
        </g>
        <g filter="url(#${u}-chrome-shadow)">
          <path d="M 134 95 L 132 84 L 140 84 L 139 95 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.8"/>
          <path d="M 144 95 L 142 83 L 150 83 L 149 95 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.8"/>
          <path d="M 154 95 L 152 84 L 160 84 L 159 95 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.8"/>
          <ellipse cx="136" cy="84" rx="4" ry="1.6" fill="#1e293b" stroke="#ffffff" stroke-width="0.7"/>
          <ellipse cx="146" cy="83" rx="4" ry="1.6" fill="#1e293b" stroke="#ffffff" stroke-width="0.7"/>
          <ellipse cx="156" cy="84" rx="4" ry="1.6" fill="#1e293b" stroke="#ffffff" stroke-width="0.7"/>
        </g>
        <!-- 复古双道耐力赛条纹 + 经典白色圆形 66 赛号牌 -->
        <g class="car-livery">
          <path d="M 58 112 L 386 116 L 382 121 L 58 117 Z" fill="${p.accent}" opacity="0.92"/>
          <path d="M 58 120 L 380 123 L 376 127 L 58 124 Z" fill="${p.trim}" opacity="0.9"/>
          <circle cx="224" cy="118" r="14.5" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8"/>
          <text x="224" y="123" font-size="13.5" font-weight="900" text-anchor="middle" fill="#0f172a" font-family="Arial Black, system-ui">66</text>
        </g>
        <!-- 侧身进气导风槽 (Side Air Scoop) 与车门缝线 -->
        <path d="M 146 105 L 178 103 L 172 126 L 142 124 Z" fill="#090d16" stroke="rgba(255,255,255,0.4)" stroke-width="1.1"/>
        <line x1="154" y1="110" x2="174" y2="110" stroke="${p.trim}" stroke-width="1.5"/>
        <line x1="152" y1="118" x2="172" y2="118" stroke="${p.trim}" stroke-width="1.5"/>
        <path d="M 186 95 L 182 140 M 274 96 L 278 140" fill="none" stroke="rgba(6,10,20,0.72)" stroke-width="1.3"/>
        <rect x="194" y="106" width="12" height="2.6" rx="1.3" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.6"/>
        <!-- 气泡弧形挡风座舱玻璃与防滚架 -->
        <path d="M 162 93 C 176 70, 200 67, 238 67 C 264 67, 282 78, 298 96 L 162 96 Z"
              fill="url(#${u}-glass)" stroke="#e2f2ff" stroke-width="1.4"/>
        ${glassSheen('182,69 202,68 180,95 166,95', '210,68 220,68 198,95 188,95')}
        <line x1="228" y1="67" x2="224" y2="96" stroke="#090d16" stroke-width="3.2"/>
        <!-- 透明整流罩双圆复古耐力赛大灯 + 尾灯 -->
        ${headlightBeam(396, 115)}
        <path d="M 366 106 C 378 107, 392 111, 398 122 L 368 122 Z"
              fill="url(#${u}-glass)" stroke="#e0f2fe" stroke-width="1.2" opacity="0.85"/>
        <g filter="url(#${u}-led-glow)">
          <circle cx="376" cy="115" r="4.2" fill="#fef08a" stroke="#ffffff" stroke-width="1"/>
          <circle cx="387" cy="117" r="3.6" fill="#fef08a" stroke="#ffffff" stroke-width="1"/>
          <circle cx="62" cy="107" r="4.8" fill="#ff1744" stroke="#ffd6de" stroke-width="1"/>
          <circle cx="73" cy="108" r="3.6" fill="#ff1744" stroke="#ffd6de" stroke-width="0.9"/>
        </g>
        <!-- 中低双出复古扩口喇叭排气管 (Megaphones，与 exhaust {x:52, y:132} 对齐) -->
        <path d="M 44 127 L 64 129 L 64 134 L 44 136 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
        <path d="M 46 135 L 66 136 L 66 140 L 46 142 Z" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1"/>
      `;
    },
  },

  /* 5. 量子磁浮概念车 (future-maglev) —— 未来磁悬浮气动概念超跑 */
  'future-maglev': {
    rearWheel: { x: 116, y: 146, r: 25 },
    frontWheel: { x: 332, y: 146, r: 25 },
    exhaust: { x: 50, y: 124 },
    engine: { x: 224, y: 94 },
    spoilerMount: { x: 76, y: 88 },
    underGlow: { x1: 72, x2: 378, y: 156, forceNeon: '#35d6ff' },
    drawBody(u, p) {
      return `
        <!-- 底部双组青色量子磁浮线圈环 (Maglev Levitation Coils) -->
        <g filter="url(#${u}-led-glow)">
          <ellipse cx="182" cy="153" rx="34" ry="4" fill="none" stroke="#35d6ff" stroke-width="2.2"/>
          <ellipse cx="182" cy="153" rx="22" ry="2.2" fill="#bae6fd" opacity="0.75"/>
          <ellipse cx="268" cy="153" rx="34" ry="4" fill="none" stroke="#35d6ff" stroke-width="2.2"/>
          <ellipse cx="268" cy="153" rx="22" ry="2.2" fill="#bae6fd" opacity="0.75"/>
        </g>
        <!-- 气动悬浮底盘扩散导流板 -->
        <path d="M 52 135 L 82 148 L 368 148 L 408 134 L 392 126 L 62 126 Z"
              fill="url(#${u}-carbon)" stroke="#35d6ff" stroke-width="1.2"/>
        <!-- 未来水滴形流线气动飞梭车身 + 半遮罩气动轮舱（完整露出定制轮毂） -->
        <path d="M 52 128 C 58 100, 88 88, 134 88 L 310 88 C 354 90, 394 102, 414 121
                 L 402 138 L 362 144 A 30 30 0 0 0 302 144 L 146 144 A 30 30 0 0 0 86 144 L 54 136 Z"
              fill="url(#${u}-paint)" stroke="#a5f3fc" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 64 104 C 98 88, 140 88, 310 88 C 352 90, 390 102, 410 119 L 58 119 Z"
              fill="url(#${u}-spec)" opacity="0.9"/>
        <!-- 半遮罩气动轮舱碳纤维上唇 -->
        <path d="M 82 134 A 34 34 0 0 1 150 134 L 144 128 A 28 28 0 0 0 88 128 Z"
              fill="url(#${u}-carbon)" stroke="#35d6ff" stroke-width="1.1"/>
        <path d="M 298 134 A 34 34 0 0 1 366 134 L 360 128 A 28 28 0 0 0 304 128 Z"
              fill="url(#${u}-carbon)" stroke="#35d6ff" stroke-width="1.1"/>
        <!-- 车头分层等离子进气导流翼片 (Split Plasma Intake Fins) -->
        <path d="M 358 114 L 412 119 L 404 127 L 354 124 Z" fill="url(#${u}-carbon)" stroke="#35d6ff" stroke-width="1.1"/>
        <path d="M 364 127 L 408 129 L 400 136 L 360 135 Z" fill="#090d1a" stroke="${p.trim}" stroke-width="1.1"/>
        <!-- 全景流线气泡座舱玻璃 + 斜切反光 -->
        <path d="M 138 92 C 166 56, 256 54, 306 94 L 138 94 Z"
              fill="url(#${u}-glass)" stroke="#7dd3fc" stroke-width="1.6"/>
        ${glassSheen('174,64 198,62 174,93 154,93', '208,62 222,63 198,93 184,93')}
        <path d="M 226 61 L 236 94" stroke="#090d16" stroke-width="2.4"/>
        <!-- 车身量子涂装与侧翼能量导管 -->
        <g class="car-livery">
          <path d="M 148 114 L 298 110 L 310 124 L 144 128 Z" fill="#090d1a" stroke="${p.accent}" stroke-width="1.1"/>
          <path d="M 96 100 L 142 96 L 136 105 L 92 107 Z" fill="${p.trim}" opacity="0.88"/>
        </g>
        <g filter="url(#${u}-led-glow)">
          <line x1="152" y1="120" x2="296" y2="117" stroke="#35d6ff" stroke-width="2.8" stroke-linecap="round"/>
          <line x1="154" y1="120" x2="294" y2="117" stroke="#ffffff" stroke-width="1"/>
          <circle cx="224" cy="118.5" r="4.8" fill="#0f172a" stroke="#35d6ff" stroke-width="1.8"/>
          <circle cx="224" cy="118.5" r="2.2" fill="#ffffff"/>
        </g>
        <!-- 未来激光狭缝前大灯 + 尾翼量子等离子推进喷口（与 exhaust {x:50, y:124} 对齐） -->
        ${headlightBeam(410, 118)}
        <g filter="url(#${u}-led-glow)">
          <polyline points="376,110 411,117 386,120" fill="none" stroke="#35d6ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <polyline points="380,111 409,117 388,119" fill="none" stroke="#ffffff" stroke-width="1.2"/>
          <line x1="56" y1="106" x2="54" y2="118" stroke="#ff2bd6" stroke-width="3.6" stroke-linecap="round"/>
        </g>
        <path d="M 44 117 L 60 115 L 60 133 L 44 131 Z"
              fill="#090d1a" stroke="#35d6ff" stroke-width="1.8" filter="url(#${u}-led-glow)"/>
      `;
    },
  },

  /* 6. 双子音速喷气车 (twin-jet-racer) —— 风火轮风格双体喷气陆地极速赛车 */
  'twin-jet-racer': {
    rearWheel: { x: 112, y: 144, r: 30 },
    frontWheel: { x: 336, y: 146, r: 26 },
    exhaust: { x: 48, y: 122 },
    engine: { x: 204, y: 90 },
    spoilerMount: { x: 72, y: 86 },
    underGlow: { x1: 78, x2: 372, y: 152, forceNeon: '#ff7a18' },
    drawBody(u, p) {
      return `
        <!-- 上侧远端喷气短舱与后掠双垂尾远端尾翼（透视层次） -->
        <path d="M 88 86 L 138 82 L 306 84 L 318 98 L 92 102 Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.42)" stroke-width="1.2"/>
        <path d="M 74 88 L 62 46 L 94 46 L 122 86 Z"
              fill="url(#${u}-carbon)" stroke="${p.trim}" stroke-width="1.3" stroke-linejoin="round"/>
        <line x1="68" y1="50" x2="90" y2="50" stroke="${p.accent}" stroke-width="2.2"/>
        <!-- 上侧涡轮进气口与发光压缩机锥体 -->
        <g filter="url(#${u}-chrome-shadow)">
          <ellipse cx="308" cy="91" rx="7" ry="9" fill="#090d16" stroke="url(#${u}-chrome)" stroke-width="2.2"/>
          <circle cx="308" cy="91" r="3.4" fill="#ff7a18" filter="url(#${u}-led-glow)"/>
        </g>
        <!-- 底盘碳纤维文丘里分流板 -->
        <path d="M 52 138 L 80 148 L 368 148 L 396 138 L 382 128 L 56 128 Z"
              fill="url(#${u}-carbon)" stroke="#ff7a18" stroke-width="1.2"/>
        <!-- 主双体喷气机翼机身 + 针状空速管尖鼻锥 (Needle Pitot Nosecone) -->
        <path d="M 54 134 L 58 98 L 166 96 L 312 100 L 382 114 L 422 124 L 386 136 L 367 145
                 A 31 31 0 0 0 305 145 L 147 145 A 35 35 0 0 0 77 145 L 54 138 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.55)" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 58 98 L 166 96 L 312 100 L 382 114 L 414 123 L 58 120 Z"
              fill="url(#${u}-spec)" opacity="0.88"/>
        <!-- 前景近端后掠三角垂直尾翼 -->
        <path d="M 86 98 L 76 54 L 106 54 L 136 98 Z"
              fill="url(#${u}-paint)" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="81,58 103,58 126,95 110,95" fill="${p.accent}" opacity="0.9"/>
        <!-- 中央战斗机气泡座舱桥 + HUD 框 -->
        <path d="M 184 98 C 198 66, 250 64, 290 98 Z"
              fill="url(#${u}-glass)" stroke="#e0f2fe" stroke-width="1.5"/>
        ${glassSheen('204,74 224,72 204,97 188,97', '232,72 244,74 224,97 212,97')}
        <line x1="242" y1="69" x2="246" y2="98" stroke="#090d16" stroke-width="2.6"/>
        <!-- 前景主涡轮喷气短舱 + 镀铬环形进气道与发光压缩机核心 -->
        <path d="M 148 103 L 312 103 L 312 132 L 148 132 Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.35)" stroke-width="1.1"/>
        <g filter="url(#${u}-chrome-shadow)">
          <ellipse cx="312" cy="117.5" rx="8.5" ry="14" fill="#090d16" stroke="url(#${u}-chrome)" stroke-width="2.8"/>
          <ellipse cx="312" cy="117.5" rx="5" ry="8.5" fill="#1e293b" stroke="#94a3b8" stroke-width="1"/>
        </g>
        <g filter="url(#${u}-led-glow)">
          <polygon points="312,113 319,117.5 312,122 308,117.5" fill="#ff7a18"/>
          <circle cx="312" cy="117.5" r="2.2" fill="#fffbeb"/>
        </g>
        <!-- MACH-X 音速竞速拉花涂装 -->
        <g class="car-livery">
          <path d="M 152 109 L 298 109 L 292 126 L 152 126 Z" fill="${p.accent}" opacity="0.88"/>
          <polygon points="274,109 294,109 282,126 262,126" fill="${p.trim}"/>
          <polygon points="256,109 266,109 254,126 244,126" fill="#ffffff" opacity="0.9"/>
          <text x="206" y="121.5" font-size="11.5" font-weight="900" font-style="italic" letter-spacing="1" text-anchor="middle" fill="#ffffff" font-family="Arial Black, system-ui">MACH-X</text>
        </g>
        <!-- 机翼加强筋与机身接缝 -->
        <line x1="152" y1="103" x2="148" y2="138" stroke="rgba(6,10,20,0.72)" stroke-width="1.3"/>
        <line x1="296" y1="103" x2="300" y2="138" stroke="rgba(6,10,20,0.72)" stroke-width="1.3"/>
        <!-- 鼻锥空速探针与激光前灯 -->
        <line x1="408" y1="124" x2="424" y2="124" stroke="url(#${u}-chrome)" stroke-width="2" stroke-linecap="round"/>
        ${headlightBeam(404, 121)}
        <g filter="url(#${u}-led-glow)">
          <polygon points="366,116 392,121 372,125" fill="#ff7a18"/>
          <polygon points="370,118 388,121 374,123.5" fill="#ffffff"/>
        </g>
        <!-- 尾部矢量加力喷口环套（严格对齐 exhaust {x:48, y:122}） -->
        <g filter="url(#${u}-chrome-shadow)">
          <path d="M 46 112 L 66 108 L 66 136 L 46 132 Z"
                fill="url(#${u}-carbon)" stroke="url(#${u}-chrome)" stroke-width="1.6"/>
          <line x1="50" y1="114" x2="64" y2="112" stroke="#94a3b8" stroke-width="1.2"/>
          <line x1="50" y1="122" x2="64" y2="122" stroke="#94a3b8" stroke-width="1.2"/>
          <line x1="50" y1="130" x2="64" y2="132" stroke="#94a3b8" stroke-width="1.2"/>
          <ellipse cx="47" cy="122" rx="3" ry="9" fill="#ff7a18" stroke="#fffbeb" stroke-width="1" filter="url(#${u}-led-glow)"/>
        </g>
      `;
    },
  },

  /* 7. 莱肯星钻超跑 (asphalt-lykan) —— Asphalt 经典钻石棱角 Hypercar */
  'asphalt-lykan': {
    rearWheel: { x: 112, y: 142, r: 30 },
    frontWheel: { x: 342, y: 142, r: 30 },
    exhaust: { x: 48, y: 132 },
    engine: { x: 174, y: 102 },
    spoilerMount: { x: 70, y: 92 },
    underGlow: { x1: 78, x2: 376, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 碳纤前铲与锯齿后扩散器底盘 -->
        <path d="M 48 138 L 76 149 L 382 149 L 418 140 L 410 130 L 56 130 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 钻石多面体棱角超跑车身 -->
        <path d="M 52 135 L 58 96 L 106 88 L 164 62 L 246 62 L 306 90 L 386 102 L 416 122 L 414 138 L 376 142
                 A 34 34 0 0 0 308 142 L 146 142 A 34 34 0 0 0 78 142 L 52 136 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 清漆曲面高光 -->
        <path d="M 58 96 L 106 88 L 164 62 L 246 62 L 306 90 L 386 102 L 414 120 L 60 116 Z"
              fill="url(#${u}-spec)" opacity="0.86"/>
        <!-- 标志性钻石切割侧进气风刀与立体折面 -->
        <polygon points="154,104 222,94 206,136 148,136" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.35)" stroke-width="1"/>
        <polygon points="168,107 208,101 198,131 160,131" fill="#070b14"/>
        <path d="M 224 94 L 308 112 L 298 136 L 210 136 Z" fill="${p.accent}" opacity="0.22"/>
        <!-- 锐利钻石切割侧窗 -->
        <path d="M 164 68 L 242 68 L 296 92 L 154 92 Z"
              fill="url(#${u}-glass)" stroke="#e0f2fe" stroke-width="1.4" stroke-linejoin="round"/>
        ${glassSheen('174,71 206,71 182,91 162,91', '218,71 236,71 214,91 198,91')}
        <line x1="226" y1="68" x2="216" y2="92" stroke="#090d16" stroke-width="2.6"/>
        <!-- 竞速菱形拉花 -->
        <g class="car-livery">
          <polygon points="228,102 356,112 346,120 220,111" fill="${p.accent}" opacity="0.92"/>
          <polygon points="236,115 332,122 324,127 230,120" fill="${p.trim}" opacity="0.88"/>
        </g>
        <!-- 标志性反向刀锋钻石 LED 大灯 + 锐利双爪尾灯 -->
        ${headlightBeam(396, 114)}
        <g filter="url(#${u}-led-glow)">
          <polygon points="364,104 404,114 396,119 368,111" fill="#e0f2fe"/>
          <polygon points="374,108 400,114 394,117 376,112" fill="#38bdf8"/>
          <polygon points="55,100 72,102 68,109 54,108" fill="#ff2a4a"/>
          <polygon points="54,112 66,113 64,118 53,118" fill="#ff2a4a"/>
        </g>
        <!-- 侧裙锋利分缝 -->
        <path d="M 222 92 L 210 138 M 302 92 L 304 138" fill="none" stroke="rgba(6,10,20,0.75)" stroke-width="1.4"/>
      `;
    },
  },

  /* 8. 跃马红影 SF (asphalt-ferrari) —— 意式经典中置 V12 混合动力超跑 */
  'asphalt-ferrari': {
    rearWheel: { x: 110, y: 142, r: 30 },
    frontWheel: { x: 344, y: 142, r: 30 },
    exhaust: { x: 48, y: 132 },
    engine: { x: 162, y: 100 },
    spoilerMount: { x: 68, y: 92 },
    underGlow: { x1: 76, x2: 378, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 碳纤地面效应底盘与大口径后扩散器 -->
        <path d="M 48 139 L 76 149 L 382 149 L 418 140 L 412 132 L 54 132 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 意式雕塑流线低趴车身 -->
        <path d="M 52 135 L 56 98 C 86 92, 122 86, 152 66 C 188 56, 240 58, 286 86 C 334 94, 386 102, 418 122 L 414 138 L 378 142
                 A 34 34 0 0 0 310 142 L 144 142 A 34 34 0 0 0 76 142 L 52 136 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.52)" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 曲面液态高光 -->
        <path d="M 56 98 C 86 92, 122 86, 152 66 C 188 56, 240 58, 286 86 C 334 94, 386 102, 416 120 L 58 118 Z"
              fill="url(#${u}-spec)" opacity="0.88"/>
        <!-- 标志性深邃 C 字侧进气道与碳纤导风鳍 -->
        <path d="M 152 100 C 176 96, 212 96, 232 106 L 216 135 L 148 135 Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
        <path d="M 162 105 C 182 103, 206 104, 220 111 L 208 130 L 158 130 Z" fill="#070b14"/>
        <line x1="166" y1="116" x2="214" y2="116" stroke="${p.accent}" stroke-width="2.2"/>
        <!-- 战斗机式黑顶水滴驾驶舱 -->
        <path d="M 154 70 C 186 60, 234 62, 280 88 L 150 91 Z"
              fill="url(#${u}-glass)" stroke="#cbd5e1" stroke-width="1.4"/>
        ${glassSheen('168,69 200,66 178,89 158,89', '212,67 232,69 212,89 196,89')}
        <!-- 经典盾形翼子板徽章与赛道双色腰线 -->
        <g class="car-livery">
          <polygon points="304,102 314,102 312,112 309,116 306,112" fill="#facc15" stroke="#111827" stroke-width="1"/>
          <path d="M 232 114 L 368 118 L 362 124 L 226 121 Z" fill="${p.trim}" opacity="0.88"/>
        </g>
        <!-- 后置透明引擎盖散热百叶 -->
        <g stroke="rgba(255,255,255,0.4)" stroke-width="1.2">
          <line x1="88" y1="94" x2="114" y2="90"/>
          <line x1="96" y1="99" x2="124" y2="95"/>
          <line x1="104" y1="104" x2="132" y2="100"/>
        </g>
        <!-- L 形锋利前大灯 + 双圆经典尾灯 -->
        ${headlightBeam(396, 114)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 358 104 L 402 115 L 392 120 L 354 109 Z" fill="#fef9c3"/>
          <circle cx="58" cy="105" r="4.5" fill="#ef4444" stroke="#fecaca" stroke-width="1"/>
        </g>
        <path d="M 228 91 L 216 138 M 292 90 L 296 138" fill="none" stroke="rgba(6,10,20,0.72)" stroke-width="1.4"/>
      `;
    },
  },

  /* 9. 塞纳极风 GT (asphalt-mclaren) —— 极致赛道空气动力学神车 */
  'asphalt-mclaren': {
    rearWheel: { x: 110, y: 142, r: 30 },
    frontWheel: { x: 344, y: 142, r: 30 },
    exhaust: { x: 48, y: 130 },
    engine: { x: 168, y: 98 },
    spoilerMount: { x: 66, y: 88 },
    underGlow: { x1: 76, x2: 380, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 超长碳纤前扰流铲与双层气动侧裙 -->
        <path d="M 46 138 L 76 149 L 386 149 L 422 140 L 414 130 L 54 130 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 车顶潜望镜式引擎进气口 (Roof Scoop) -->
        <path d="M 164 60 L 204 54 L 210 64 L 160 68 Z"
              fill="url(#${u}-carbon)" stroke="${p.accent}" stroke-width="1.2"/>
        <!-- 塞纳低趴极致空气动力车身 -->
        <path d="M 52 134 L 56 92 L 128 84 L 164 62 L 244 62 L 296 88 L 386 98 L 418 122 L 416 138 L 378 142
                 A 34 34 0 0 0 310 142 L 144 142 A 34 34 0 0 0 76 142 L 52 136 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.52)" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M 56 92 L 128 84 L 164 62 L 244 62 L 296 88 L 386 98 L 416 120 L 58 115 Z"
              fill="url(#${u}-spec)" opacity="0.86"/>
        <!-- 标志性蝴蝶门透明玻璃下透视窗 (Glass Lower Door Panel) -->
        <path d="M 166 66 L 240 66 L 288 90 L 158 92 Z"
              fill="url(#${u}-glass)" stroke="#e0f2fe" stroke-width="1.4"/>
        <polygon points="212,102 280,100 274,128 202,128"
                 fill="url(#${u}-glass)" stroke="${p.accent}" stroke-width="1.5"/>
        ${glassSheen('176,69 206,69 184,90 166,90', '222,104 250,104 238,126 214,126')}
        <!-- 后侧大型碳纤散热风道 -->
        <polygon points="142,96 202,96 192,134 138,134" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
        <polygon points="150,102 192,102 184,128 146,128" fill="#070b14"/>
        <!-- 前翼子板导流条与赛道涂装 -->
        <g class="car-livery">
          <path d="M 294 96 L 380 105 L 374 111 L 290 103 Z" fill="${p.accent}" opacity="0.92"/>
          <path d="M 60 98 L 136 92 L 134 99 L 60 105 Z" fill="${p.trim}" opacity="0.9"/>
        </g>
        <!-- 狭长刀片大灯与极细光带尾灯 -->
        ${headlightBeam(396, 114)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 366 105 L 406 115 L 400 120 L 364 111 Z" fill="#ffffff"/>
          <rect x="54" y="102" width="16" height="4" rx="2" fill="#ff2a4a"/>
        </g>
        <path d="M 204 94 L 196 138 M 288 92 L 290 138" fill="none" stroke="rgba(6,10,20,0.75)" stroke-width="1.4"/>
      `;
    },
  },

  /* 10. 狂牛幻影 V12 (asphalt-lambo) —— 极端楔形战斗机超跑 (Terzo / Veneno 风格) */
  'asphalt-lambo': {
    rearWheel: { x: 110, y: 142, r: 30 },
    frontWheel: { x: 344, y: 142, r: 30 },
    exhaust: { x: 46, y: 132 },
    engine: { x: 162, y: 98 },
    spoilerMount: { x: 64, y: 90 },
    underGlow: { x1: 74, x2: 384, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 激进锯齿碳纤底盘与前风刀 -->
        <path d="M 46 138 L 74 149 L 386 149 L 424 140 L 416 129 L 54 129 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 标志性极低楔形隐身战机折线车身 -->
        <path d="M 50 134 L 56 92 L 122 84 L 178 60 L 256 64 L 328 92 L 404 110 L 422 128 L 414 139 L 378 142
                 A 34 34 0 0 0 310 142 L 144 142 A 34 34 0 0 0 76 142 L 50 136 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M 56 92 L 122 84 L 178 60 L 256 64 L 328 92 L 404 110 L 420 124 L 58 114 Z"
              fill="url(#${u}-spec)" opacity="0.88"/>
        <!-- 锐利六边形暗黑座舱窗 -->
        <path d="M 178 65 L 252 69 L 314 94 L 166 92 Z"
              fill="url(#${u}-glass)" stroke="#e0f2fe" stroke-width="1.4" stroke-linejoin="round"/>
        ${glassSheen('186,68 218,70 194,91 176,91', '228,70 246,72 224,92 208,92')}
        <!-- 标志性斜切鲨鱼鳃侧进气与发光能量光刃 -->
        <polygon points="146,96 226,96 206,136 138,136" fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.35)" stroke-width="1.1"/>
        <polygon points="156,102 214,102 198,130 148,130" fill="#070b14"/>
        <!-- 狂牛标志性 Y 字形发光灯带（车头 + 车侧 + 车尾） -->
        ${headlightBeam(402, 118)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 368 106 L 396 116 L 412 119 M 396 116 L 382 124" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
          <path d="M 372 108 L 396 116 L 408 119" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M 164 114 L 204 114 L 194 128" fill="none" stroke="${p.accent}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M 54 102 L 68 106 L 56 114" fill="none" stroke="#ff2a4a" stroke-width="3" stroke-linecap="round"/>
        </g>
        <!-- 隐身几何涂装线条 -->
        <g class="car-livery">
          <polygon points="228,104 358,116 348,123 220,113" fill="${p.accent}" opacity="0.9"/>
          <polygon points="82,92 142,88 134,96 76,99" fill="${p.trim}" opacity="0.9"/>
        </g>
        <path d="M 226 94 L 208 138 M 308 94 L 304 138" fill="none" stroke="rgba(6,10,20,0.78)" stroke-width="1.4"/>
      `;
    },
  },

  /* 11. 火流星 W16 (asphalt-bugatti) —— 标志性大 C 字侧环 W16 终极超跑 */
  'asphalt-bugatti': {
    rearWheel: { x: 110, y: 142, r: 30 },
    frontWheel: { x: 344, y: 142, r: 30 },
    exhaust: { x: 46, y: 130 },
    engine: { x: 164, y: 98 },
    spoilerMount: { x: 66, y: 90 },
    underGlow: { x1: 76, x2: 382, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 全碳纤维赛道地面效应底盘 -->
        <path d="M 46 138 L 76 149 L 386 149 L 420 140 L 414 130 L 54 130 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 车顶中央 W16 进气脊背 -->
        <path d="M 110 86 L 166 56 L 214 58 L 214 68 L 122 92 Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.4)" stroke-width="1.1"/>
        <!-- 双拼色低趴流线 W16 车身（后半碳黑 + 前半金属漆） -->
        <path d="M 52 134 L 56 96 C 90 90, 128 84, 166 62 C 204 56, 250 60, 294 86 C 344 94, 392 104, 418 124 L 414 138 L 378 142
                 A 34 34 0 0 0 310 142 L 144 142 A 34 34 0 0 0 76 142 L 52 136 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 后部外露深黑碳纤维引擎舱壳体 -->
        <path d="M 54 135 L 57 96 C 94 90, 134 84, 174 64 L 222 64 C 194 92, 194 120, 212 142 L 144 142 A 34 34 0 0 0 76 142 L 54 136 Z"
              fill="url(#${u}-carbon)" opacity="0.92"/>
        <path d="M 166 62 C 204 56, 250 60, 294 86 C 344 94, 392 104, 416 122 L 164 118 Z"
              fill="url(#${u}-spec)" opacity="0.86"/>
        <!-- 标志性超大镀铬/高亮 C 字形侧翼环线 (Signature Bugatti C-Line) -->
        <path d="M 258 66 C 186 62, 164 102, 186 136 L 284 136"
              fill="none" stroke="url(#${u}-chrome)" stroke-width="5.2" stroke-linecap="round"/>
        <path d="M 258 66 C 186 62, 164 102, 186 136 L 284 136"
              fill="none" stroke="${p.accent}" stroke-width="2" stroke-linecap="round"/>
        <!-- 泪滴状战斗机侧窗 -->
        <path d="M 192 69 C 218 65, 248 68, 286 89 L 194 92 C 188 84, 188 74, 192 69 Z"
              fill="url(#${u}-glass)" stroke="#e0f2fe" stroke-width="1.4"/>
        ${glassSheen('204,70 230,70 212,90 198,90', '240,72 256,75 238,90 226,90')}
        <!-- 赛道条纹与 W16 徽标 -->
        <g class="car-livery">
          <path d="M 224 108 L 368 115 L 362 122 L 218 115 Z" fill="${p.accent}" opacity="0.9"/>
          <text x="134" y="106" font-size="11" font-weight="900" font-style="italic" text-anchor="middle" fill="${p.trim}" font-family="Arial Black, system-ui">W16</text>
        </g>
        <!-- 四点像素激光前灯 + X 形烈焰尾灯 -->
        ${headlightBeam(398, 116)}
        <g filter="url(#${u}-led-glow)">
          <rect x="372" y="108" width="26" height="5" rx="2.5" fill="#e0f2fe"/>
          <circle cx="378" cy="110.5" r="1.6" fill="#38bdf8"/>
          <circle cx="385" cy="110.5" r="1.6" fill="#38bdf8"/>
          <circle cx="392" cy="110.5" r="1.6" fill="#38bdf8"/>
          <path d="M 53 100 L 62 102 L 60 112 L 52 111 Z" fill="#180810"/>
          <path d="M 53.5 102.5 L 60.5 104 M 53 108.5 L 59.5 109.5" stroke="#ff2a4a" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="54" y1="102.5" x2="59.5" y2="103.8" stroke="#fecaca" stroke-width="1" stroke-linecap="round"/>
        </g>
      `;
    },
  },

  /* 12. 幽灵神速 Jesko (asphalt-jesko) —— 500km/h 极速双尾鳍神车 (Koenigsegg Jesko Absolut) */
  'asphalt-jesko': {
    rearWheel: { x: 112, y: 142, r: 30 },
    frontWheel: { x: 344, y: 142, r: 30 },
    exhaust: { x: 44, y: 130 },
    engine: { x: 162, y: 98 },
    spoilerMount: { x: 64, y: 86 },
    underGlow: { x1: 74, x2: 384, y: 150 },
    drawBody(u, p) {
      return `
        <!-- 超低阻碳纤地面效应底盘与长尾扩散器 -->
        <path d="M 44 137 L 76 149 L 386 149 L 424 140 L 416 130 L 52 130 Z"
              fill="url(#${u}-carbon)" stroke="#334155" stroke-width="1.2"/>
        <!-- 标志性 Jesko Absolut 战斗机双垂直安定尾鳍 (Twin Shark Fins) -->
        <path d="M 52 98 L 62 62 L 96 68 L 132 94 Z"
              fill="url(#${u}-carbon)" stroke="${p.accent}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M 62 66 L 90 71 L 114 92 L 72 94 Z" fill="${p.accent}" opacity="0.28"/>
        <!-- 长尾水滴极速 Megacar 车身 -->
        <path d="M 48 134 L 50 98 C 88 92, 132 84, 174 58 C 216 52, 266 58, 306 88 C 354 96, 396 106, 422 124 L 416 138 L 378 142
                 A 34 34 0 0 0 310 142 L 146 142 A 34 34 0 0 0 78 142 L 48 135 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.58)" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M 50 98 C 88 92, 132 84, 174 58 C 216 52, 266 58, 306 88 C 354 96, 396 106, 420 122 L 52 118 Z"
              fill="url(#${u}-spec)" opacity="0.88"/>
        <!-- 标志性环绕式战斗机圆顶座舱玻璃 (Wrap-around Fighter Canopy) -->
        <path d="M 176 63 C 214 55, 258 60, 298 90 L 172 93 C 166 80, 168 68, 176 63 Z"
              fill="url(#${u}-glass)" stroke="#f8fafc" stroke-width="1.5"/>
        ${glassSheen('188,63 222,60 202,91 180,91', '236,63 256,67 236,91 220,91')}
        <line x1="234" y1="60" x2="228" y2="92" stroke="#090d16" stroke-width="2.4"/>
        <!-- 标志性深邃旋风侧进气风道与碳纤侧刃 -->
        <path d="M 148 100 L 222 96 L 208 134 L 146 134 Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.35)" stroke-width="1"/>
        <polygon points="158,106 210,103 200,128 154,128" fill="#070b14"/>
        <line x1="162" y1="117" x2="205" y2="115" stroke="${p.accent}" stroke-width="2.4"/>
        <!-- 幽灵竞速闪电条纹与 500+ 徽记 -->
        <g class="car-livery">
          <path d="M 224 106 L 372 114 L 366 121 L 218 113 Z" fill="${p.accent}" opacity="0.94"/>
          <path d="M 232 118 L 348 124 L 342 128 L 228 122 Z" fill="${p.trim}" opacity="0.9"/>
          <polygon points="74,73 84,75 80,86 70,84" fill="${p.trim}" opacity="0.95"/>
        </g>
        <!-- 锋利飞镖 LED 大灯 + 喷气脉冲尾灯 -->
        ${headlightBeam(402, 118)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 366 105 L 408 117 L 398 122 L 362 111 Z" fill="#fef08a"/>
          <path d="M 372 108 L 404 117 L 396 120 L 370 112 Z" fill="#ffffff"/>
          <polygon points="50,104 66,106 62,114 49,112" fill="#ff2a4a"/>
        </g>
        <path d="M 222 94 L 210 138 M 298 92 L 300 138" fill="none" stroke="rgba(6,10,20,0.75)" stroke-width="1.4"/>
      `;
    },
  },

  /* 13. 蔚来 EP9 (nio-ep9) —— 纽北纯电 LMP 勒芒原型超跑 */
  'nio-ep9': {
    rearWheel: { x: 114, y: 143, r: 30 },
    frontWheel: { x: 336, y: 143, r: 30 },
    exhaust: { x: 52, y: 132 },
    engine: { x: 180, y: 98 },
    spoilerMount: { x: 72, y: 96 },
    underGlow: { x1: 78, x2: 378, y: 151 },
    drawBody(u, p) {
      return `
        <defs>
          <!-- 全黑高反水滴气泡式玻璃座舱渐变 -->
          <linearGradient id="${u}-ep9-canopy" x1="0.18" y1="0" x2="0.42" y2="1">
            <stop offset="0%" stop-color="#2c374c"/>
            <stop offset="28%" stop-color="#111622"/>
            <stop offset="72%" stop-color="#070a12"/>
            <stop offset="100%" stop-color="#020307"/>
          </linearGradient>
          <!-- 哑光深灰碳纤气动套件渐变 -->
          <linearGradient id="${u}-ep9-matte" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2d323e"/>
            <stop offset="100%" stop-color="#171a22"/>
          </linearGradient>
          <!-- 车体下半段明暗雕塑阴影渐变 -->
          <linearGradient id="${u}-ep9-lower-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="rgba(12,22,48,0)"/>
            <stop offset="100%" stop-color="rgba(10,18,40,0.48)"/>
          </linearGradient>
        </defs>

        <!-- 极低碳纤维前铲 (Front Splitter)、全段侧裙与后下扩散器 -->
        <path d="M 48 134 L 78 148 L 308 149 L 372 149 L 418 147 L 419 142 L 382 140 L 368 134 L 54 130 Z"
              fill="url(#${u}-ep9-matte)" stroke="#2f3644" stroke-width="1" stroke-linejoin="round"/>
        <!-- 碳纤斜纹覆盖层 -->
        <path d="M 48 134 L 78 148 L 308 149 L 372 149 L 418 147 L 419 142 L 382 140 L 368 134 L 54 130 Z"
              fill="url(#${u}-carbon)" opacity="0.55"/>
        <!-- 前铲外侧上翘小端板 / 侧扰流风刀 -->
        <path d="M 372 148 L 382 148 L 384 138 L 376 141 Z" fill="#1e222b" stroke="#475569" stroke-width="0.8"/>
        <line x1="382" y1="145.5" x2="417" y2="145.5" stroke="rgba(226,232,240,0.32)" stroke-width="0.9"/>
        <!-- 后扩散器导流立鳍 -->
        <path d="M 52 135 L 78 146 L 82 146 L 59 133 Z M 64 135 L 82 144" stroke="#0d1017" stroke-width="1.3"/>
        <line x1="150" y1="146.5" x2="300" y2="146.5" stroke="rgba(226,232,240,0.2)" stroke-width="1"/>

        <!-- 车顶细小测速天线 (Pitot / Telemetry Antenna) -->
        <path d="M 180 63 L 183 58 L 190 58 L 193 63 Z" fill="#1e222b" stroke="#475569" stroke-width="0.6"/>
        <line x1="185.5" y1="58" x2="185.5" y2="41" stroke="#64748b" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="185.5" cy="40.5" r="1.1" fill="#e2e8f0"/>

        <!-- 主 LMP 极度低趴宽体金属漆车身（高隆前后圆弧轮拱 + 优雅收腰 + 低垂前鼻） -->
        <path d="M 54 131
                 L 56 108
                 C 58 95, 76 86, 108 86
                 C 132 86, 146 92, 166 93
                 L 284 94
                 C 302 88, 318 83, 338 83
                 C 368 83, 396 96, 412 118
                 L 414 135
                 L 408 143
                 L 372 144
                 A 34 34 0 0 0 302 144
                 L 148 144
                 A 34 34 0 0 0 78 144
                 L 56 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.44)" stroke-width="1.25" stroke-linejoin="round"/>

        <!-- 下车体曲面背光阴影层 -->
        <path d="M 58 118 L 410 120 L 408 142 L 372 144 A 34 34 0 0 0 302 144 L 148 144 A 34 34 0 0 0 78 144 L 56 139 Z"
              fill="url(#${u}-ep9-lower-shade)"/>

        <!-- 清漆曲面受光径向高光反射 -->
        <path d="M 58 106 C 68 89, 98 85, 134 89 L 288 94 C 314 82, 356 80, 398 104 L 408 120 L 58 120 Z"
              fill="url(#${u}-spec)" opacity="0.88"/>

        <!-- 前翼子板顶部泄压导流孔（参考图黑色内凹通风口） -->
        <path d="M 296 91 C 306 86, 318 85, 329 88 L 323 93 L 298 94 Z"
              fill="#0d111a" stroke="rgba(255,255,255,0.2)" stroke-width="0.7"/>

        <!-- 全黑“水滴形/气泡式”封闭玻璃座舱（All-Black Bubble Canopy） -->
        <path d="M 136 92
                 C 150 76, 174 62, 206 60
                 C 242 58, 274 71, 304 92
                 C 278 96, 232 99, 186 98
                 C 162 98, 146 96, 136 92 Z"
              fill="url(#${u}-ep9-canopy)" stroke="#232b3b" stroke-width="1.2" stroke-linejoin="round"/>
        <!-- 玻璃座舱斜切白色高光反射带与边缘反光 -->
        ${glassSheen('198,63 224,63 196,95 172,95', '234,66 250,70 226,95 212,95')}
        <path d="M 152 87 C 172 68, 204 61, 244 63 C 268 65, 286 76, 298 89"
              fill="none" stroke="rgba(226,238,255,0.42)" stroke-width="1.15" stroke-linecap="round"/>
        <!-- 车身同色车顶中脊覆盖盖板（保留大面积水滴全黑侧窗与风挡） -->
        <path d="M 140 88 C 166 66, 202 58, 242 61 L 258 64 C 242 67, 212 66, 188 73 C 170 78, 156 84, 140 88 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.38)" stroke-width="0.8"/>

        <!-- 车门后肩部标志性黑色三角进气口 -->
        <polygon points="131,93 158,90 144,104" fill="#0b0f17" stroke="rgba(255,255,255,0.28)" stroke-width="0.8" stroke-linejoin="round"/>
        <path d="M 134 94 L 154 92 L 145 97 Z" fill="#2d3442" opacity="0.7"/>

        <!-- 前轮后方大面积黑色凹陷导流风道 + 碳纤维侧裙进气兜 -->
        <path d="M 147 110 L 182 112 L 288 117 L 284 123 L 176 118 L 158 144 L 146 144 Z"
              fill="#0c1018" stroke="rgba(255,255,255,0.16)" stroke-width="0.65" stroke-linejoin="round"/>
        <!-- 哑光碳纤维全段侧裙上沿过渡带 -->
        <path d="M 149 135 L 301 135 L 303 149 L 147 149 Z"
              fill="url(#${u}-ep9-matte)" stroke="#2c3342" stroke-width="0.7"/>
        <path d="M 152 135 L 182 113 L 160 112 L 146 135 Z"
              fill="#191e28" opacity="0.92"/>
        <!-- 导流槽上方冷亮金属漆折线反光 -->
        <path d="M 142 108 C 194 110, 248 112, 294 115" fill="none" stroke="rgba(220,236,255,0.52)" stroke-width="1.25" stroke-linecap="round"/>

        <!-- 车门优雅弧形肩线高光 & 门缝线 -->
        <path d="M 60 109 C 78 90, 118 85, 146 93 C 198 103, 256 102, 304 91 C 328 83, 366 85, 398 110"
              fill="none" stroke="rgba(230,242,255,0.5)" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M 192 98 C 186 110, 184 122, 188 135 M 286 95 C 292 108, 292 122, 286 135"
              fill="none" stroke="rgba(6,10,20,0.68)" stroke-width="1.1"/>
        <!-- 细微轮拱高光描边 -->
        <path d="M 79 142 A 35.5 35.5 0 0 1 149 142 M 301 142 A 35.5 35.5 0 0 1 371 142"
              fill="none" stroke="rgba(218,234,255,0.34)" stroke-width="1.3"/>
        <!-- 前盖下方隐蔽进气口暗槽 -->
        <path d="M 380 129 L 411 128 L 412 138 L 382 139 Z" fill="#0d1119" stroke="#2d323e" stroke-width="0.7"/>

        <!-- 锐利上扬细长 LED 日间行车灯带 & 纤细尾灯（Gaussian Blur 发光） -->
        ${headlightBeam(404, 114)}
        <g filter="url(#${u}-led-glow)">
          <!-- 前灯熏黑内凹底槽 -->
          <path d="M 374 114 L 403 112 L 409 107 L 407 115 L 378 117 Z" fill="#0a0f18"/>
          <!-- 标志性锋利上扬白色 LED DRL 灯刃 -->
          <path d="M 376 115 L 403 113.5 L 409 108"
                fill="none" stroke="#bae6fd" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 377 115 L 403 113.5 L 408.5 108.5"
                fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          <!-- 后方纤细 LED 尾灯刃 -->
          <path d="M 54 103 L 76 101 L 74 106 L 54 108 Z" fill="#ff1744"/>
          <line x1="55.5" y1="105" x2="73" y2="103.5" stroke="#ffd6de" stroke-width="1.2" stroke-linecap="round"/>
        </g>
        <!-- 前鼻小号银色 NIO 徽标点缀 -->
        <path d="M 393 103 C 395 101.2, 397.5 101.2, 399 103" fill="none" stroke="#e2e8f0" stroke-width="0.9" opacity="0.85"/>
      `;
    },
  },

  /* 14. 帕加尼 Zonda R (pagani-zonda-r) —— 全裸碳纤维单体壳终极赛道怪兽 */
  'pagani-zonda-r': {
    rearWheel: { x: 112, y: 143, r: 30 },
    frontWheel: { x: 334, y: 144, r: 29 },
    exhaust: { x: 46, y: 118 },
    engine: { x: 174, y: 94 },
    spoilerMount: { x: 64, y: 92 },
    underGlow: { x1: 78, x2: 374, y: 152 },
    drawBody(u, p) {
      return `
        <defs>
          <!-- 全裸暗碳纤维单体壳底色渐变 -->
          <linearGradient id="${u}-zonda-carbon-base" x1="0.1" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stop-color="#3c424d" stop-opacity="0.92"/>
            <stop offset="32%" stop-color="#1e222a" stop-opacity="0.92"/>
            <stop offset="68%" stop-color="#11141a" stop-opacity="0.94"/>
            <stop offset="100%" stop-color="#07090d" stop-opacity="0.96"/>
          </linearGradient>
          <!-- 赛车镀膜玻璃座舱渐变 -->
          <linearGradient id="${u}-zonda-glass" x1="0.15" y1="0" x2="0.35" y2="1">
            <stop offset="0%" stop-color="#d7e6f5" stop-opacity="0.88"/>
            <stop offset="34%" stop-color="#64748b" stop-opacity="0.72"/>
            <stop offset="72%" stop-color="#1e293b" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#0b1018" stop-opacity="0.96"/>
          </linearGradient>
          <!-- 标志性赛道鎏金拉花渐变 -->
          <linearGradient id="${u}-zonda-gold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="45%" stop-color="#d4a024"/>
            <stop offset="100%" stop-color="#f5c542"/>
          </linearGradient>
          <!-- 车体下沿 sculpted 阴影渐变 -->
          <linearGradient id="${u}-zonda-lower-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
            <stop offset="100%" stop-color="rgba(0,0,0,0.52)"/>
          </linearGradient>
        </defs>

        <!-- 突出车尾的大尺寸碳纤维后扩散器（含多片竖向导流立鳍） -->
        <path d="M 42 128 L 49 125 L 78 126 L 82 149 L 44 148 C 41 143, 41 134, 42 128 Z"
              fill="#12151c" stroke="#3f4654" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 42 128 L 49 125 L 78 126 L 82 149 L 44 148 C 41 143, 41 134, 42 128 Z"
              fill="url(#${u}-carbon)" opacity="0.7"/>
        <path d="M 45 144 L 80 145 M 48 130 L 49 147 M 58 131 L 60 147 M 68 131 L 70 148"
              fill="none" stroke="#2c3340" stroke-width="1.15"/>

        <!-- 全段碳纤维侧裙、底梁与锐利低趴前铲（Front Splitter） -->
        <path d="M 78 148 L 146 150 L 304 150 L 372 149 L 424 146 L 422 141 L 392 138 L 368 134 L 78 134 Z"
              fill="#11141a" stroke="#3b4250" stroke-width="0.95" stroke-linejoin="round"/>
        <path d="M 78 148 L 146 150 L 304 150 L 372 149 L 424 146 L 422 141 L 392 138 L 368 134 L 78 134 Z"
              fill="url(#${u}-carbon)" opacity="0.68"/>
        <!-- 前铲侧端板与双层前保险杠风刀（Canards） -->
        <path d="M 374 148 L 386 147 L 390 132 L 382 134 Z" fill="#181c24" stroke="#4b5563" stroke-width="0.8"/>
        <path d="M 398 133 L 418 130 L 421 135 L 401 138 Z" fill="#1c2029" stroke="#64748b" stroke-width="0.7"/>
        <path d="M 382 126 L 404 121 L 407 125 L 386 130 Z" fill="#1a1e26" stroke="#4b5563" stroke-width="0.65"/>

        <!-- 车顶潜望式碳纤维进气道（Roof Scoop，从引擎舱脊背弧形延伸至座舱顶前） -->
        <path d="M 148 80
                 C 172 60, 208 49, 250 49
                 L 268 50
                 C 271 50, 272 54, 269 57
                 L 254 58
                 C 220 57, 194 64, 172 80 Z"
              fill="url(#${u}-zonda-carbon-base)" stroke="#64748b" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 148 80 C 172 60, 208 49, 250 49 L 268 50 C 271 50, 272 54, 269 57 L 254 58 C 220 57, 194 64, 172 80 Z"
              fill="url(#${u}-carbon)" opacity="0.65"/>
        <!-- 潜望风道顶部金属高光线与前方黑洞进气口 -->
        <path d="M 164 72 C 188 56, 218 51, 262 51" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="1.1" stroke-linecap="round"/>
        <rect x="266" y="51" width="4" height="5.5" rx="1" fill="#05070b" stroke="#94a3b8" stroke-width="0.6"/>

        <!-- 主车身底层：透出用户所选涂装色相 -->
        <path d="M 48 135
                 L 50 116
                 C 53 102, 68 92, 92 89
                 C 118 84, 138 86, 158 88
                 C 178 72, 206 58, 240 57
                 C 264 56, 286 70, 306 90
                 C 322 86, 338 84, 356 87
                 C 380 91, 404 103, 417 119
                 L 418 136
                 L 404 143
                 L 368 145
                 A 34 34 0 0 0 300 145
                 L 146 145
                 A 34 34 0 0 0 78 145
                 L 50 140 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.42)" stroke-width="1.2" stroke-linejoin="round"/>

        <!-- 全裸碳纤维主壳覆盖层（高不透明度暗碳纤，换漆时保留裸碳基因并微微泛出漆色） -->
        <path d="M 48 135
                 L 50 116
                 C 53 102, 68 92, 92 89
                 C 118 84, 138 86, 158 88
                 C 178 72, 206 58, 240 57
                 C 264 56, 286 70, 306 90
                 C 322 86, 338 84, 356 87
                 C 380 91, 404 103, 417 119
                 L 418 136
                 L 404 143
                 L 368 145
                 A 34 34 0 0 0 300 145
                 L 146 145
                 A 34 34 0 0 0 78 145
                 L 50 140 Z"
              fill="url(#${u}-zonda-carbon-base)" opacity="0.82"/>
        <path d="M 48 135
                 L 50 116
                 C 53 102, 68 92, 92 89
                 C 118 84, 138 86, 158 88
                 C 178 72, 206 58, 240 57
                 C 264 56, 286 70, 306 90
                 C 322 86, 338 84, 356 87
                 C 380 91, 404 103, 417 119
                 L 418 136
                 L 404 143
                 L 368 145
                 A 34 34 0 0 0 300 145
                 L 146 145
                 A 34 34 0 0 0 78 145
                 L 50 140 Z"
              fill="url(#${u}-carbon)" opacity="0.58"/>

        <!-- 后轮拱前上方独立碳纤侧进气罩（Rear Fender Scoop Pod） -->
        <path d="M 136 86 C 142 80, 158 78, 174 82 L 172 90 L 138 91 Z"
              fill="#191d26" stroke="#475569" stroke-width="0.9" stroke-linejoin="round"/>
        <path d="M 171 82.5 L 175 83 L 174 89 L 170 89 Z" fill="#06080d"/>

        <!-- 下车体暗影雕塑层与清漆径向高光层 -->
        <path d="M 52 120 L 414 122 L 412 141 L 368 145 A 34 34 0 0 0 300 145 L 146 145 A 34 34 0 0 0 78 145 L 50 140 Z"
              fill="url(#${u}-zonda-lower-shade)"/>
        <path d="M 54 112 C 66 93, 98 86, 138 88 L 160 88 C 180 68, 212 56, 250 58 C 276 62, 296 76, 310 91 C 334 84, 374 86, 408 111 L 414 121 L 54 121 Z"
              fill="url(#${u}-spec)" opacity="0.62"/>

        <!-- 车肩连续高光折线与清漆反光带 -->
        <path d="M 56 112 C 74 92, 108 86, 138 91 C 194 98, 260 98, 304 94 C 330 84, 368 87, 402 112"
              fill="none" stroke="rgba(235,242,255,0.44)" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M 150 112 C 202 110, 254 110, 298 116"
              fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.1" stroke-linecap="round"/>

        <!-- 标志性水滴座舱侧窗 + 后三角饰板金属圆形油箱盖 + 赛车推拉通风小窗 -->
        <path d="M 180 86
                 C 192 72, 216 61, 244 60
                 C 268 60, 286 72, 298 90
                 L 210 91
                 C 198 91, 188 89, 180 86 Z"
              fill="#151921" stroke="#64748b" stroke-width="1" stroke-linejoin="round"/>
        <!-- 侧窗玻璃主体 -->
        <path d="M 212 89
                 C 214 75, 224 64, 245 64
                 C 266 64, 282 74, 292 89 Z"
              fill="url(#${u}-zonda-glass)" stroke="#cbd5e1" stroke-width="1.2" stroke-linejoin="round"/>
        ${glassSheen('224,66 244,65 228,88 216,88', '250,66 260,69 246,88 236,88')}
        <!-- 赛车专用 Lexan 推拉式通风小窗框 -->
        <rect x="228" y="72" width="38" height="11.5" rx="1.6" fill="rgba(226,238,255,0.22)" stroke="#e2e8f0" stroke-width="0.9"/>
        <line x1="247" y1="72" x2="247" y2="83.5" stroke="#cbd5e1" stroke-width="0.9"/>
        <rect x="255" y="76.5" width="3" height="2.6" rx="0.5" fill="#94a3b8"/>
        <!-- 侧窗后方三角碳纤板上的标志性圆形铝制油箱盖 -->
        <circle cx="198" cy="76.5" r="4.2" fill="#cbd5e1" stroke="#334155" stroke-width="0.9"/>
        <circle cx="198" cy="76.5" r="2.1" fill="#1e293b"/>
        <!-- 侧窗内隐约红色防滚架/座椅头枕点缀 -->
        <path d="M 220 88 L 222 81 L 228 81 L 230 88 Z" fill="#991b1b" opacity="0.65"/>

        <!-- 前翼子板 A 柱基座高耸细柄空气动力学后视镜 -->
        <g>
          <path d="M 304 94 L 311 77 L 316 77" fill="none" stroke="#1f242e" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M 309 77 C 310 71, 319 71, 322 76 C 321 80, 313 80, 309 77 Z"
                fill="#1f2530" stroke="#94a3b8" stroke-width="0.8"/>
          <path d="M 294 92 L 298 79" fill="none" stroke="#151921" stroke-width="1.4" stroke-linecap="round"/>
          <ellipse cx="299" cy="77.5" rx="4.2" ry="2.6" fill="#2a3140" stroke="#94a3b8" stroke-width="0.7" opacity="0.88"/>
        </g>

        <!-- 车门缝线、后机盖分缝与轮眉碳纤高光描边 -->
        <path d="M 146 92 L 154 140 M 208 91 L 204 142 M 292 92 L 296 142"
              fill="none" stroke="rgba(6,8,12,0.78)" stroke-width="1.15"/>
        <path d="M 79 143 A 34.5 34.5 0 0 1 147 143 M 300 143 A 34.5 34.5 0 0 1 369 143"
              fill="none" stroke="rgba(226,232,240,0.28)" stroke-width="1.2"/>

        <!-- 标志性帕加尼 Zonda R 金色车身拉花与赛道标识 -->
        <g class="car-livery">
          <!-- 后翼子板水平金条 -->
          <path d="M 54 109 L 80 110 L 79 113 L 53 112 Z" fill="url(#${u}-zonda-gold)"/>
          <!-- 车身中下部标志性折线金条 -->
          <path d="M 144 117 L 194 127 L 298 132 L 297 135 L 192 130 L 143 120 Z" fill="url(#${u}-zonda-gold)"/>
          <!-- 前保险杠下弯金色勾边饰条 -->
          <path d="M 368 122 C 378 131, 392 135, 405 135 L 404 138 C 390 138, 375 133, 366 124 Z" fill="url(#${u}-zonda-gold)"/>
          <!-- 侧裙银白 Zonda + 猩红 R 手写体徽标 -->
          <text x="213" y="143.5" fill="#e2e8f0" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="11.2" letter-spacing="0.4">Zonda</text>
          <text x="249" y="144" fill="#dc2626" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="900" font-size="12.2">R</text>
          <!-- 车门前下侧斜向白色赞助商微贴纸 -->
          <g fill="rgba(241,245,249,0.78)">
            <polygon points="154,132 167,127 168,129 155,134"/>
            <polygon points="158,137 176,130 177,132 159,139"/>
            <polygon points="164,142 184,134 185,136 165,144"/>
            <polygon points="174,144 191,137 192,139 175,146"/>
          </g>
          <!-- 后杠 Pirelli / ESPO 白色微型贴标 -->
          <rect x="57" y="116" width="16" height="4.2" rx="0.6" fill="rgba(241,245,249,0.85)"/>
          <rect x="58" y="121.5" width="13" height="3.2" rx="0.5" fill="rgba(226,232,240,0.72)"/>
        </g>

        <!-- 侧裙下部高光边与排气/尾灯/前灯组 -->
        <line x1="150" y1="146.5" x2="296" y2="146.5" stroke="rgba(226,232,240,0.28)" stroke-width="0.9"/>
        ${headlightBeam(406, 114)}
        <g filter="url(#${u}-led-glow)">
          <!-- 前鼻内嵌犀利大灯 -->
          <path d="M 380 107 L 404 113 L 409 117 L 385 112 Z" fill="#0a0e16"/>
          <path d="M 383 109.5 L 403 114.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
          <!-- 车尾红色 LED 尾灯边缘 -->
          <path d="M 50 102 L 58 103 L 57 110 L 49 109 Z" fill="#ef4444"/>
          <line x1="51" y1="105" x2="56" y2="105.5" stroke="#fecaca" stroke-width="1.2"/>
        </g>
        <!-- 车尾中置排气口侧影 -->
        <rect x="44" y="112" width="7" height="10" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.8"/>
      `;
    },
  },

  /* 15. 柯尼塞格 Jesko Attack (koenigsegg-jesko-attack) —— 日内瓦首发白赛道幽灵 */
  'koenigsegg-jesko-attack': {
    rearWheel: { x: 112, y: 143, r: 30 },
    frontWheel: { x: 334, y: 144, r: 29 },
    exhaust: { x: 46, y: 122 },
    engine: { x: 176, y: 94 },
    spoilerMount: { x: 74, y: 88 },
    underGlow: { x1: 78, x2: 374, y: 152 },
    drawBody(u, p) {
      return `
        <defs>
          <!-- 珍珠白清漆车身渐变（微透底漆色相） -->
          <linearGradient id="${u}-jesko-white" x1="0.1" y1="0" x2="0.18" y2="1">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>
            <stop offset="38%" stop-color="#eef2f6" stop-opacity="0.86"/>
            <stop offset="72%" stop-color="#cbd5e1" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="#64748b" stop-opacity="0.9"/>
          </linearGradient>
          <!-- 环绕式战斗机圆顶风挡渐变 -->
          <linearGradient id="${u}-jesko-canopy" x1="0.15" y1="0" x2="0.35" y2="1">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="28%" stop-color="#0f172a"/>
            <stop offset="78%" stop-color="#05080f"/>
            <stop offset="100%" stop-color="#020307"/>
          </linearGradient>
          <!-- 标志性下车体雕塑阴影 -->
          <linearGradient id="${u}-jesko-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="rgba(15,23,42,0)"/>
            <stop offset="100%" stop-color="rgba(15,23,42,0.42)"/>
          </linearGradient>
        </defs>

        <!-- 激进前伸碳纤维前铲、宽大侧裙与后下扩散器 -->
        <path d="M 42 134 L 76 149 L 146 150 L 304 150 L 372 149 L 424 146 L 421 140 L 392 137 L 368 132 L 50 130 Z"
              fill="#11151d" stroke="#3f4756" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 42 134 L 76 149 L 146 150 L 304 150 L 372 149 L 424 146 L 421 140 L 392 137 L 368 132 L 50 130 Z"
              fill="url(#${u}-carbon)" opacity="0.65"/>
        <!-- 竖向前铲端板与双片前翼风刀（Canards） -->
        <path d="M 374 148 L 386 147 L 392 128 L 383 130 Z" fill="#181c24" stroke="#64748b" stroke-width="0.8"/>
        <path d="M 398 130 L 419 127 L 421 132 L 400 135 Z" fill="#1b202a" stroke="#64748b" stroke-width="0.7"/>
        <!-- 后扩散器导流立鳍 -->
        <path d="M 46 135 L 72 146 M 56 134 L 78 145 M 66 134 L 82 144" stroke="#2c3442" stroke-width="1.3"/>

        <!-- 主车身底层（透出用户选配涂装色相） -->
        <path d="M 48 133
                 L 50 108
                 C 54 94, 78 86, 114 85
                 C 142 84, 158 88, 178 88
                 C 202 64, 234 55, 270 59
                 C 292 62, 308 76, 320 92
                 C 334 86, 348 84, 366 87
                 C 386 92, 408 106, 420 124
                 L 418 138
                 L 402 143
                 L 368 144
                 A 34 34 0 0 0 300 144
                 L 146 144
                 A 34 34 0 0 0 78 144
                 L 50 139 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.6)" stroke-width="1.25" stroke-linejoin="round"/>

        <!-- 日内瓦首发珍珠白清漆主覆盖层 -->
        <path d="M 48 133
                 L 50 108
                 C 54 94, 78 86, 114 85
                 C 142 84, 158 88, 178 88
                 C 202 64, 234 55, 270 59
                 C 292 62, 308 76, 320 92
                 C 334 86, 348 84, 366 87
                 C 386 92, 408 106, 420 124
                 L 418 138
                 L 402 143
                 L 368 144
                 A 34 34 0 0 0 300 144
                 L 146 144
                 A 34 34 0 0 0 78 144
                 L 50 139 Z"
              fill="url(#${u}-jesko-white)"/>
        <path d="M 50 120 L 418 122 L 416 140 L 368 144 A 34 34 0 0 0 300 144 L 146 144 A 34 34 0 0 0 78 144 L 50 139 Z"
              fill="url(#${u}-jesko-shade)"/>
        <path d="M 54 106 C 68 88, 102 83, 144 87 L 178 88 C 204 62, 236 56, 272 60 C 296 64, 314 78, 324 94 C 350 84, 386 88, 412 114 L 416 121 L 54 121 Z"
              fill="url(#${u}-spec)" opacity="0.72"/>

        <!-- 环绕式战斗机圆顶风挡与黑化水滴座舱 + 碳纤侧窗后进气鳍 -->
        <path d="M 166 90
                 C 182 70, 212 56, 250 56
                 C 280 56, 304 71, 320 92
                 C 292 96, 240 97, 198 96
                 C 182 95, 172 93, 166 90 Z"
              fill="url(#${u}-jesko-canopy)" stroke="#1e293b" stroke-width="1.2" stroke-linejoin="round"/>
        ${glassSheen('206,60 238,59 218,93 190,93', '248,60 266,64 246,93 230,93')}
        <!-- 座舱顶部中脊碳纤与 A 柱反光刃线 -->
        <path d="M 184 85 C 204 64, 234 57, 266 60 C 288 62, 304 73, 316 88"
              fill="none" stroke="rgba(226,238,255,0.48)" stroke-width="1.2" stroke-linecap="round"/>
        <!-- 侧窗后方标志性碳纤引擎进气鳍 -->
        <path d="M 138 89 L 176 80 L 180 94 L 146 98 Z"
              fill="#171b24" stroke="#475569" stroke-width="0.9" stroke-linejoin="round"/>
        <path d="M 138 89 L 176 80 L 180 94 L 146 98 Z" fill="url(#${u}-carbon)" opacity="0.6"/>

        <!-- 旋风回旋镖碳纤维侧进气导流道（Jesko 灵魂特征） -->
        <path d="M 148 106 L 222 103 L 266 116 L 244 139 L 146 140 Z"
              fill="#131720" stroke="#475569" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 148 106 L 222 103 L 266 116 L 244 139 L 146 140 Z" fill="url(#${u}-carbon)" opacity="0.72"/>
        <!-- 导流槽内部深黑进气腔与立体斜向翼刃 -->
        <path d="M 156 112 L 214 109 L 236 122 L 226 135 L 154 135 Z" fill="#070a10"/>
        <path d="M 164 123 L 216 119 L 248 131" fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>

        <!-- 标志性荧光绿（Acid Green）赛道腰线、前唇与侧翼饰条 -->
        <g class="car-livery">
          <path d="M 152 146.5 L 298 146.5" stroke="#4ade80" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M 164 126 L 220 122 L 254 134 L 248 136 L 218 125 L 164 129 Z" fill="#4ade80"/>
          <path d="M 380 144.5 L 421 143.5" stroke="#4ade80" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M 52 110 L 82 108 L 81 111 L 51 113 Z" fill="#4ade80"/>
          <polygon points="274,104 282,102 280,111 272,113" fill="#4ade80" opacity="0.9"/>
        </g>

        <!-- 车身优雅高光肩线、门缝线与轮拱轮廓 -->
        <path d="M 56 105 C 76 87, 114 83, 148 92 C 204 102, 268 100, 316 94 C 344 84, 380 88, 410 116"
              fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M 218 96 L 212 138 M 298 95 L 300 139" fill="none" stroke="rgba(15,23,42,0.58)" stroke-width="1.15"/>
        <path d="M 79 143 A 34.5 34.5 0 0 1 147 143 M 300 143 A 34.5 34.5 0 0 1 369 143"
              fill="none" stroke="rgba(15,23,42,0.42)" stroke-width="1.3"/>

        <!-- 锐利垂直折线 LED 日行灯与尾灯组 -->
        ${headlightBeam(404, 116)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 368 105 L 408 117 L 402 123 L 364 111 Z" fill="#0b1018"/>
          <path d="M 372 108 L 403 118 L 395 121" fill="none" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 374 109 L 402 118" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
          <!-- 车尾锐利红光 LED 尾灯刃 -->
          <path d="M 48 101 L 72 99 L 70 105 L 49 107 Z" fill="#ff1744"/>
          <line x1="50" y1="103.5" x2="68" y2="102" stroke="#ffd6de" stroke-width="1.2" stroke-linecap="round"/>
        </g>
        <!-- 中置排气侧影 -->
        <rect x="44" y="117" width="8" height="9" rx="2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="0.9"/>
      `;
    },
  },

  /* 16. 乐高法拉利 FXX K (lego-ferrari-fxxk) —— 乐高机械组 42212 联名积木超跑 */
  'lego-ferrari-fxxk': {
    rearWheel: { x: 114, y: 143, r: 30 },
    frontWheel: { x: 332, y: 143, r: 30 },
    exhaust: { x: 48, y: 126 },
    engine: { x: 168, y: 92 },
    spoilerMount: { x: 64, y: 94 },
    underGlow: { x1: 78, x2: 372, y: 152 },
    drawBody(u, p) {
      // 生成乐高机械组标志性插销圆孔列
      const pinHoles = (pts, r = 1.65) => pts
        .map(([cx, cy, fill]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill || '#0f1116'}" stroke="rgba(255,255,255,0.22)" stroke-width="0.55"/>`)
        .join('');
      const sillHoles = pinHoles([
        [160, 141], [173, 141], [186, 141], [199, 141], [212, 141],
        [225, 141], [238, 141], [251, 141], [264, 141], [277, 141], [290, 141],
      ]);
      const bodyHoles = pinHoles([
        [62, 118], [72, 118], [164, 114, '#1d4ed8'], [177, 112], [190, 110],
        [204, 122], [218, 121], [232, 120], [268, 112], [282, 110, '#1d4ed8'],
        [374, 124], [386, 124], [398, 124], [312, 92], [326, 90], [344, 92],
      ], 1.55);

      return `
        <defs>
          <!-- 法拉利经典红积木塑料光泽渐变 -->
          <linearGradient id="${u}-lego-red" x1="0.1" y1="0" x2="0.15" y2="1">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.92"/>
            <stop offset="48%" stop-color="#dc2626" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#7f1d1d" stop-opacity="0.94"/>
          </linearGradient>
          <!-- 机械组哑光黑框架梁渐变 -->
          <linearGradient id="${u}-lego-black" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#27272a"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
        </defs>

        <!-- 黑色积木底盘梁、白边前唇分流器与后下扩散器 -->
        <path d="M 46 132 L 74 149 L 372 149 L 420 146 L 418 136 L 376 133 L 52 130 Z"
              fill="url(#${u}-lego-black)" stroke="#3f3f46" stroke-width="1.15" stroke-linejoin="round"/>
        <!-- 乐高前唇标志性白色分流边条 -->
        <path d="M 372 146.5 L 418 144.5 L 419 141 L 374 142.5 Z" fill="#e2e8f0" stroke="#64748b" stroke-width="0.6"/>
        <!-- 侧裙红黑阶梯积木梁 + 白色细饰条 -->
        <path d="M 148 134 L 300 134 L 302 149 L 146 149 Z" fill="#18181b" stroke="#52525b" stroke-width="0.95"/>
        <line x1="154" y1="146.5" x2="294" y2="146.5" stroke="#f8fafc" stroke-width="1.4" opacity="0.88"/>
        ${sillHoles}

        <!-- 后半段裸露机械组 V12 引擎舱与灰色活塞格栅 -->
        <path d="M 96 86 L 178 82 L 184 96 L 92 98 Z" fill="#27272a" stroke="#52525b" stroke-width="1"/>
        <g stroke="#a1a1aa" stroke-width="1.6" stroke-linecap="round">
          <line x1="112" y1="88" x2="112" y2="95"/>
          <line x1="124" y1="87" x2="124" y2="95"/>
          <line x1="136" y1="86" x2="136" y2="95"/>
          <line x1="148" y1="85" x2="148" y2="95"/>
          <line x1="160" y1="84" x2="160" y2="94"/>
        </g>

        <!-- 开放式黑色机械框架座舱（带防滚架斜梁与内部红黑座椅/方向盘） -->
        <path d="M 178 92 L 200 60 L 268 60 L 308 92 Z"
              fill="#111318" fill-opacity="0.55" stroke="none"/>
        <!-- 内部座椅与方向盘剪影 -->
        <path d="M 206 91 L 214 70 L 224 71 L 220 91 Z" fill="#dc2626" stroke="#18181b" stroke-width="1"/>
        <line x1="276" y1="90" x2="270" y2="75" stroke="#52525b" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="264" y="72" width="10" height="4" rx="1" fill="#eab308"/>
        <!-- 乐高 Technic 黑色粗壮顶盖与 A/B/C 柱框架梁 -->
        <path d="M 174 92 L 198 58 L 270 58 L 312 92"
              fill="none" stroke="url(#${u}-lego-black)" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M 174 92 L 198 58 L 270 58 L 312 92"
              fill="none" stroke="#52525b" stroke-width="1" stroke-linejoin="round"/>
        <line x1="234" y1="60" x2="242" y2="90" stroke="#18181b" stroke-width="4.2"/>
        ${pinHoles([[204, 60], [220, 60], [236, 60], [252, 60], [266, 60], [284, 73], [296, 82]], 1.25)}

        <!-- 主车身底层：透出所选涂装色相 -->
        <path d="M 52 132
                 L 54 108
                 L 82 96
                 L 146 92
                 L 184 96
                 L 292 98
                 L 318 88
                 L 366 90
                 L 414 114
                 L 416 135
                 L 368 139
                 A 35 35 0 0 0 296 139
                 L 150 139
                 A 35 35 0 0 0 78 139
                 L 52 135 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" stroke-linejoin="round"/>

        <!-- 乐高法拉利经典红积木分块主壳覆盖层 -->
        <path d="M 52 132
                 L 54 108
                 L 82 96
                 L 146 92
                 L 184 96
                 L 292 98
                 L 318 88
                 L 366 90
                 L 414 114
                 L 416 135
                 L 368 139
                 A 35 35 0 0 0 296 139
                 L 150 139
                 A 35 35 0 0 0 78 139
                 L 52 135 Z"
              fill="url(#${u}-lego-red)"/>
        <path d="M 54 108 L 82 96 L 146 92 L 184 96 L 292 98 L 318 88 L 366 90 L 414 114 L 414 122 L 54 122 Z"
              fill="url(#${u}-spec)" opacity="0.58"/>

        <!-- 乐高机械组硬朗拼板接缝线与门板黑色斜梁 -->
        <path d="M 152 94 L 154 134 M 204 97 L 194 134 M 292 98 L 288 134 M 366 91 L 372 136"
              fill="none" stroke="rgba(24,24,27,0.82)" stroke-width="1.6"/>
        <path d="M 196 128 L 258 108 L 290 108 L 286 128 Z"
              fill="#18181b" stroke="#52525b" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 156 106 L 194 106 L 190 124 L 154 124 Z" fill="#18181b" stroke="#3f3f46" stroke-width="0.9"/>
        ${bodyHoles}

        <!-- FXX K 黄色盾牌徽标与赛车白色拉花贴纸 -->
        <g class="car-livery">
          <path d="M 210 103 L 288 103 L 286 107 L 208 107 Z" fill="#f8fafc" opacity="0.92"/>
          <path d="M 326 98 L 382 108 L 378 112 L 324 102 Z" fill="#f8fafc" opacity="0.86"/>
          <polygon points="274,113 282,113 281,121 278,124 275,121" fill="#facc15" stroke="#18181b" stroke-width="0.8"/>
          <rect x="60" y="102" width="18" height="4.5" rx="0.8" fill="#f8fafc" opacity="0.9"/>
        </g>

        <!-- 轮眉黑色积木弧边 -->
        <path d="M 78 140 A 36 36 0 0 1 150 140 M 296 140 A 36 36 0 0 1 368 140"
              fill="none" stroke="#18181b" stroke-width="2.6"/>

        <!-- 细长折角 LED 头灯与乐高红色透明积木尾灯 -->
        ${headlightBeam(404, 114)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 378 102 L 406 112 L 402 117 L 376 107 Z" fill="#09090b"/>
          <path d="M 380 105 L 403 113.5" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round"/>
          <!-- 红透积木尾灯条 -->
          <rect x="48" y="101" width="10" height="7" rx="1" fill="#ef4444" stroke="#fecaca" stroke-width="0.9"/>
          <rect x="49" y="110" width="9" height="4.5" rx="1" fill="#dc2626"/>
        </g>
        <!-- 双侧积木排气管 -->
        <rect x="45" y="122" width="10" height="8" rx="1.5" fill="url(#${u}-chrome)" stroke="#18181b" stroke-width="0.9"/>
      `;
    },
  },

  /* 17. 乐高迈凯伦塞纳 GTR (lego-mclaren-senna-gtr) —— 乐高机械组 42123 蓝黄赛道版 */
  'lego-mclaren-senna-gtr': {
    rearWheel: { x: 112, y: 143, r: 30 },
    frontWheel: { x: 334, y: 143, r: 30 },
    exhaust: { x: 50, y: 128 },
    engine: { x: 168, y: 94 },
    spoilerMount: { x: 64, y: 92 },
    underGlow: { x1: 76, x2: 376, y: 152 },
    drawBody(u, p) {
      const pinHoles = (pts, r = 1.6) => pts
        .map(([cx, cy, fill]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill || '#0b0e14'}" stroke="rgba(255,255,255,0.22)" stroke-width="0.55"/>`)
        .join('');
      const sillHoles = pinHoles([
        [158, 141], [172, 141], [186, 141], [200, 141], [214, 141],
        [228, 141], [242, 141], [256, 141], [270, 141], [284, 141],
      ]);
      const bodyHoles = pinHoles([
        [62, 118], [74, 118], [164, 110, '#facc15'], [178, 108], [192, 106],
        [216, 124], [230, 122], [244, 120], [276, 112, '#0ea5e9'],
        [314, 94], [328, 92], [374, 124], [388, 124], [402, 124],
      ], 1.5);

      return `
        <defs>
          <linearGradient id="${u}-senna-blue" x1="0.1" y1="0" x2="0.15" y2="1">
            <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.94"/>
            <stop offset="50%" stop-color="#0284c7" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#0c4a6e" stop-opacity="0.96"/>
          </linearGradient>
          <linearGradient id="${u}-senna-yellow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="55%" stop-color="#facc15"/>
            <stop offset="100%" stop-color="#ca8a04"/>
          </linearGradient>
          <linearGradient id="${u}-senna-black" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#27272a"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
        </defs>

        <!-- 黑色积木底盘梁、赛黄边前铲与后下扩散器 -->
        <path d="M 46 132 L 74 149 L 374 149 L 422 146 L 420 135 L 378 132 L 52 130 Z"
              fill="url(#${u}-senna-black)" stroke="#3f3f46" stroke-width="1.15" stroke-linejoin="round"/>
        <path d="M 374 146.5 L 420 144.5 L 421 141 L 376 142.5 Z" fill="url(#${u}-senna-yellow)" stroke="#713f12" stroke-width="0.5"/>
        <path d="M 146 134 L 298 134 L 300 149 L 144 149 Z" fill="#18181b" stroke="#52525b" stroke-width="0.95"/>
        <line x1="152" y1="146.5" x2="294" y2="146.5" stroke="#facc15" stroke-width="1.8" opacity="0.92"/>
        ${sillHoles}

        <!-- 车顶潜望进气口与裸露 V8 散热百叶 -->
        <path d="M 154 62 L 194 56 L 200 66 L 148 70 Z" fill="#09090b" stroke="#38bdf8" stroke-width="1.1"/>
        <path d="M 96 86 L 176 80 L 182 95 L 92 98 Z" fill="#1f2937" stroke="#475569" stroke-width="1"/>
        <g stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round">
          <line x1="112" y1="88" x2="112" y2="95"/>
          <line x1="126" y1="86" x2="126" y2="94"/>
          <line x1="140" y1="85" x2="140" y2="94"/>
          <line x1="154" y1="84" x2="154" y2="93"/>
        </g>

        <!-- 乐高机械组开放式防滚架座舱 -->
        <path d="M 176 92 L 198 60 L 266 60 L 306 92 Z" fill="#0c1220" fill-opacity="0.58"/>
        <path d="M 206 91 L 214 70 L 224 71 L 220 91 Z" fill="#0284c7" stroke="#18181b" stroke-width="1"/>
        <line x1="276" y1="90" x2="270" y2="74" stroke="#52525b" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="264" y="71" width="10" height="4" rx="1" fill="#facc15"/>
        <path d="M 172 92 L 196 58 L 268 58 L 310 92"
              fill="none" stroke="url(#${u}-senna-black)" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M 172 92 L 196 58 L 268 58 L 310 92"
              fill="none" stroke="#52525b" stroke-width="1" stroke-linejoin="round"/>
        <line x1="232" y1="60" x2="240" y2="90" stroke="#18181b" stroke-width="4.2"/>
        ${pinHoles([[202, 60], [218, 60], [234, 60], [250, 60], [264, 60], [282, 72], [296, 82]], 1.25)}

        <!-- 主车身底层：透出用户选配涂装色相 -->
        <path d="M 52 132 L 54 106 L 82 94 L 146 90 L 184 94 L 290 96 L 318 86 L 368 88 L 416 114 L 418 135 L 368 139
                 A 35 35 0 0 0 296 139 L 150 139 A 35 35 0 0 0 78 139 L 52 135 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.48)" stroke-width="1.2" stroke-linejoin="round"/>

        <!-- 乐高迈凯伦塞纳 GTR 标志性亮蓝积木主壳覆盖层 -->
        <path d="M 52 132 L 54 106 L 82 94 L 146 90 L 184 94 L 290 96 L 318 86 L 368 88 L 416 114 L 418 135 L 368 139
                 A 35 35 0 0 0 296 139 L 150 139 A 35 35 0 0 0 78 139 L 52 135 Z"
              fill="url(#${u}-senna-blue)"/>
        <path d="M 54 106 L 82 94 L 146 90 L 184 94 L 290 96 L 318 86 L 368 88 L 416 114 L 416 122 L 54 122 Z"
              fill="url(#${u}-spec)" opacity="0.62"/>

        <!-- 乐高机械组硬朗拼板接缝线与侧通风风道 -->
        <path d="M 150 92 L 152 134 M 204 95 L 194 134 M 292 96 L 288 134 M 366 89 L 372 136"
              fill="none" stroke="rgba(15,23,42,0.82)" stroke-width="1.6"/>
        <path d="M 196 128 L 256 106 L 288 106 L 284 128 Z"
              fill="#0f172a" stroke="#475569" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 154 104 L 192 104 L 188 124 L 152 124 Z" fill="#111827" stroke="#3f3f46" stroke-width="0.9"/>
        ${bodyHoles}

        <!-- 塞纳 GTR 标志性亮黄竞速条纹拉花与贴纸 -->
        <g class="car-livery">
          <path d="M 58 104 L 148 98 L 146 105 L 56 111 Z" fill="url(#${u}-senna-yellow)"/>
          <path d="M 206 101 L 290 101 L 288 107 L 204 107 Z" fill="url(#${u}-senna-yellow)"/>
          <path d="M 320 96 L 392 108 L 386 114 L 318 102 Z" fill="url(#${u}-senna-yellow)"/>
          <path d="M 198 128 L 258 112 L 266 115 L 202 131 Z" fill="#f8fafc" opacity="0.88"/>
          <rect x="64" y="122" width="18" height="4.5" rx="0.8" fill="#f8fafc" opacity="0.9"/>
        </g>

        <!-- 轮眉黑色积木弧边 -->
        <path d="M 78 140 A 36 36 0 0 1 150 140 M 296 140 A 36 36 0 0 1 368 140"
              fill="none" stroke="#18181b" stroke-width="2.6"/>

        <!-- 窄长折角 LED 头灯与红透尾灯 -->
        ${headlightBeam(406, 114)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 380 102 L 408 112 L 404 117 L 378 107 Z" fill="#09090b"/>
          <path d="M 382 105 L 405 113.5" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="48" y="102" width="10" height="6" rx="1" fill="#ef4444" stroke="#fecaca" stroke-width="0.9"/>
        </g>
        <rect x="45" y="123" width="10" height="7.5" rx="1.5" fill="url(#${u}-chrome)" stroke="#18181b" stroke-width="0.9"/>
      `;
    },
  },

  /* 18. 特斯拉 Cybertruck (tesla-cybertruck) —— 不锈钢外骨骼几何折面纯电皮卡 */
  'tesla-cybertruck': {
    rearWheel: { x: 112, y: 142, r: 31 },
    frontWheel: { x: 344, y: 142, r: 31 },
    exhaust: { x: 46, y: 124 },
    engine: { x: 260, y: 92 },
    spoilerMount: { x: 56, y: 98 },
    underGlow: { x1: 72, x2: 392, y: 152 },
    drawBody(u, p) {
      return `
        <defs>
          <!-- 冷轧不锈钢上受光折面 -->
          <linearGradient id="${u}-cyber-steel-top" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stop-color="#f1f5f9" stop-opacity="0.94"/>
            <stop offset="45%" stop-color="#cbd5e1" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#94a3b8" stop-opacity="0.88"/>
          </linearGradient>
          <!-- 冷轧不锈钢侧面暗反光折面 -->
          <linearGradient id="${u}-cyber-steel-side" x1="0.1" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stop-color="#cbd5e1" stop-opacity="0.92"/>
            <stop offset="42%" stop-color="#94a3b8" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#475569" stop-opacity="0.94"/>
          </linearGradient>
          <!-- 全黑斜切钢化玻璃 -->
          <linearGradient id="${u}-cyber-glass" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="32%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#020617"/>
          </linearGradient>
        </defs>

        <!-- 哑光黑重型前后保险杠与高离地间隙底盘 -->
        <path d="M 42 126 L 68 144 L 386 144 L 422 132 L 420 120 L 44 120 Z"
              fill="#111827" stroke="#334155" stroke-width="1.1" stroke-linejoin="round"/>

        <!-- 主车身底层：透出用户选配涂装色相 -->
        <path d="M 46 125 L 48 92 L 246 46 L 414 102 L 418 122 L 380 128 L 368 106 L 320 106 L 308 134
                 L 148 134 L 136 106 L 88 106 L 76 128 L 46 125 Z"
              fill="url(#${u}-paint)" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" stroke-linejoin="round"/>

        <!-- 标志性尖顶三角形楔形冷轧不锈钢侧壳 -->
        <path d="M 46 125 L 48 92 L 246 46 L 414 102 L 418 122 L 380 128 L 368 106 L 320 106 L 308 134
                 L 148 134 L 136 106 L 88 106 L 76 128 L 46 125 Z"
              fill="url(#${u}-cyber-steel-side)"/>

        <!-- 上半段锐利折面受光面（沿 A/B/C 柱斜切高光） -->
        <polygon points="48,92 246,46 414,102 414,109 246,56 48,100"
                 fill="url(#${u}-cyber-steel-top)"/>
        <polygon points="48,92 246,46 246,56 48,100" fill="rgba(255,255,255,0.28)"/>

        <!-- 货斗卷帘折线（Tonneau Cover） -->
        <polygon points="48,92 152,70 156,74 52,96" fill="#1e293b" opacity="0.65"/>

        <!-- 全黑几何梯形装甲侧窗与斜切风挡玻璃 -->
        <path d="M 154 78 L 246 56 L 336 86 L 330 96 L 154 96 Z"
              fill="url(#${u}-cyber-glass)" stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round"/>
        <!-- 玻璃锐利反光切片 -->
        <polygon points="184,71 218,63 200,95 170,95" fill="rgba(226,232,240,0.2)"/>
        <polygon points="256,60 286,70 268,95 246,95" fill="rgba(186,230,253,0.16)"/>
        <!-- B 柱与 C 柱分缝 -->
        <line x1="242" y1="57" x2="242" y2="96" stroke="#090d16" stroke-width="3.2"/>
        <line x1="296" y1="73" x2="294" y2="96" stroke="#090d16" stroke-width="2.2"/>

        <!-- 不锈钢外骨骼垂直门缝线 -->
        <path d="M 156 96 L 158 134 M 242 96 L 242 134 M 318 96 L 320 106"
              fill="none" stroke="rgba(15,23,42,0.58)" stroke-width="1.25"/>
        <!-- 锋利腰线高光折棱 -->
        <line x1="50" y1="100" x2="412" y2="108" stroke="rgba(255,255,255,0.68)" stroke-width="1.2"/>

        <!-- 标志性梯形黑化粗壮轮眉（Trapezoidal Cladding Flares） -->
        <path d="M 72 132 L 85 103 L 139 103 L 152 134 L 142 136 L 134 111 L 90 111 L 80 134 Z"
              fill="#0f172a" stroke="#334155" stroke-width="1" stroke-linejoin="round"/>
        <path d="M 304 134 L 317 103 L 371 103 L 384 132 L 376 134 L 366 111 L 322 111 L 314 136 Z"
              fill="#0f172a" stroke="#334155" stroke-width="1" stroke-linejoin="round"/>
        <!-- 黑色装甲下侧裙 -->
        <rect x="148" y="128" width="160" height="10" fill="#0f172a" stroke="#334155" stroke-width="0.9"/>

        <!-- 车头三角形外后视镜 -->
        <polygon points="318,90 332,84 334,94 318,94" fill="#0f172a" stroke="#64748b" stroke-width="0.8"/>

        <!-- 贯穿式冰白前 LED 日行灯与车尾红光贯穿尾灯带 -->
        ${headlightBeam(412, 106)}
        <g filter="url(#${u}-led-glow)">
          <path d="M 398 102 L 417 104 L 417 108 L 398 106 Z" fill="#f8fafc"/>
          <line x1="398" y1="104.5" x2="416" y2="106.5" stroke="#38bdf8" stroke-width="1.6"/>
          <rect x="44" y="93" width="12" height="5" rx="0.8" fill="#ef4444" stroke="#fecaca" stroke-width="0.7"/>
        </g>

        <!-- 车身微弱科技拉花线 -->
        <g class="car-livery">
          <line x1="156" y1="125" x2="306" y2="125" stroke="${p.accent}" stroke-width="1.4" opacity="0.62"/>
        </g>
      `;
    },
  },
};
