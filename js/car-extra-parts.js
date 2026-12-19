/* ==========================================================================
   Extra Car Customization Parts — Paints, Flames, Spoilers & Wheel Spokes
   Matches color/SVG conventions from ./car.js
   ========================================================================== */

export const EXTRA_PAINT_COLORS = {
  'nio-blue': {
    stops: ['#9ec0ff', '#4d79d6', '#2e529e', '#182a56', '#0c1630'],
    spec: 'rgba(216,234,255,0.58)',
    accent: '#38bdf8',
    trim: '#e2e8f0',
    caliper: '#64748b',
    glow: '#4d79d6',
  },
  'crimson-rossa': {
    stops: ['#ffd6d6', '#ff3b3b', '#c90c16', '#68040c', '#290104'],
    spec: 'rgba(255,228,228,0.54)',
    accent: '#ffd54a',
    trim: '#f8fafc',
    caliper: '#facc15',
    glow: '#ff2e3b',
  },
  'pearl-white': {
    stops: ['#ffffff', '#f1f5f9', '#cbd5e1', '#64748b', '#1e293b'],
    spec: 'rgba(255,255,255,0.65)',
    accent: '#ef4444',
    trim: '#0ea5e9',
    caliper: '#ef4444',
    glow: '#e2e8f0',
  },
  'cyber-teal': {
    stops: ['#d9fffb', '#2dd4bf', '#0d9488', '#114247', '#041b1e'],
    spec: 'rgba(210,255,250,0.55)',
    accent: '#ff2bd6',
    trim: '#fde047',
    caliper: '#ff2bd6',
    glow: '#2dd4bf',
  },
  'stealth-carbon': {
    stops: ['#94a3b8', '#475569', '#1e293b', '#0b101b', '#03050a'],
    spec: 'rgba(203,213,225,0.36)',
    accent: '#38bdf8',
    trim: '#f97316',
    caliper: '#f97316',
    glow: '#38bdf8',
  },
  'solar-gold': {
    stops: ['#fffbeb', '#fde047', '#d97706', '#78350f', '#2e1204'],
    spec: 'rgba(255,250,210,0.6)',
    accent: '#1e293b',
    trim: '#ffffff',
    caliper: '#ef4444',
    glow: '#facc15',
  },
  'galaxy-holo': {
    stops: ['#e0f2fe', '#a855f7', '#ec4899', '#3b0764', '#0f172a'],
    spec: 'rgba(240,225,255,0.58)',
    accent: '#22d3ee',
    trim: '#f472b6',
    caliper: '#22d3ee',
    glow: '#c084fc',
  },
};

export const EXTRA_FLAME_COLORS = {
  'orange-nitro': {
    outer: ['#9a3412', '#f97316', '#fdba74', '#ffffff'],
    inner: '#fff7ed',
    core: '#ffffff',
    diamond: '#fb923c',
    spark: '#f97316',
    len: 75,
    rings: 0,
  },
  'emerald-ion': {
    outer: ['#065f46', '#10b981', '#6ee7b7', '#ffffff'],
    inner: '#ecfdf5',
    core: '#ffffff',
    diamond: '#34d399',
    spark: '#10b981',
    len: 79,
    rings: 1,
  },
  'crimson-afterburner': {
    outer: ['#7f1d1d', '#ef4444', '#fca5a5', '#ffffff'],
    inner: '#fef2f2',
    core: '#ffffff',
    diamond: '#f87171',
    spark: '#ef4444',
    len: 88,
    rings: 1,
  },
  'arctic-plasma': {
    outer: ['#0e7490', '#06b6d4', '#a5f3fc', '#ffffff'],
    inner: '#ecfeff',
    core: '#ffffff',
    diamond: '#22d3ee',
    spark: '#67e8f9',
    len: 95,
    rings: 2,
  },
  'cyber-magenta': {
    outer: ['#831843', '#ec4899', '#38bdf8', '#f9a8d4', '#ffffff'],
    inner: '#fdf2f8',
    core: '#ffffff',
    diamond: '#f472b6',
    spark: '#38bdf8',
    len: 98,
    rings: 2,
  },
  'solar-flare': {
    outer: ['#7c2d12', '#ea580c', '#facc15', '#fef08a', '#ffffff'],
    inner: '#fffbeb',
    core: '#ffffff',
    diamond: '#fde047',
    spark: '#fb923c',
    len: 101,
    rings: 2,
  },
};

