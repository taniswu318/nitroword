/**
 * garage-icons.js — 传奇车库一级分类装饰线稿 & 二级改装配件 36×36 迷你矢量预览图标
 */

import { PARTS } from './store.js?v=13';
import { PAINT_COLORS, FLAME_COLORS } from './car.js?v=20';

function uid(prefix, id) {
  return `${prefix}-${String(id).replace(/[^a-z0-9_-]/gi, '')}`;
}

/* ------------------------------------------------------------------ */
/* 一级分类大卡片右侧半透明矢量装饰                                      */
/* ------------------------------------------------------------------ */

export function renderHubCategoryArt(catId, { unlockedPaintIds = [], equippedFlameId = 'blue' } = {}) {
  switch (catId) {
    case 'car':
      return `<svg class="hub-art-svg art-car" viewBox="0 0 220 96" fill="none" aria-hidden="true">
        <line x1="12" y1="80" x2="210" y2="80" stroke="currentColor" stroke-width="1.2" stroke-dasharray="6 5" opacity="0.45"/>
        <line x1="4" y1="30" x2="48" y2="30" stroke="currentColor" stroke-width="1.2" opacity="0.35"/>
        <line x1="18" y1="42" x2="54" y2="42" stroke="currentColor" stroke-width="1" opacity="0.25"/>
        <path d="M22 68 L28 48 L66 44 L94 24 L144 24 L168 44 L204 50 L212 64 L206 72 L188 72
                 A16 16 0 0 0 156 72 L78 72 A16 16 0 0 0 46 72 L24 72 Z"
              stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="currentColor" fill-opacity="0.08"/>
        <path d="M74 44 L98 29 L139 29 L158 44 Z" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
        <path d="M36 53 C88 49 148 50 202 58" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>
        <path d="M24 44 L16 32 L38 34 L34 44" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="62" cy="70" r="13" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.06"/>
        <circle cx="62" cy="70" r="5" stroke="currentColor" stroke-width="1.4"/>
        <circle cx="172" cy="70" r="13" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.06"/>
        <circle cx="172" cy="70" r="5" stroke="currentColor" stroke-width="1.4"/>
      </svg>`;

    case 'paint': {
      const unlockedSet = new Set(unlockedPaintIds);
      const dots = PARTS.paint.map((p) => {
        const owned = unlockedSet.has(p.id);
        const paint = PAINT_COLORS[p.id];
        const bg = p.color === 'rainbow'
          ? 'linear-gradient(135deg,#ff4d6d,#ff9e00,#7cff3f,#00bbf9,#9b5de5)'
          : (paint && paint.stops && paint.stops.length >= 2)
            ? `linear-gradient(135deg, ${paint.stops[0]}, ${paint.stops[1]}, ${paint.stops[paint.stops.length - 2] || paint.stops[1]})`
            : p.color;
        return `<span class="hub-paint-dot ${owned ? 'is-owned' : 'is-locked'}" style="${owned ? `background:${bg}` : ''}"></span>`;
      }).join('');
      return `<div class="hub-art-paint" aria-hidden="true">
        <div class="hub-paint-grid">${dots}</div>
      </div>`;
    }

    case 'spoiler':
      return `<svg class="hub-art-svg art-spoiler" viewBox="0 0 140 96" fill="none" aria-hidden="true">
        <path d="M12 24 C44 16 86 16 124 22" stroke="currentColor" stroke-width="1.1" stroke-dasharray="5 4" opacity="0.4"/>
        <path d="M8 38 C42 32 82 32 128 36" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4" opacity="0.28"/>
        <path d="M22 30 L118 22 L126 32 L26 42 Z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.1"/>
        <path d="M16 20 L30 22 L32 48 L18 46 Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14"/>
        <path d="M112 16 L126 18 L128 42 L114 40 Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14"/>
        <path d="M48 39 L44 74 L56 74 L58 38" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M92 35 L96 74 L106 74 L102 34" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <line x1="32" y1="74" x2="118" y2="74" stroke="currentColor" stroke-width="2" opacity="0.65"/>
      </svg>`;

    case 'wheels':
      return `<svg class="hub-art-svg art-wheels" viewBox="0 0 112 112" fill="none" aria-hidden="true">
        <circle cx="56" cy="56" r="46" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.06"/>
        <circle cx="56" cy="56" r="36" stroke="currentColor" stroke-width="1.6" opacity="0.85"/>
        <circle cx="56" cy="56" r="26" stroke="currentColor" stroke-width="1" stroke-dasharray="3 4" opacity="0.45"/>
        <circle cx="56" cy="56" r="11" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.12"/>
        <circle cx="56" cy="56" r="4" fill="currentColor"/>
        <g stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="56" y1="20" x2="56" y2="45"/>
          <line x1="90" y1="45" x2="66" y2="53"/>
          <line x1="77" y1="85" x2="62" y2="65"/>
          <line x1="35" y1="85" x2="50" y2="65"/>
          <line x1="22" y1="45" x2="46" y2="53"/>
        </g>
        <g stroke="currentColor" stroke-width="1.2" opacity="0.55">
          <line x1="62" y1="21" x2="59" y2="45"/>
          <line x1="91" y1="51" x2="67" y2="56"/>
          <line x1="72" y1="88" x2="60" y2="66"/>
          <line x1="30" y1="81" x2="48" y2="63"/>
          <line x1="25" y1="39" x2="47" y2="50"/>
        </g>
      </svg>`;

    case 'flame': {
      const f = FLAME_COLORS[equippedFlameId] || FLAME_COLORS.blue;
      const c1 = f.outer?.[1] || '#38bdf8';
      const c2 = f.outer?.[0] || '#0284c7';
      const gId = uid('hub-fl', equippedFlameId);
      return `<svg class="hub-art-svg art-flame" viewBox="0 0 144 96" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gId}" x1="128" y1="48" x2="10" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="32%" stop-color="${c1}"/>
            <stop offset="78%" stop-color="${c2}"/>
            <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path d="M126 32 C98 20 66 22 14 48 C66 74 98 76 126 64 C118 54 118 42 126 32 Z"
              fill="url(#${gId})" fill-opacity="0.38" stroke="${c1}" stroke-width="1.6"/>
        <path d="M124 40 C102 34 78 36 42 48 C78 60 102 62 124 56 Z"
              fill="#ffffff" fill-opacity="0.32"/>
        <polygon points="104,48 92,42 82,48 92,54" fill="${f.diamond || '#ffffff'}" opacity="0.8"/>
        <polygon points="74,48 64,43 56,48 64,53" fill="${f.diamond || '#ffffff'}" opacity="0.55"/>
        <circle cx="34" cy="34" r="2.2" fill="${c1}" opacity="0.85"/>
        <circle cx="22" cy="60" r="1.8" fill="#ffffff" opacity="0.7"/>
        <circle cx="48" cy="68" r="2" fill="${c1}" opacity="0.7"/>
      </svg>`;
    }

    case 'showroom3d':
      return `<svg class="hub-art-svg art-showroom3d" viewBox="0 0 180 108" fill="none" aria-hidden="true">
        <!-- 360° 全息旋转展台双椭圆轨迹 -->
        <ellipse cx="92" cy="78" rx="76" ry="20" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>
        <ellipse cx="92" cy="78" rx="56" ry="13.5" stroke="#00e5ff" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.65"/>
        <!-- 3D 空间透视坐标轴 -->
        <line x1="92" y1="12" x2="92" y2="78" stroke="currentColor" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.38"/>
        <line x1="28" y1="88" x2="152" y2="66" stroke="#00e5ff" stroke-width="1" stroke-dasharray="3 4" opacity="0.35"/>
        <!-- 等轴测 3D 超跑线框剪影 -->
        <path d="M36 68 L44 52 L82 36 L118 35 L154 54 L158 66 L138 73 L54 75 Z"
              fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M76 49 L92 38 L119 38 L136 50 L98 53 Z"
              fill="#00e5ff" fill-opacity="0.18" stroke="#ffffff" stroke-width="1.3" opacity="0.88"/>
        <!-- 鹅颈双层 GT 尾翼立体透视 -->
        <path d="M30 43 L62 36 L68 42 L36 49 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.6"/>
        <line x1="45" y1="47" x2="50" y2="56" stroke="currentColor" stroke-width="1.8"/>
        <line x1="57" y1="44" x2="61" y2="53" stroke="currentColor" stroke-width="1.8"/>
        <!-- 360° 环绕旋转箭头 -->
        <path d="M158 84 L168 78 L161 72" stroke="#ffd43b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="70" cy="73" rx="9" ry="11" stroke="currentColor" stroke-width="1.8" fill="#080713"/>
        <ellipse cx="132" cy="69" rx="8.5" ry="10.5" stroke="currentColor" stroke-width="1.8" fill="#080713"/>
      </svg>`;

    default:
      return '';
  }
}

/* ------------------------------------------------------------------ */
/* 二级改装配件卡片 36×36 迷你矢量预览图标                               */
/* ------------------------------------------------------------------ */

function paintMiniSvg(part) {
  const gId = uid('pm', part.id);
  const paint = PAINT_COLORS[part.id];
  const stops = paint?.stops || [part.color || '#38bdf8', '#1e293b'];
  const accent = paint?.trim || '#ffffff';

  const stopMarkup = part.id === 'rainbow'
    ? `<stop offset="0%" stop-color="#ff4d6d"/>
       <stop offset="28%" stop-color="#ff9e00"/>
       <stop offset="55%" stop-color="#7cff3f"/>
       <stop offset="78%" stop-color="#00bbf9"/>
       <stop offset="100%" stop-color="#9b5de5"/>`
    : part.id === 'galaxy-holo'
      ? `<stop offset="0%" stop-color="#38bdf8"/>
         <stop offset="50%" stop-color="#a855f7"/>
         <stop offset="100%" stop-color="#ec4899"/>`
      : `<stop offset="0%" stop-color="${stops[0]}"/>
         <stop offset="48%" stop-color="${stops[1] || stops[0]}"/>
         <stop offset="100%" stop-color="${stops[stops.length - 2] || stops[stops.length - 1]}"/>`;

  return `<svg class="part-mini-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="${gId}" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        ${stopMarkup}
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="14" fill="url(#${gId})" stroke="rgba(255,255,255,0.55)" stroke-width="1.4"/>
    <path d="M9.5 14.5 A10.5 10.5 0 0 1 22.5 8.8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>
    <circle cx="24.5" cy="11.5" r="1.4" fill="#ffffff" opacity="0.85"/>
    <path d="M11 26.5 A11.5 11.5 0 0 0 26.5 23.5" stroke="${accent}" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>
  </svg>`;
}