/**
 * Render one of the 6 extra spoiler kits (vertical reach kept <= my - 36).
 * Returns SVG string or null if id is not an extra spoiler.
 */
export function renderExtraSpoiler(id, mx, my, paint, u) {
  switch (id) {
    case 'ducktail-lip':
      return `
        <path d="M ${mx + 2} ${my + 6} C ${mx - 2} ${my - 4}, ${mx - 12} ${my - 14}, ${mx - 18} ${my - 18}
                 L ${mx + 14} ${my - 14} C ${mx + 22} ${my - 6}, ${mx + 28} ${my + 2}, ${mx + 32} ${my + 6} Z"
              fill="url(#${u}-carbon)" stroke="${paint.trim}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M ${mx - 16} ${my - 17} L ${mx + 13} ${my - 13}"
              fill="none" stroke="${paint.accent}" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M ${mx - 4} ${my + 2} L ${mx + 22} ${my + 2}"
              fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      `;

    case 'rally-box':
      return `
        <path d="M ${mx + 6} ${my + 8} L ${mx + 2} ${my - 26} M ${mx + 26} ${my + 8} L ${mx + 22} ${my - 26}"
              stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M ${mx - 14} ${my - 15} L ${mx + 42} ${my - 19} L ${mx + 39} ${my - 12} L ${mx - 11} ${my - 8} Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.4)" stroke-width="1"/>
        <path d="M ${mx - 18} ${my - 28} L ${mx + 44} ${my - 31} L ${mx + 41} ${my - 23} L ${mx - 15} ${my - 20} Z"
              fill="${paint.accent}" stroke="#ffffff" stroke-width="1.2"/>
        <line x1="${mx + 12}" y1="${my - 29}" x2="${mx + 10}" y2="${my - 10}" stroke="#0f172a" stroke-width="2.4"/>
        <polygon points="${mx - 20},${my - 31} ${mx - 8},${my - 31} ${mx - 4},${my + 6} ${mx - 16},${my + 6}"
                 fill="url(#${u}-carbon)" stroke="${paint.trim}" stroke-width="1.2"/>
      `;

    case 'twin-swan':
      return `
        <path d="M ${mx + 8} ${my + 8} L ${mx + 4} ${my - 28} C ${mx + 4} ${my - 34}, ${mx + 12} ${my - 34}, ${mx + 16} ${my - 25}
                 M ${mx + 28} ${my + 8} L ${mx + 24} ${my - 28} C ${mx + 24} ${my - 34}, ${mx + 32} ${my - 34}, ${mx + 36} ${my - 25}"
              fill="none" stroke="url(#${u}-chrome)" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M ${mx - 18} ${my - 24} L ${mx + 50} ${my - 29} L ${mx + 46} ${my - 18} L ${mx - 14} ${my - 14} Z"
              fill="url(#${u}-carbon)" stroke="rgba(255,255,255,0.55)" stroke-width="1.3"/>
        <line x1="${mx - 12}" y1="${my - 19}" x2="${mx + 45}" y2="${my - 23}" stroke="${paint.trim}" stroke-width="1.6"/>
        <polygon points="${mx - 21},${my - 28} ${mx - 10},${my - 28} ${mx - 13},${my - 11} ${mx - 24},${my - 11}"
                 fill="#0f172a" stroke="${paint.accent}" stroke-width="1.2"/>
      `;

    case 'lemans-fin':
      return `
        <polygon points="${mx + 10},${my + 7} ${mx + 10},${my - 34} ${mx + 38},${my - 20} ${mx + 44},${my + 7}"
                 fill="url(#${u}-carbon)" stroke="${paint.accent}" stroke-width="1.3" stroke-linejoin="round"/>
        <line x1="${mx + 14}" y1="${my - 24}" x2="${mx + 34}" y2="${my - 13}" stroke="${paint.trim}" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M ${mx - 20} ${my - 22} L ${mx + 46} ${my - 25} L ${mx + 42} ${my - 15} L ${mx - 16} ${my - 12} Z"
              fill="#0f172a" stroke="#e2e8f0" stroke-width="1.2"/>
        <polygon points="${mx - 22},${my - 26} ${mx - 10},${my - 26} ${mx - 13},${my - 9} ${mx - 24},${my - 9}"
                 fill="${paint.accent}" stroke="#ffffff" stroke-width="1"/>
      `;

    case 'active-aero':
      return `
        <path d="M ${mx + 6} ${my + 8} L ${mx + 1} ${my - 18} M ${mx + 28} ${my + 8} L ${mx + 23} ${my - 18}"
              stroke="#334155" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M ${mx + 10} ${my + 4} L ${mx + 5} ${my - 27} M ${mx + 32} ${my + 4} L ${mx + 27} ${my - 27}"
              stroke="url(#${u}-chrome)" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M ${mx - 16} ${my - 20} L ${mx + 44} ${my - 24} L ${mx + 41} ${my - 15} L ${mx - 13} ${my - 11} Z"
              fill="url(#${u}-carbon)" stroke="#94a3b8" stroke-width="1.2"/>
        <path d="M ${mx - 22} ${my - 31} L ${mx + 34} ${my - 33} L ${mx + 31} ${my - 25} L ${mx - 19} ${my - 23} Z"
              fill="#0f172a" stroke="${paint.glow}" stroke-width="1.5" filter="url(#${u}-led-glow)"/>
        <circle cx="${mx + 2}" cy="${my - 20}" r="2.2" fill="${paint.accent}"/>
        <circle cx="${mx + 24}" cy="${my - 22}" r="2.2" fill="${paint.accent}"/>
      `;

    case 'dragon-wings':
      return `
        <path d="M ${mx + 6} ${my + 8} C ${mx + 2} ${my - 10}, ${mx + 6} ${my - 24}, ${mx + 14} ${my - 26}
                 M ${mx + 26} ${my + 8} C ${mx + 22} ${my - 10}, ${mx + 26} ${my - 24}, ${mx + 34} ${my - 26}"
              fill="none" stroke="url(#${u}-gold-chrome)" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M ${mx - 24} ${my - 22} L ${mx - 8} ${my - 35} L ${mx + 12} ${my - 27} L ${mx + 48} ${my - 34}
                 L ${mx + 42} ${my - 22} L ${mx + 18} ${my - 18} L ${mx - 10} ${my - 11} Z"
              fill="url(#${u}-gold-chrome)" stroke="#fffbeb" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M ${mx - 15} ${my - 24} L ${mx - 6} ${my - 30} L ${mx + 14} ${my - 23} L ${mx + 40} ${my - 29}"
              fill="none" stroke="${paint.glow}" stroke-width="1.6" stroke-linecap="round" filter="url(#${u}-led-glow)"/>
        <polygon points="${mx - 26},${my - 20} ${mx - 16},${my - 30} ${mx - 12},${my - 14} ${mx - 22},${my - 8}"
                 fill="#78350f" stroke="#fde047" stroke-width="1.1"/>
      `;

    default:
      return null;
  }
}