function spoilerMiniSvg(part) {
  const id = part.id;
  let body = '';
  switch (id) {
    case 'stock':
      body = `
        <path d="M6 25 L26 24 L31 19 L28 17 L22 21 L6 22 Z" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="round"/>
        <line x1="6" y1="27" x2="30" y2="27" stroke="#38bdf8" stroke-width="1.2" opacity="0.6"/>`;
      break;
    case 'ducktail-lip':
      body = `
        <path d="M6 26 L22 24 L31 13 L27 11 L19 20 L6 22 Z" fill="#cbd5e1" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M16 21 L27 13" stroke="#38bdf8" stroke-width="1.2"/>`;
      break;
    case 'gt-wing':
      body = `
        <path d="M6 12 L30 9 L31 13 L7 16 Z" fill="#cbd5e1" stroke="#ffffff" stroke-width="1.1"/>
        <path d="M13 15 L11 27 M24 14 L26 27" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="4.5" y="9.5" width="3" height="8" rx="1" fill="#38bdf8"/>
        <rect x="28.5" y="7.5" width="3" height="8" rx="1" fill="#38bdf8"/>`;
      break;
    case 'rally-box':
      body = `
        <path d="M6 11 L30 11 L30 25 L26 25 L26 15 L10 15 L10 25 L6 25 Z" fill="#cbd5e1" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round"/>
        <rect x="9" y="18" width="18" height="3.2" rx="1" fill="#38bdf8"/>`;
      break;
    case 'twin-swan':
      body = `
        <path d="M5 10 L31 8 L31 11.5 L5 13.5 Z" fill="#e2e8f0"/>
        <path d="M8 16.5 L28 15 L28 18 L8 19.5 Z" fill="#38bdf8"/>
        <path d="M13 13 L12 27 M23 12 L24 27" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>`;
      break;
    case 'rocket-wing':
      body = `
        <path d="M5 11 L31 9 L31 13 L5 15 Z" fill="#e2e8f0"/>
        <path d="M9 18 L27 17 L27 20 L9 21 Z" fill="#c084fc"/>
        <circle cx="12" cy="24" r="3" fill="#ff7a18" stroke="#fde047" stroke-width="1"/>
        <circle cx="24" cy="24" r="3" fill="#ff7a18" stroke="#fde047" stroke-width="1"/>`;
      break;
    case 'lemans-fin':
      body = `
        <path d="M6 26 L16 10 L21 10 L21 26 Z" fill="#c084fc" fill-opacity="0.7" stroke="#e9d5ff" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M6 22 L31 20 L31 24 L6 26 Z" fill="#e2e8f0"/>`;
      break;
    case 'active-aero':
      body = `
        <path d="M5 15 L30 9 L31 13 L6 19 Z" fill="#38bdf8" stroke="#ffffff" stroke-width="1.1"/>
        <path d="M13 17 L15 27 M24 14 L22 27" stroke="#ffd54a" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="13.5" cy="17.5" r="2" fill="#ffffff"/>
        <circle cx="23.5" cy="14.5" r="2" fill="#ffffff"/>`;
      break;
    case 'cyber-blade':
      body = `
        <path d="M4 17 L19 10 L32 8 L28 15 L14 19 L4 21 Z" fill="#22d3ee" fill-opacity="0.35" stroke="#38bdf8" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M7 22 L29 16" stroke="#ff2bd6" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M14 19 L12 28 M23 16 L24 28" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round"/>`;
      break;
    case 'dragon-wings':
      body = `
        <path d="M18 25 L6 12 L13 14 L10 8 L18 16 L26 8 L23 14 L30 12 Z" fill="#facc15" stroke="#fef08a" stroke-width="1.2" stroke-linejoin="round"/>
        <line x1="12" y1="27" x2="24" y2="27" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>`;
      break;
    default:
      body = `<path d="M6 14 L30 12 L28 17 L8 19 Z" fill="#cbd5e1"/>`;
  }
  return `<svg class="part-mini-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">${body}</svg>`;
}

function wheelMiniSvg(part) {
  const id = part.id;
  let inner = '';
  let rimColor = '#cbd5e1';
  let hubColor = '#ffffff';

  switch (id) {
    case 'five-spoke':
      inner = `<g stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round">
        <line x1="18" y1="6.5" x2="18" y2="15"/>
        <line x1="28.8" y1="14.5" x2="21" y2="17"/>
        <line x1="24.6" y1="27.2" x2="19.8" y2="20.5"/>
        <line x1="11.4" y1="27.2" x2="16.2" y2="20.5"/>
        <line x1="7.2" y1="14.5" x2="15" y2="17"/>
      </g>`;
      break;
    case 'steel-deep':
      rimColor = '#94a3b8';
      inner = `<circle cx="18" cy="18" r="10.5" fill="#334155" stroke="#cbd5e1" stroke-width="1.2"/>
        <circle cx="18" cy="11.5" r="2" fill="#0f172a"/>
        <circle cx="24" cy="15.5" r="2" fill="#0f172a"/>
        <circle cx="22" cy="22.8" r="2" fill="#0f172a"/>
        <circle cx="14" cy="22.8" r="2" fill="#0f172a"/>
        <circle cx="12" cy="15.5" r="2" fill="#0f172a"/>`;
      break;
    case 'bbs-gold':
      rimColor = '#facc15';
      hubColor = '#fef08a';
      inner = `<g stroke="#facc15" stroke-width="1.2">
        <line x1="18" y1="7" x2="18" y2="29"/>
        <line x1="7" y1="18" x2="29" y2="18"/>
        <line x1="10" y1="10" x2="26" y2="26"/>
        <line x1="26" y1="10" x2="10" y2="26"/>
        <circle cx="18" cy="18" r="7.5" fill="none"/>
      </g>`;
      break;
    case 'offroad-beadlock':
      rimColor = '#cbd5e1';
      inner = `<circle cx="18" cy="18" r="11.5" stroke="#f97316" stroke-width="1.6" stroke-dasharray="2.4 2.4"/>
        <g stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round">
          <line x1="18" y1="8.5" x2="18" y2="27.5"/>
          <line x1="9.8" y1="13.2" x2="26.2" y2="22.8"/>
          <line x1="26.2" y1="13.2" x2="9.8" y2="22.8"/>
        </g>`;
      break;
    case 'te37-bronze':
      rimColor = '#d97706';
      hubColor = '#fcd34d';
      inner = `<g stroke="#d97706" stroke-width="2.4" stroke-linecap="round">
        <line x1="18" y1="7" x2="18" y2="29"/>
        <line x1="8.5" y1="12.5" x2="27.5" y2="23.5"/>
        <line x1="27.5" y1="12.5" x2="8.5" y2="23.5"/>
      </g>`;
      break;
    case 'flame-blade':
      rimColor = '#fb923c';
      hubColor = '#fde047';
      inner = `<g stroke="#fb923c" stroke-width="2" stroke-linecap="round" fill="none">
        <path d="M18 18 Q21 11 16 7"/>
        <path d="M18 18 Q25 18 28 13"/>
        <path d="M18 18 Q22 25 25 27"/>
        <path d="M18 18 Q13 24 11 27"/>
        <path d="M18 18 Q11 18 8 13"/>
      </g>`;
      break;
    case 'turbofan-aero':
      rimColor = '#e2e8f0';
      inner = `<circle cx="18" cy="18" r="10.5" fill="#1e293b" stroke="#38bdf8" stroke-width="1.2"/>
        <circle cx="18" cy="18" r="8.2" stroke="#e2e8f0" stroke-width="2.2" stroke-dasharray="2.2 2.2"/>
        <circle cx="18" cy="18" r="4.2" fill="#38bdf8"/>`;
      break;
    case 'carbon-star':
      rimColor = '#94a3b8';
      hubColor = '#ef4444';
      inner = `<polygon points="18,7 20.5,14.5 28.5,14.5 22,19 24.5,27 18,22.2 11.5,27 14,19 7.5,14.5 15.5,14.5"
        fill="#334155" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="round"/>`;
      break;
    case 'neon-disc':
      rimColor = '#38bdf8';
      hubColor = '#ff2bd6';
      inner = `<circle cx="18" cy="18" r="10.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>
        <circle cx="18" cy="18" r="7.2" stroke="#ff2bd6" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      break;
    case 'nio-petal':
      rimColor = '#e2e8f0';
      hubColor = '#1e222b';
      inner = `<g stroke="#1e222b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(72 18 18)"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(144 18 18)"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(216 18 18)"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(288 18 18)"/>
        </g>
        <g stroke="#f1f5f9" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(72 18 18)"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(144 18 18)"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(216 18 18)"/>
          <path d="M18 14 L18 11 L13.5 6.8 M18 11 L22.5 6.8" transform="rotate(288 18 18)"/>
        </g>`;
      break;
    case 'plasma-reactor':
      rimColor = '#a855f7';
      hubColor = '#38bdf8';
      inner = `<circle cx="18" cy="18" r="10.8" fill="#1e1b4b" stroke="#38bdf8" stroke-width="1.8"/>
        <circle cx="18" cy="18" r="7" stroke="#f0abfc" stroke-width="1.6" stroke-dasharray="3.5 2.5"/>
        <circle cx="18" cy="18" r="3.8" fill="#ffffff"/>`;
      break;
    default:
      inner = `<circle cx="18" cy="18" r="8" stroke="#cbd5e1" stroke-width="1.6"/>`;
  }

  return `<svg class="part-mini-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="14" fill="#0b1020" stroke="${rimColor}" stroke-width="2.2"/>
    ${inner}
    <circle cx="18" cy="18" r="3" fill="${hubColor}"/>
  </svg>`;
}

function flameMiniSvg(part) {
  const gId = uid('fm', part.id);
  const f = FLAME_COLORS[part.id] || FLAME_COLORS.blue;
  const c0 = f.outer?.[0] || '#0284c7';
  const c1 = f.outer?.[1] || '#38bdf8';
  const c2 = f.outer?.[2] || '#bae6fd';
  const core = f.inner || '#ffffff';

  const stops = part.id === 'rainbow'
    ? `<stop offset="0%" stop-color="#ff2bd6"/>
       <stop offset="35%" stop-color="#ff9e00"/>
       <stop offset="68%" stop-color="#7cff3f"/>
       <stop offset="100%" stop-color="#38bdf8"/>`
    : `<stop offset="0%" stop-color="${c0}"/>
       <stop offset="55%" stop-color="${c1}"/>
       <stop offset="100%" stop-color="${c2}"/>`;

  return `<svg class="part-mini-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="${gId}" x1="18" y1="4" x2="18" y2="32" gradientUnits="userSpaceOnUse">
        ${stops}
      </linearGradient>
    </defs>
    <path d="M18 4 C23 11 29 15 28 22.5 C27.4 28.5 23 32 18 32 C13 32 8.6 28.5 8 22.5 C7.5 17.5 10.6 13.5 13 11.2 C12.5 14.2 14.2 15.6 15.2 15.6 C14.5 11.2 15.8 7.4 18 4 Z"
          fill="url(#${gId})" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>
    <path d="M18 14 C21 18 23.2 20.6 22.8 24.4 C22.5 27.6 20.5 29.5 18 29.5 C15.5 29.5 13.5 27.6 13.2 24.4 C12.9 21.4 15.2 18.2 18 14 Z"
          fill="${core}" opacity="0.92"/>
  </svg>`;
}

export function renderPartMiniIcon(catId, part) {
  let svg = '';
  if (catId === 'paint') svg = paintMiniSvg(part);
  else if (catId === 'spoiler') svg = spoilerMiniSvg(part);
  else if (catId === 'wheels') svg = wheelMiniSvg(part);
  else if (catId === 'flame') svg = flameMiniSvg(part);
  if (!svg) return '';
  return `<span class="part-mini-icon is-${catId}">${svg}</span>`;
}