/**
 * Render one of the 6 extra rotating wheel spoke assemblies.
 * Keeps interior open or semi-transparent so static rotor & caliper stay visible.
 * Returns SVG string or null if id is not an extra wheel style.
 */
export function renderExtraWheelSpokes(id, rimR, paint, u) {
  switch (id) {
    case 'steel-deep': {
      let holes = '';
      const holeR = (rimR * 0.68).toFixed(1);
      for (let i = 0; i < 8; i++) {
        holes += `<circle cx="0" cy="-${holeR}" r="2.2" transform="rotate(${i * 45})" fill="#0b101b" fill-opacity="0.7" stroke="#94a3b8" stroke-width="0.9"/>`;
      }
      return `
        <circle r="${rimR - 1}" fill="none" stroke="#334155" stroke-width="3.4"/>
        <circle r="${(rimR * 0.72).toFixed(1)}" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-opacity="0.82"/>
        ${holes}
        <circle r="${rimR}" fill="none" stroke="url(#${u}-chrome)" stroke-width="2.4"/>
        <circle r="${(rimR * 0.84).toFixed(1)}" fill="none" stroke="#cbd5e1" stroke-width="0.9"/>
        <circle r="6.2" fill="url(#${u}-chrome)" stroke="#0f172a" stroke-width="1.4"/>
        <circle r="2.3" fill="${paint.caliper}"/>
      `;
    }

    case 'offroad-beadlock': {
      let spokes = '';
      for (let i = 0; i < 6; i++) {
        spokes += `
          <g transform="rotate(${i * 60})">
            <polygon points="-3.4,-5.5 3.4,-5.5 4.4,${-rimR + 2.5} -4.4,${-rimR + 2.5}" fill="#1e293b" stroke="#64748b" stroke-width="0.8"/>
            <line x1="0" y1="-6.5" x2="0" y2="${-rimR + 3.5}" stroke="#cbd5e1" stroke-width="1.3" stroke-linecap="round"/>
          </g>`;
      }
      let bolts = '';
      for (let i = 0; i < 12; i++) {
        bolts += `<circle cx="0" cy="${(-rimR + 0.4).toFixed(1)}" r="1.15" transform="rotate(${i * 30})" fill="#facc15"/>`;
      }
      return `
        ${spokes}
        <circle r="${rimR}" fill="none" stroke="#334155" stroke-width="3.6"/>
        <circle r="${rimR - 1.6}" fill="none" stroke="${paint.trim}" stroke-width="0.9"/>
        ${bolts}
        <circle r="6.6" fill="#0f172a" stroke="#94a3b8" stroke-width="1.6"/>
        <circle r="2.4" fill="${paint.accent}"/>
      `;
    }

    case 'te37-bronze': {
      let spokes = '';
      for (let i = 0; i < 6; i++) {
        spokes += `
          <g transform="rotate(${i * 60})">
            <polygon points="-2.7,-5.2 2.7,-5.2 3.5,${-rimR + 1.8} -3.5,${-rimR + 1.8}" fill="#78350f"/>
            <polygon points="-1.8,-5.5 1.8,-5.5 2.4,${-rimR + 2.2} -2.4,${-rimR + 2.2}" fill="#d97706"/>
            <line x1="-0.8" y1="-6" x2="-1" y2="${-rimR + 2.6}" stroke="#fde68a" stroke-width="0.8" opacity="0.85"/>
          </g>`;
      }
      let lugs = '';
      for (let i = 0; i < 5; i++) {
        lugs += `<circle cx="0" cy="-4" r="0.85" transform="rotate(${i * 72})" fill="#e2e8f0"/>`;
      }
      return `
        ${spokes}
        <circle r="${rimR}" fill="none" stroke="#b45309" stroke-width="2.5"/>
        <circle r="${rimR - 1.5}" fill="none" stroke="#fcd34d" stroke-width="0.8" opacity="0.75"/>
        <circle r="6" fill="#1e1b18" stroke="#d97706" stroke-width="1.4"/>
        ${lugs}
        <circle r="1.9" fill="#f59e0b"/>
      `;
    }

    case 'turbofan-aero': {
      let vanes = '';
      for (let i = 0; i < 12; i++) {
        vanes += `<path d="M 1.5 -7.5 L 5.2 ${(-rimR + 2.2).toFixed(1)}" transform="rotate(${i * 30})" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>`;
      }
      return `
        <circle r="${rimR - 1}" fill="#0b1220" fill-opacity="0.54"/>
        <circle r="${(rimR * 0.66).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2.8" stroke-dasharray="6 4"/>
        ${vanes}
        <circle r="${rimR}" fill="none" stroke="#e2e8f0" stroke-width="2.4"/>
        <circle r="${rimR - 2.4}" fill="none" stroke="${paint.accent}" stroke-width="1.1"/>
        <circle r="6" fill="#0f172a" stroke="#f8fafc" stroke-width="1.4"/>
        <circle r="2.2" fill="${paint.trim}"/>
      `;
    }

    case 'carbon-star': {
      let arms = '';
      for (let i = 0; i < 5; i++) {
        arms += `
          <g transform="rotate(${i * 72})">
            <polygon points="0,-4.5 4.2,-8.5 2.4,${-rimR + 1.5} 0,${-rimR + 1} -2.4,${-rimR + 1.5} -4.2,-8.5"
                     fill="url(#${u}-carbon)" stroke="#94a3b8" stroke-width="0.9" stroke-linejoin="round"/>
            <line x1="0" y1="-6.5" x2="0" y2="${-rimR + 2.5}" stroke="${paint.trim}" stroke-width="1.1" opacity="0.9"/>
          </g>`;
      }
      return `
        ${arms}
        <circle r="${rimR}" fill="none" stroke="url(#${u}-chrome)" stroke-width="2.3"/>
        <circle r="6.2" fill="#090d16" stroke="${paint.caliper}" stroke-width="1.6"/>
        <polygon points="0,-3.2 2.8,-1.6 2.8,1.6 0,3.2 -2.8,1.6 -2.8,-1.6" fill="${paint.caliper}"/>
      `;
    }

    case 'nio-petal': {
      // 蔚来 EP9 标志性五组双 Y 字形银黑双色亮面花瓣轮毂（大面积镂空以显露内部静止刹车盘与卡钳）
      let petals = '';
      const yStem = (-rimR * 0.42).toFixed(1);
      const yTop = (-rimR + 1.4).toFixed(1);
      const wingX = (rimR * 0.44).toFixed(1);
      const wingMidX = (rimR * 0.24).toFixed(1);
      const wingInY = (-rimR * 0.72).toFixed(1);
      const archInner = (rimR - 2.6).toFixed(1);
      for (let i = 0; i < 5; i++) {
        petals += `
          <g transform="rotate(${i * 72})">
            <!-- 暗枪灰阴影基底 Y 辐条（双色立体层次） -->
            <path d="M -2.5 -4.6 L -2.9 ${yStem} L -${wingX} ${yTop} L -${wingMidX} ${yTop} L -1.1 ${wingInY}
                     L 1.1 ${wingInY} L ${wingMidX} ${yTop} L ${wingX} ${yTop} L 2.9 ${yStem} L 2.5 -4.6 Z"
                  fill="#1b202c" stroke="#0b0f18" stroke-width="0.6" stroke-linejoin="round"/>
            <!-- 亮面切削银 Y 型花瓣主面 -->
            <path d="M -1.5 -5.4 L -1.9 ${yStem} L -${(rimR * 0.38).toFixed(1)} ${(-rimR + 1.8).toFixed(1)}
                     L -${(rimR * 0.27).toFixed(1)} ${(-rimR + 1.9).toFixed(1)} L -0.9 ${(-rimR * 0.66).toFixed(1)}
                     L 0.9 ${(-rimR * 0.66).toFixed(1)} L ${(rimR * 0.27).toFixed(1)} ${(-rimR + 1.9).toFixed(1)}
                     L ${(rimR * 0.38).toFixed(1)} ${(-rimR + 1.8).toFixed(1)} L 1.9 ${yStem} L 1.5 -5.4 Z"
                  fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.45" stroke-linejoin="round"/>
            <!-- 瓣间外圈暗色扇贝凹槽 -->
            <path d="M -3.2 ${(-rimR + 1.2).toFixed(1)} A ${archInner} ${archInner} 0 0 1 3.2 ${(-rimR + 1.2).toFixed(1)}"
                  fill="none" stroke="#1e222b" stroke-width="2.2" transform="rotate(36)"/>
          </g>`;
      }
      return `
        ${petals}
        <circle r="${(rimR - 1.2).toFixed(1)}" fill="none" stroke="#1e222b" stroke-width="1.6"/>
        <circle r="${rimR}" fill="none" stroke="#e2e8f0" stroke-width="2.4"/>
        <circle r="${(rimR + 0.6).toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="0.6" opacity="0.8"/>
        <circle r="5.8" fill="#111520" stroke="#cbd5e1" stroke-width="1.5"/>
        <circle r="2.1" fill="#e2e8f0"/>
      `;
    }

    case 'plasma-reactor': {
      let struts = '';
      for (let i = 0; i < 3; i++) {
        struts += `
          <g transform="rotate(${i * 120})">
            <path d="M 0 -5.5 C 7 -8, 10 -12, 8 ${(-rimR + 1.6).toFixed(1)}"
                  fill="none" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round"/>
            <path d="M 0 -5.5 C 7 -8, 10 -12, 8 ${(-rimR + 1.6).toFixed(1)}"
                  fill="none" stroke="${paint.glow}" stroke-width="1.4" stroke-linecap="round"/>
          </g>`;
      }
      return `
        ${struts}
        <circle r="${(rimR * 0.64).toFixed(1)}" fill="none" stroke="${paint.glow}" stroke-width="1.6" stroke-dasharray="8 4" filter="url(#${u}-led-glow)"/>
        <circle r="${rimR}" fill="none" stroke="#0f172a" stroke-width="3"/>
        <circle r="${rimR}" fill="none" stroke="${paint.glow}" stroke-width="1.6" filter="url(#${u}-led-glow)"/>
        <circle r="6" fill="#061124" stroke="${paint.glow}" stroke-width="1.6"/>
        <circle r="2.5" fill="#ffffff" filter="url(#${u}-led-glow)"/>
      `;
    }

    default:
      return null;
  }
}
