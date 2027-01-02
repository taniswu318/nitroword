/**
 * car-3d-prototype.js — Three.js 程序化高精度 3D 超级跑车与影棚展台模块
 *
 * 原型设定：GOLDEN REX // 赛博暴龙 GT-X（融合「黄金暴龙」与「赛博激光」视觉基因）
 * 建模规范：
 *   1. 主流线车身采用 THREE.Shape + bezierCurveTo + absarc 精确勾勒低趴侧面轮廓，
 *      经 ExtrudeGeometry（开启 5 段平滑倒角 bevel）拉伸并经 toCreasedNormals 生成丝滑曲面法线。
 *   2. 模块化高精组件：全包覆深色高反曲面座舱玻璃与内舱、双层碳纤鹅颈式 GT 尾翼、
 *      立体外露刀锋 LED 大灯与内凹贯穿式发光尾灯带、五鳍文丘里后扩散器与双边四出钛合金排气、
 *      四轮独立总成（旋转层：热熔宽胎 + 5组双辐条轮毂 + 中央锁止螺母；静止层：打孔通风刹车盘 + 六活塞卡钳）。
 *   3. 动态双层半透明等离子尾焰（AdditiveBlending + 软羽化渐变贴图，层次分明零边界裁剪）。
 *   4. RoomEnvironment + PMREMGenerator 影棚级金属清漆反射与深色霓虹旋转展台。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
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
} from './car-3d-glb-loader.js?v=57';
import { Car3DCustomizer, PAINT_3D, createPlasmaGradientTexture } from './car-3d-paint.js?v=29';

const BASE_STUDIO_LIGHTING = {
  exposure: 1.16,
  envIntensity: 1.22,
  hemi: 0.72,
  key: 2.45,
  rim: 2.15,
  sideFill: 0.95,
};

/* ------------------------------------------------------------------ */
/* 展厅 3D 车型元数据                                                  */
/* ------------------------------------------------------------------ */

export const SHOWROOM_MODELS = {
  'nio-ep9': {
    id: 'nio-ep9',
    code: 'NIO EP9 // 3D',
    rarityLabel: '传奇藏品 · 极速 313 km/h',
    name: '蔚来 EP9',
    accentHex: '#4d79d6',
    hint: '拖拽 360° 环视 LMP 低趴碳纤宽体 · 滚轮缩放检视花瓣轮毂与全息座舱细节',
    defaultLighting: 1.0,
    isGlb: true,
    supportsPaint: true,
    paintNote: '涂装以色相偏移保留原厂拉花，点「原厂」恢复',
    supportsSpoilerToggle: false,
    spoilerLockReason: '原厂一体主动式尾翼',
    atmosphere: {
      neonColor: 0x4d79d6,
      sideFillColor: 0xbad7ff,
      flameOuter: [34, 69, 148],
      flameMid: [77, 121, 214],
      flameCore: [232, 246, 255],
    },
  },
  'pagani-zonda-r': {
    id: 'pagani-zonda-r',
    code: 'PAGANI ZONDA R // 3D',
    rarityLabel: '传奇赛道版 · 极速 375 km/h',
    name: '帕加尼 Zonda R',
    accentHex: '#eab308',
    hint: '拖拽 360° 环视全裸碳纤单体壳 · 滚轮缩放检视金色锻造轮毂与四出中置排气',
    defaultLighting: 1.0,
    isGlb: true,
    supportsPaint: true,
    paintNote: '裸碳车身染成彩色碳纤，黑色空力套件保留',
    supportsSpoilerToggle: false,
    spoilerLockReason: '原厂固定式碳纤尾翼',
    atmosphere: {
      neonColor: 0xeab308,
      sideFillColor: 0xfde68a,
      flameOuter: [245, 158, 11],
      flameMid: [253, 224, 71],
      flameCore: [255, 252, 235],
    },
  },
  'koenigsegg-jesko-attack': {
    id: 'koenigsegg-jesko-attack',
    code: 'JESKO ATTACK // 3D',
    rarityLabel: '传奇赛道版 · 极速 482 km/h',
    name: '柯尼塞格 Jesko Attack',
    accentHex: '#22c55e',
    hint: '拖拽 360° 环视珍珠白清漆与碳纤套件 · 支持开关天鹅颈大尾翼与荧光绿卡钳检视',
    defaultLighting: 0.74,
    isGlb: true,
    supportsPaint: true,
    supportsSpoilerToggle: true,
    atmosphere: {
      neonColor: 0x22c55e,
      sideFillColor: 0xbbf7d0,
      flameOuter: [16, 185, 129],
      flameMid: [74, 222, 128],
      flameCore: [236, 253, 245],
    },
  },
  'lego-ferrari-fxxk': {
    id: 'lego-ferrari-fxxk',
    code: 'LEGO 42212 FXX K // 3D',
    rarityLabel: '联名典藏 · 极速 350 km/h',
    name: '乐高法拉利 FXX K',
    accentHex: '#ef4444',
    hint: '拖拽 360° 环视乐高机械组 42212 红黑积木结构 · 滚轮缩放检视分体尾翼与四轮旋转',
    defaultLighting: 0.95,
    isGlb: true,
    supportsPaint: true,
    supportsSpoilerToggle: false,
    spoilerLockReason: '原厂一体式分体积木尾翼',
    atmosphere: {
      neonColor: 0xef4444,
      sideFillColor: 0xfecaca,
      flameOuter: [220, 38, 38],
      flameMid: [249, 115, 22],
      flameCore: [255, 247, 237],
    },
  },
  'lego-mclaren-senna-gtr': {
    id: 'lego-mclaren-senna-gtr',
    code: 'LEGO 42123 SENNA GTR // 3D',
    rarityLabel: '联名典藏 · 极速 340 km/h',
    name: '乐高迈凯伦塞纳 GTR',
    accentHex: '#0ea5e9',
    hint: '拖拽 360° 环视乐高机械组 42123 蓝黄竞速涂装与孔梁结构 · 滚轮缩放检视赛道宽体与四轮旋转',
    defaultLighting: 0.95,
    isGlb: true,
    supportsPaint: true,
    paintNote: '涂装以色相偏移保留蓝黄竞速拉花，点「原厂」恢复',
    supportsSpoilerToggle: false,
    spoilerLockReason: '原厂一体式乐高赛道尾翼',
    atmosphere: {
      neonColor: 0x0ea5e9,
      sideFillColor: 0xbae6fd,
      flameOuter: [2, 132, 199],
      flameMid: [56, 189, 248],
      flameCore: [240, 249, 255],
    },
  },
  'tesla-cybertruck': {
    id: 'tesla-cybertruck',
    code: 'CYBERTRUCK // 3D',
    rarityLabel: '稀有 · 极速 209 km/h',
    name: '特斯拉 Cybertruck',
    accentHex: '#94a3b8',
    hint: '拖拽 360° 环视冷轧不锈钢外骨骼几何折面 · 滚轮缩放检视贯穿式冰刃灯带与越野轮组',
    defaultLighting: 0.92,
    isGlb: true,
    supportsPaint: true,
    paintNote: '不锈钢外骨骼改色，点「原厂」恢复冷轧钢',
    supportsSpoilerToggle: false,
    spoilerLockReason: '纯电赛博皮卡无 GT 尾翼',
    atmosphere: {
      neonColor: 0x38bdf8,
      sideFillColor: 0xe2e8f0,
      flameOuter: [14, 165, 233],
      flameMid: [125, 211, 252],
      flameCore: [248, 250, 252],
    },
  },
  'lykan-hypersport': {
    id: 'lykan-hypersport',
    code: 'LYKAN HYPERSPORT NEON EDITION // 3D',
    rarityLabel: '传奇 · 极速 395 km/h',
    name: '莱肯 Lykan HyperSport Neon Edition',
    accentHex: '#38bdf8',
    hint: '拖拽 360° 环视黑蓝霓虹钻石棱角车身 · 滚轮缩放检视霓虹轮毂与碳纤尾翼',
    defaultLighting: 0.95,
    isGlb: true,
    supportsPaint: true,
    supportsSpoilerToggle: true,
    atmosphere: {
      neonColor: 0x38bdf8,
      sideFillColor: 0xbae6fd,
      flameOuter: [2, 132, 199],
      flameMid: [56, 189, 248],
      flameCore: [240, 249, 255],
    },
  },
  'ford-mustang-gt': {
    id: 'ford-mustang-gt',
    code: 'MUSTANG GT // 3D',
    rarityLabel: '普通 · 极速 240 km/h',
    name: '福特野马 GT',
    accentHex: '#f97316',
    hint: '拖拽 360° 环视 2005 款 S197 复古肌肉线条 · 滚轮缩放检视三圆尾灯与白色内饰',
    defaultLighting: 0.95,
    isGlb: true,
    supportsPaint: true,
    supportsSpoilerToggle: false,
    spoilerLockReason: '原厂无 GT 尾翼',
    atmosphere: {
      neonColor: 0xf97316,
      sideFillColor: 0xffedd5,
      flameOuter: [234, 88, 12],
      flameMid: [249, 115, 22],
      flameCore: [255, 247, 237],
    },
  },
  'dodge-challenger-demon': {
    id: 'dodge-challenger-demon',
    code: 'CHALLENGER DEMON // 3D',
    rarityLabel: '普通 · 极速 270 km/h',
    name: '道奇挑战者 Demon',
    accentHex: '#ef4444',
    hint: '拖拽 360° 环视暗红宽体轮眉与机盖进气口 · 滚轮缩放检视直线加速宽胎',
    defaultLighting: 0.95,
    isGlb: true,
    supportsPaint: true,
    supportsSpoilerToggle: false,
    spoilerLockReason: '原厂鸭尾扰流烘焙在车身内',
    atmosphere: {
      neonColor: 0xef4444,
      sideFillColor: 0xfecaca,
      flameOuter: [220, 38, 38],
      flameMid: [239, 68, 68],
      flameCore: [254, 242, 242],
    },
  },
  'ford-f150-raptor': {
    id: 'ford-f150-raptor',
    code: 'F-150 RAPTOR // 3D',
    rarityLabel: '普通 · 极速 172 km/h',
    name: '福特 F-150 Raptor',
    accentHex: '#2563eb',
    hint: '拖拽 360° 环视蓝色猛禽皮卡与货斗盖 · 滚轮缩放检视全地形越野胎',
    defaultLighting: 0.95,
    isGlb: true,
    supportsPaint: true,
    supportsSpoilerToggle: false,
    spoilerLockReason: '越野皮卡无 GT 尾翼',
    atmosphere: {
      neonColor: 0x2563eb,
      sideFillColor: 0xbfdbfe,
      flameOuter: [37, 99, 235],
      flameMid: [56, 189, 248],
      flameCore: [239, 246, 255],
    },
  },
  'peugeot-inception': {
    id: 'peugeot-inception', code: 'PEUGEOT INCEPTION // 3D', rarityLabel: '史诗 · 极速 250 km/h',
    name: '标致 Inception 概念车', accentHex: '#38bdf8', hint: '拖拽 360° 环视标致 Inception 概念车 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [28, 94, 124], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mazda-furai': {
    id: 'mazda-furai', code: 'MAZDA FURAI // 3D', rarityLabel: '史诗 · 极速 290 km/h',
    name: '马自达 Furai', accentHex: '#dc2626', hint: '拖拽 360° 环视马自达 Furai · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xe2e8f0, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },
  'ford-gt': {
    id: 'ford-gt', code: 'FORD GT // 3D', rarityLabel: '史诗 · 极速 347 km/h',
    name: '福特 GT', accentHex: '#2563eb', hint: '拖拽 360° 环视福特 GT · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x2563eb, sideFillColor: 0xe2e8f0, flameOuter: [18, 49, 117], flameMid: [37, 99, 235], flameCore: [248, 250, 252] },
  },
  'de-tomaso-p72': {
    id: 'de-tomaso-p72', code: 'DE TOMASO P72 // 3D', rarityLabel: '传奇 · 极速 340 km/h',
    name: 'De Tomaso P72', accentHex: '#dc2626', hint: '拖拽 360° 环视De Tomaso P72 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xe2e8f0, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },
  'porsche-918-asphalt': {
    id: 'porsche-918-asphalt', code: 'PORSCHE 918 SPYDER ASPHALT EDITION // 3D', rarityLabel: '传奇 · 极速 345 km/h',
    name: '保时捷 918 Spyder Asphalt Edition', accentHex: '#38bdf8', hint: '拖拽 360° 环视保时捷 918 Spyder Asphalt Edition · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [28, 94, 124], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'apollo-evo': {
    id: 'apollo-evo', code: 'APOLLO EVO // 3D', rarityLabel: '传奇 · 极速 335 km/h',
    name: '阿波罗 EVO', accentHex: '#e2e8f0', hint: '拖拽 360° 环视阿波罗 EVO · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xe2e8f0, sideFillColor: 0xe2e8f0, flameOuter: [113, 116, 120], flameMid: [226, 232, 240], flameCore: [248, 250, 252] },
  },
  'ferrari-laferrari': {
    id: 'ferrari-laferrari', code: 'FERRARI LAFERRARI // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '法拉利 LaFerrari', accentHex: '#dc2626', hint: '拖拽 360° 环视法拉利 LaFerrari · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xe2e8f0, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },
  'mclaren-w1': {
    id: 'mclaren-w1', code: 'MCLAREN W1 // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '迈凯伦 W1', accentHex: '#f97316', hint: '拖拽 360° 环视迈凯伦 W1 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xf97316, sideFillColor: 0xe2e8f0, flameOuter: [124, 57, 11], flameMid: [249, 115, 22], flameCore: [248, 250, 252] },
  },
  'ferrari-fxxk-real': {
    id: 'ferrari-fxxk-real', code: 'FERRARI FXX K // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '法拉利 FXX K', accentHex: '#dc2626', hint: '拖拽 360° 环视法拉利 FXX K · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xe2e8f0, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },
  'nilu27': {
    id: 'nilu27', code: 'NILU27 NILU // 3D', rarityLabel: '传奇 · 极速 400 km/h',
    name: 'Nilu27', accentHex: '#f8fafc', hint: '拖拽 360° 环视Nilu27 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xf8fafc, sideFillColor: 0xe2e8f0, flameOuter: [124, 125, 126], flameMid: [248, 250, 252], flameCore: [248, 250, 252] },
  },
  'jesko-sadairs-spear': {
    id: 'jesko-sadairs-spear', code: 'KOENIGSEGG JESKO SADAIR\'S SPEAR // 3D', rarityLabel: '传奇 · 极速约 480 km/h',
    name: '柯尼塞格 Jesko Sadair\'s Spear', accentHex: '#d97706', hint: '拖拽 360° 环视柯尼塞格 Jesko Sadair\'s Spear · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xd97706, sideFillColor: 0xe2e8f0, flameOuter: [108, 59, 3], flameMid: [217, 119, 6], flameCore: [248, 250, 252] },
  },
  'devel-sixteen': {
    id: 'devel-sixteen', code: 'DEVEL SIXTEEN // 3D', rarityLabel: '传奇 · 极速 560 km/h',
    name: 'Devel Sixteen', accentHex: '#e2e8f0', hint: '拖拽 360° 环视Devel Sixteen · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xe2e8f0, sideFillColor: 0xe2e8f0, flameOuter: [113, 116, 120], flameMid: [226, 232, 240], flameCore: [248, 250, 252] },
  },
  'lamborghini-fenomeno': {
    id: 'lamborghini-fenomeno', code: 'LAMBORGHINI FENOMENO // 3D', rarityLabel: '传奇 · 极速 >350 km/h',
    name: '兰博基尼 Fenomeno', accentHex: '#eab308', hint: '拖拽 360° 环视兰博基尼 Fenomeno · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xeab308, sideFillColor: 0xfde68a, flameOuter: [113, 80, 4], flameMid: [234, 179, 8], flameCore: [248, 250, 252] },
  },
  'bugatti-tourbillon': {
    id: 'bugatti-tourbillon', code: 'BUGATTI TOURBILLON // 3D', rarityLabel: '传奇 · 极速 445 km/h',
    name: '布加迪 Tourbillon', accentHex: '#7dd3fc', hint: '拖拽 360° 环视布加迪 Tourbillon · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂主动式尾翼',
    paintNote: '涂装只染浅蓝前/侧身，深蓝后身保留双色',
    atmosphere: { neonColor: 0x7dd3fc, sideFillColor: 0xe0f2fe, flameOuter: [62, 105, 126], flameMid: [125, 211, 252], flameCore: [248, 250, 252] },
  },
  'pagani-huayra-r-evo': {
    id: 'pagani-huayra-r-evo', code: 'PAGANI HUAYRA R EVO ROADSTER // 3D', rarityLabel: '殿堂藏品 · 极速 350 km/h',
    name: '帕加尼 Huayra R Evo Roadster', accentHex: '#d4af37', hint: '拖拽 360° 环视帕加尼 Huayra R Evo Roadster · 滚轮缩放检视细节',
    defaultLighting: 0.9, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂赛道大尾翼一体成型',
    paintNote: '白金拉花贴图乘色，点「原厂」恢复',
    atmosphere: { neonColor: 0xd4af37, sideFillColor: 0xfde68a, flameOuter: [106, 87, 27], flameMid: [212, 175, 55], flameCore: [248, 250, 252] },
  },
  'mclaren-f1': {
    id: 'mclaren-f1', code: 'MCLAREN F1 // 3D', rarityLabel: '传奇 · 极速 386 km/h',
    name: '迈凯伦 F1', accentHex: '#e2e8f0', hint: '拖拽 360° 环视迈凯伦 F1 · 滚轮缩放检视细节',
    defaultLighting: 0.82, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂无 GT 尾翼',
    atmosphere: { neonColor: 0xe2e8f0, sideFillColor: 0xe2e8f0, flameOuter: [113, 116, 120], flameMid: [226, 232, 240], flameCore: [248, 250, 252] },
  },
  'ferrari-f80': {
    id: 'ferrari-f80', code: 'FERRARI F80 // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '法拉利 F80', accentHex: '#dc2626', hint: '拖拽 360° 环视法拉利 F80 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂主动式尾翼',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xfecaca, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },  'toyota-ae86': {
    id: 'toyota-ae86', code: 'TOYOTA AE86 SPRINTER TRUENO // 3D', rarityLabel: '普通 · 极速 195 km/h',
    name: '丰田 AE86 Sprinter Trueno', accentHex: '#f8fafc', hint: '拖拽 360° 环视丰田 AE86 Sprinter Trueno · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xf8fafc, sideFillColor: 0xe2e8f0, flameOuter: [124, 125, 126], flameMid: [248, 250, 252], flameCore: [248, 250, 252] },
  },
  'vw-idr': {
    id: 'vw-idr', code: 'VOLKSWAGEN ID.R // 3D', rarityLabel: '史诗 · 极速 270 km/h',
    name: '大众 ID.R', accentHex: '#38bdf8', hint: '拖拽 360° 环视大众 ID.R · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [28, 94, 124], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mercedes-silver-lightning': {
    id: 'mercedes-silver-lightning', code: 'MERCEDES-BENZ SILVER LIGHTNING // 3D', rarityLabel: '史诗 · 极速 350 km/h',
    name: '奔驰 Silver Lightning', accentHex: '#e2e8f0', hint: '拖拽 360° 环视奔驰 Silver Lightning · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xe2e8f0, sideFillColor: 0xe2e8f0, flameOuter: [113, 116, 120], flameMid: [226, 232, 240], flameCore: [248, 250, 252] },
  },
  'vencer-sarthe': {
    id: 'vencer-sarthe', code: 'VENCER SARTHE // 3D', rarityLabel: '史诗 · 极速 338 km/h',
    name: 'Vencer Sarthe', accentHex: '#7dd3fc', hint: '拖拽 360° 环视Vencer Sarthe · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x7dd3fc, sideFillColor: 0xe2e8f0, flameOuter: [62, 105, 126], flameMid: [125, 211, 252], flameCore: [248, 250, 252] },
  },
  'lamborghini-temerario': {
    id: 'lamborghini-temerario', code: 'LAMBORGHINI TEMERARIO // 3D', rarityLabel: '史诗 · 极速 343 km/h',
    name: '兰博基尼 Temerario', accentHex: '#84cc16', hint: '拖拽 360° 环视兰博基尼 Temerario · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x84cc16, sideFillColor: 0xe2e8f0, flameOuter: [66, 102, 11], flameMid: [132, 204, 22], flameCore: [248, 250, 252] },
  },
  'byd-yangwang-u9': {
    id: 'byd-yangwang-u9', code: 'BYD YANGWANG U9 // 3D', rarityLabel: '史诗 · 极速 309 km/h',
    name: '仰望 U9', accentHex: '#a5b4fc', hint: '拖拽 360° 环视仰望 U9 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xa5b4fc, sideFillColor: 0xe2e8f0, flameOuter: [82, 90, 126], flameMid: [165, 180, 252], flameCore: [248, 250, 252] },
  },
  'lamborghini-temerario-gt3': {
    id: 'lamborghini-temerario-gt3', code: 'LAMBORGHINI TEMERARIO GT3 // 3D', rarityLabel: '史诗 · 极速 290 km/h',
    name: '兰博基尼 Temerario GT3', accentHex: '#16a34a', hint: '拖拽 360° 环视兰博基尼 Temerario GT3 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x16a34a, sideFillColor: 0xe2e8f0, flameOuter: [11, 81, 37], flameMid: [22, 163, 74], flameCore: [248, 250, 252] },
  },
  'lamborghini-countach-lpi': {
    id: 'lamborghini-countach-lpi', code: 'LAMBORGHINI COUNTACH LPI 800-4 // 3D', rarityLabel: '传奇 · 极速 355 km/h',
    name: '兰博基尼 Countach LPI 800-4', accentHex: '#f8fafc', hint: '拖拽 360° 环视兰博基尼 Countach LPI 800-4 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xf8fafc, sideFillColor: 0xe2e8f0, flameOuter: [124, 125, 126], flameMid: [248, 250, 252], flameCore: [248, 250, 252] },
  },
  'apollo-ie': {
    id: 'apollo-ie', code: 'APOLLO INTENSA EMOZIONE // 3D', rarityLabel: '传奇 · 极速 335 km/h',
    name: '阿波罗 IE', accentHex: '#dc2626', hint: '拖拽 360° 环视阿波罗 IE · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xe2e8f0, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },
  'pininfarina-battista': {
    id: 'pininfarina-battista', code: 'PININFARINA BATTISTA // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '宾尼法利纳 Battista', accentHex: '#e2e8f0', hint: '拖拽 360° 环视宾尼法利纳 Battista · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xe2e8f0, sideFillColor: 0xe2e8f0, flameOuter: [113, 116, 120], flameMid: [226, 232, 240], flameCore: [248, 250, 252] },
  },
  'nissan-gtr-r35': {
    id: 'nissan-gtr-r35', code: 'NISSAN GT-R R35 // 3D', rarityLabel: '稀有 · 极速 315 km/h',
    name: '日产 GT-R R35', accentHex: '#e2e8f0', hint: '拖拽 360° 环视日产 GT-R R35 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xe2e8f0, sideFillColor: 0xe2e8f0, flameOuter: [113, 116, 120], flameMid: [226, 232, 240], flameCore: [248, 250, 252] },
  },
  'ferrari-499p': {
    id: 'ferrari-499p', code: 'FERRARI 499P // 3D', rarityLabel: '传奇 · 极速 340 km/h',
    name: '法拉利 499P', accentHex: '#dc2626', hint: '拖拽 360° 环视法拉利 499P · 滚轮缩放检视细节 · 涂装以色相偏移保留勒芒拉花，点「原厂」恢复',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xdc2626, sideFillColor: 0xfecaca, flameOuter: [110, 19, 19], flameMid: [220, 38, 38], flameCore: [248, 250, 252] },
  },
  'rimac-nevera-r': {
    id: 'rimac-nevera-r', code: 'RIMAC NEVERA R // 3D', rarityLabel: '传奇 · 极速 431 km/h',
    name: 'Rimac Nevera R', accentHex: '#38bdf8', hint: '拖拽 360° 环视Rimac Nevera R · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [28, 94, 124], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ford-mustang-rtr': {
    id: 'ford-mustang-rtr', code: 'FORD MUSTANG RTR SPEC 5-FD // 3D', rarityLabel: '史诗 · 极速 300 km/h',
    name: '福特野马 RTR Spec 5-FD', accentHex: '#f59e0b', hint: '拖拽 360° 环视福特野马 RTR Spec 5-FD · 涂装条可切换 RTR拉花 皮肤',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0xf59e0b, sideFillColor: 0xfde68a, flameOuter: [146, 64, 14], flameMid: [245, 158, 11], flameCore: [255, 251, 235] },
  },
  'mazda-rx7': {
    id: 'mazda-rx7', code: 'MAZDA RX-7 SPIRIT R // 3D', rarityLabel: '稀有 · 极速 250 km/h',
    name: '马自达 RX-7 Spirit R', accentHex: '#f8fafc', hint: '拖拽 360° 环视马自达 RX-7 Spirit R · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'nissan-r34': {
    id: 'nissan-r34', code: 'NISSAN SKYLINE GT-R R34 // 3D', rarityLabel: '稀有 · 极速 265 km/h',
    name: '日产 Skyline GT-R R34', accentHex: '#2563eb', hint: '拖拽 360° 环视日产 Skyline GT-R R34 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mercedes-g63': {
    id: 'mercedes-g63', code: 'MERCEDES-AMG G 63 // 3D', rarityLabel: '稀有 · 极速 220 km/h',
    name: '奔驰 G63 AMG', accentHex: '#111827', hint: '拖拽 360° 环视奔驰 G63 AMG · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'porsche-911-gt3rs': {
    id: 'porsche-911-gt3rs', code: 'PORSCHE 911 GT3 RS // 3D', rarityLabel: '史诗 · 极速 312 km/h',
    name: '保时捷 911 GT3 RS', accentHex: '#f8fafc', hint: '拖拽 360° 环视保时捷 911 GT3 RS · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ferrari-sf90': {
    id: 'ferrari-sf90', code: 'FERRARI SF90 STRADALE // 3D', rarityLabel: '传奇 · 极速 340 km/h',
    name: '法拉利 SF90 Stradale', accentHex: '#dc2626', hint: '拖拽 360° 环视法拉利 SF90 Stradale · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'lamborghini-revuelto': {
    id: 'lamborghini-revuelto', code: 'LAMBORGHINI REVUELTO // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '兰博基尼 Revuelto', accentHex: '#f97316', hint: '拖拽 360° 环视兰博基尼 Revuelto · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'czinger-21c': {
    id: 'czinger-21c', code: 'CZINGER 21C // 3D', rarityLabel: '传奇 · 极速 408 km/h',
    name: 'Czinger 21C', accentHex: '#cbd5e1', hint: '拖拽 360° 环视Czinger 21C · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'rimac-nevera': {
    id: 'rimac-nevera', code: 'RIMAC NEVERA // 3D', rarityLabel: '传奇 · 极速 412 km/h',
    name: 'Rimac Nevera', accentHex: '#334155', hint: '拖拽 360° 环视Rimac Nevera · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'bugatti-bolide': {
    id: 'bugatti-bolide', code: 'BUGATTI BOLIDE // 3D', rarityLabel: '传奇 · 极速 400+ km/h',
    name: '布加迪 Bolide', accentHex: '#2563eb', hint: '拖拽 360° 环视布加迪 Bolide · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ssc-tuatara': {
    id: 'ssc-tuatara', code: 'SSC TUATARA // 3D', rarityLabel: '传奇 · 极速 474 km/h',
    name: 'SSC Tuatara', accentHex: '#f8fafc', hint: '拖拽 360° 环视SSC Tuatara · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'aspark-owl': {
    id: 'aspark-owl', code: 'ASPARK OWL // 3D', rarityLabel: '传奇 · 极速 413 km/h',
    name: 'Aspark Owl', accentHex: '#38bdf8', hint: '拖拽 360° 环视Aspark Owl · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ferrari-daytona-sp3': {
    id: 'ferrari-daytona-sp3', code: '法拉利 DAYTONA SP3 // 3D', rarityLabel: '传奇 · 极速 340 km/h',
    name: '法拉利 Daytona SP3', accentHex: '#38bdf8', hint: '拖拽 360° 环视法拉利 Daytona SP3 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'minecraft-minecart': {
    id: 'minecraft-minecart', code: '我的世界矿车 // 3D', rarityLabel: '普通 · 极速 29 km/h',
    name: '我的世界矿车', accentHex: '#38bdf8', hint: '拖拽 360° 环视我的世界矿车 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'benz-patent-motorwagen': {
    id: 'benz-patent-motorwagen', code: '奔驰1号 // 3D', rarityLabel: '普通 · 极速 16 km/h',
    name: '奔驰1号', accentHex: '#38bdf8', hint: '拖拽 360° 环视奔驰1号 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'hongqi-s9': {
    id: 'hongqi-s9', code: '红旗 S9 // 3D', rarityLabel: '传奇 · 极速 400 km/h',
    name: '红旗 S9', accentHex: '#38bdf8', hint: '拖拽 360° 环视红旗 S9 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'aston-valkyrie-amr-pro': {
    id: 'aston-valkyrie-amr-pro', code: '阿斯顿马丁 VALKYRIE AMR PRO // 3D', rarityLabel: '传奇 · 极速 362 km/h',
    name: '阿斯顿马丁 Valkyrie AMR Pro', accentHex: '#38bdf8', hint: '拖拽 360° 环视阿斯顿马丁 Valkyrie AMR Pro · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'lotus-evija': {
    id: 'lotus-evija', code: '路特斯 EVIJA // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '路特斯 Evija', accentHex: '#38bdf8', hint: '拖拽 360° 环视路特斯 Evija · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'lotus-evija-x': {
    id: 'lotus-evija-x', code: '路特斯 EVIJA X // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '路特斯 Evija X', accentHex: '#38bdf8', hint: '拖拽 360° 环视路特斯 Evija X · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'lotus-e-r9': {
    id: 'lotus-e-r9', code: '路特斯 E-R9 // 3D', rarityLabel: '史诗 · 极速 360 km/h',
    name: '路特斯 E-R9', accentHex: '#38bdf8', hint: '拖拽 360° 环视路特斯 E-R9 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'lamborghini-scv12': {
    id: 'lamborghini-scv12', code: '兰博基尼 ESSENZA SCV12 // 3D', rarityLabel: '传奇 · 极速 330 km/h',
    name: '兰博基尼 Essenza SCV12', accentHex: '#38bdf8', hint: '拖拽 360° 环视兰博基尼 Essenza SCV12 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'tushek-aeon-e': {
    id: 'tushek-aeon-e', code: 'TUSHEK AEON E // 3D', rarityLabel: '传奇 · 极速 450 km/h',
    name: 'Tushek Aeon E', accentHex: '#38bdf8', hint: '拖拽 360° 环视Tushek Aeon E · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'tushek-aeon-r': {
    id: 'tushek-aeon-r', code: 'TUSHEK AEON R // 3D', rarityLabel: '传奇 · 极速 450 km/h',
    name: 'Tushek Aeon R', accentHex: '#38bdf8', hint: '拖拽 360° 环视Tushek Aeon R · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'koenigsegg-jesko-absolut': {
    id: 'koenigsegg-jesko-absolut', code: '科尼塞格 JESKO ABSOLUT // 3D', rarityLabel: '传奇 · 极速 531 km/h',
    name: '科尼塞格 Jesko Absolut', accentHex: '#38bdf8', hint: '拖拽 360° 环视科尼塞格 Jesko Absolut · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mclaren-senna': {
    id: 'mclaren-senna', code: '迈凯伦 SENNA // 3D', rarityLabel: '传奇 · 极速 340 km/h',
    name: '迈凯伦 Senna', accentHex: '#38bdf8', hint: '拖拽 360° 环视迈凯伦 Senna · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mclaren-senna-gtr': {
    id: 'mclaren-senna-gtr', code: '迈凯伦 SENNA GTR // 3D', rarityLabel: '传奇 · 极速 313 km/h',
    name: '迈凯伦 Senna GTR', accentHex: '#38bdf8', hint: '拖拽 360° 环视迈凯伦 Senna GTR · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'porsche-mission-r': {
    id: 'porsche-mission-r', code: '保时捷 MISSION R // 3D', rarityLabel: '史诗 · 极速 300 km/h',
    name: '保时捷 Mission R', accentHex: '#38bdf8', hint: '拖拽 360° 环视保时捷 Mission R · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'toyota-gr-gt': {
    id: 'toyota-gr-gt', code: '丰田 GR GT // 3D', rarityLabel: '史诗 · 极速 320 km/h',
    name: '丰田 GR GT', accentHex: '#38bdf8', hint: '拖拽 360° 环视丰田 GR GT · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'hennessey-venom-f5': {
    id: 'hennessey-venom-f5', code: 'HENNESSEY VENOM F5 // 3D', rarityLabel: '传奇 · 极速 500 km/h',
    name: 'Hennessey Venom F5', accentHex: '#38bdf8', hint: '拖拽 360° 环视Hennessey Venom F5 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'hennessey-venom-f5-revolution': {
    id: 'hennessey-venom-f5-revolution', code: 'HENNESSEY VENOM F5 REVOLUTION // 3D', rarityLabel: '传奇 · 极速 402 km/h',
    name: 'Hennessey Venom F5 Revolution', accentHex: '#38bdf8', hint: '拖拽 360° 环视Hennessey Venom F5 Revolution · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'vanda-dendrobium': {
    id: 'vanda-dendrobium', code: 'VANDA ELECTRICS DENDROBIUM // 3D', rarityLabel: '史诗 · 极速 320 km/h',
    name: 'Vanda Electrics Dendrobium', accentHex: '#38bdf8', hint: '拖拽 360° 环视Vanda Electrics Dendrobium · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'koenigsegg-chimera': {
    id: 'koenigsegg-chimera', code: '科尼塞格 CHIMERA // 3D', rarityLabel: '传奇 · 极速 447 km/h',
    name: '科尼塞格 Chimera', accentHex: '#38bdf8', hint: '拖拽 360° 环视科尼塞格 Chimera · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'arash-imperium': {
    id: 'arash-imperium', code: 'ARASH IMPERIUM // 3D', rarityLabel: '传奇 · 极速 520 km/h',
    name: 'Arash Imperium', accentHex: '#38bdf8', hint: '拖拽 360° 环视Arash Imperium · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'raesr-tartarus': {
    id: 'raesr-tartarus', code: 'RAESR TARTARUS // 3D', rarityLabel: '传奇 · 极速 530 km/h',
    name: 'Raesr Tartarus', accentHex: '#38bdf8', hint: '拖拽 360° 环视Raesr Tartarus · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'maserati-mc12': {
    id: 'maserati-mc12', code: '玛莎拉蒂 MC12 // 3D', rarityLabel: '传奇 · 极速 330 km/h',
    name: '玛莎拉蒂 MC12', accentHex: '#38bdf8', hint: '拖拽 360° 环视玛莎拉蒂 MC12 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'maserati-mc20': {
    id: 'maserati-mc20', code: '玛莎拉蒂 MC20 // 3D', rarityLabel: '史诗 · 极速 325 km/h',
    name: '玛莎拉蒂 MC20', accentHex: '#38bdf8', hint: '拖拽 360° 环视玛莎拉蒂 MC20 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mcmurtry-speirling': {
    id: 'mcmurtry-speirling', code: 'MCMURTRY SPÉIRLING // 3D', rarityLabel: '史诗 · 极速 306 km/h',
    name: 'McMurtry Spéirling', accentHex: '#38bdf8', hint: '拖拽 360° 环视McMurtry Spéirling · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mercedes-amg-one': {
    id: 'mercedes-amg-one', code: '奔驰 AMG ONE // 3D', rarityLabel: '传奇 · 极速 352 km/h',
    name: '奔驰 AMG One', accentHex: '#38bdf8', hint: '拖拽 360° 环视奔驰 AMG One · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'genty-akylone': {
    id: 'genty-akylone', code: 'GENTY AKYLONE // 3D', rarityLabel: '传奇 · 极速 354 km/h',
    name: 'Genty Akylone', accentHex: '#38bdf8', hint: '拖拽 360° 环视Genty Akylone · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'lamborghini-sesto-elemento': {
    id: 'lamborghini-sesto-elemento', code: '兰博基尼 SESTO ELEMENTO // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '兰博基尼 Sesto Elemento', accentHex: '#38bdf8', hint: '拖拽 360° 环视兰博基尼 Sesto Elemento · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'bentley-continental-gt3': {
    id: 'bentley-continental-gt3', code: '宾利 CONTINENTAL GT3 // 3D', rarityLabel: '史诗 · 极速 295 km/h',
    name: '宾利 Continental GT3', accentHex: '#38bdf8', hint: '拖拽 360° 环视宾利 Continental GT3 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'toyota-gr-super-sport': {
    id: 'toyota-gr-super-sport', code: '丰田 GR SUPER SPORT CONCEPT // 3D', rarityLabel: '传奇 · 极速 330 km/h',
    name: '丰田 GR Super Sport Concept', accentHex: '#38bdf8', hint: '拖拽 360° 环视丰田 GR Super Sport Concept · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'koenigsegg-cc850': {
    id: 'koenigsegg-cc850', code: '科尼塞格 CC850 // 3D', rarityLabel: '传奇 · 极速 450 km/h',
    name: '科尼塞格 CC850', accentHex: '#38bdf8', hint: '拖拽 360° 环视科尼塞格 CC850 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'dodge-tomahawk-vision-gt': {
    id: 'dodge-tomahawk-vision-gt', code: '道奇 TOMAHAWK VISION GT // 3D', rarityLabel: '传奇 · 极速 402 km/h',
    name: '道奇 Tomahawk Vision GT', accentHex: '#38bdf8', hint: '拖拽 360° 环视道奇 Tomahawk Vision GT · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'pagani-utopia': {
    id: 'pagani-utopia', code: '帕加尼 UTOPIA // 3D', rarityLabel: '传奇 · 极速 350 km/h',
    name: '帕加尼 Utopia', accentHex: '#38bdf8', hint: '拖拽 360° 环视帕加尼 Utopia · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'pagani-imola': {
    id: 'pagani-imola', code: '帕加尼 IMOLA // 3D', rarityLabel: '传奇 · 极速 357 km/h',
    name: '帕加尼 Imola', accentHex: '#38bdf8', hint: '拖拽 360° 环视帕加尼 Imola · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'pagani-huayra-codalunga': {
    id: 'pagani-huayra-codalunga', code: '帕加尼 HUAYRA CODALUNGA // 3D', rarityLabel: '传奇 · 极速 370 km/h',
    name: '帕加尼 Huayra Codalunga', accentHex: '#38bdf8', hint: '拖拽 360° 环视帕加尼 Huayra Codalunga · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'peugeot-9x8': {
    id: 'peugeot-9x8', code: '标致 9X8 // 3D', rarityLabel: '史诗 · 极速 339 km/h',
    name: '标致 9X8', accentHex: '#38bdf8', hint: '拖拽 360° 环视标致 9X8 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'mercedes-biome': {
    id: 'mercedes-biome', code: '奔驰 BIOME // 3D', rarityLabel: '史诗 · 极速 300 km/h',
    name: '奔驰 Biome', accentHex: '#38bdf8', hint: '拖拽 360° 环视奔驰 Biome · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ferrari-f40': {
    id: 'ferrari-f40', code: '法拉利 F40 // 3D', rarityLabel: '传奇 · 极速 324 km/h',
    name: '法拉利 F40', accentHex: '#38bdf8', hint: '拖拽 360° 环视法拉利 F40 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ferrari-512s-modulo': {
    id: 'ferrari-512s-modulo', code: '法拉利 512S MODULO // 3D', rarityLabel: '传奇 · 极速 354 km/h',
    name: '法拉利 512S Modulo', accentHex: '#38bdf8', hint: '拖拽 360° 环视法拉利 512S Modulo · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ferrari-j50': {
    id: 'ferrari-j50', code: '法拉利 J50 // 3D', rarityLabel: '传奇 · 极速 325 km/h',
    name: '法拉利 J50', accentHex: '#38bdf8', hint: '拖拽 360° 环视法拉利 J50 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'cadillac-cien': {
    id: 'cadillac-cien', code: '凯迪拉克 CIEN CONCEPT // 3D', rarityLabel: '史诗 · 极速 349 km/h',
    name: '凯迪拉克 Cien Concept', accentHex: '#38bdf8', hint: '拖拽 360° 环视凯迪拉克 Cien Concept · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'tvr-cerbera-speed12': {
    id: 'tvr-cerbera-speed12', code: 'TVR CERBERA SPEED 12 // 3D', rarityLabel: '传奇 · 极速 386 km/h',
    name: 'TVR Cerbera Speed 12', accentHex: '#38bdf8', hint: '拖拽 360° 环视TVR Cerbera Speed 12 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'faraday-ff91': {
    id: 'faraday-ff91', code: '法拉第未来 FF 91 2.0 FUTURIST ALLIANCE // 3D', rarityLabel: '稀有 · 极速 250 km/h',
    name: '法拉第未来 FF 91 2.0 Futurist Alliance', accentHex: '#38bdf8', hint: '拖拽 360° 环视法拉第未来 FF 91 2.0 Futurist Alliance · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'faraday-ffzero1': {
    id: 'faraday-ffzero1', code: '法拉第未来 FFZERO1 // 3D', rarityLabel: '史诗 · 极速 320 km/h',
    name: '法拉第未来 FFZero1', accentHex: '#38bdf8', hint: '拖拽 360° 环视法拉第未来 FFZero1 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'ginetta-g60': {
    id: 'ginetta-g60', code: 'GINETTA G60 // 3D', rarityLabel: '稀有 · 极速 266 km/h',
    name: 'Ginetta G60', accentHex: '#38bdf8', hint: '拖拽 360° 环视Ginetta G60 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'brabham-bt62': {
    id: 'brabham-bt62', code: 'BRABHAM BT62 // 3D', rarityLabel: '史诗 · 极速 322 km/h',
    name: 'Brabham BT62', accentHex: '#38bdf8', hint: '拖拽 360° 环视Brabham BT62 · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'italdesign-davinci': {
    id: 'italdesign-davinci', code: 'ITALDESIGN DAVINCI // 3D', rarityLabel: '史诗 · 极速 323 km/h',
    name: 'Italdesign DaVinci', accentHex: '#38bdf8', hint: '拖拽 360° 环视Italdesign DaVinci · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
  'inferno-exotic-car': {
    id: 'inferno-exotic-car', code: 'INFERNO AUTOMOBILI INFERNO // 3D', rarityLabel: '传奇 · 极速 395 km/h',
    name: 'Inferno Automobili Inferno', accentHex: '#38bdf8', hint: '拖拽 360° 环视Inferno Automobili Inferno · 滚轮缩放检视细节',
    defaultLighting: 0.95, isGlb: true, supportsPaint: true, supportsSpoilerToggle: false,
    spoilerLockReason: '原厂尾翼一体成型',
    atmosphere: { neonColor: 0x38bdf8, sideFillColor: 0xe2e8f0, flameOuter: [30, 58, 95], flameMid: [56, 189, 248], flameCore: [248, 250, 252] },
  },
};

/* ------------------------------------------------------------------ */
/* 黄金暴龙原厂配色（程序化模型材质套件的出厂状态；涂装改装见          */
/* car-3d-paint.js，点「原厂」精确恢复到此配色）                        */
/* ------------------------------------------------------------------ */

export const PAINT_PRESETS = {
  'golden-rex': {
    id: 'golden-rex',
    name: '黄金暴龙 · 电镀金',
    bodyColor: 0xd4940a,
    sheenColor: 0xfff3b0,
    accentColor: 0x1e222d,     // 曜石黑甲点缀
    caliperColor: 0xff1744,    // 赛道烈红卡钳
    rimColor: 0xfacc15,        // 电镀纯金轮毂
    drlColor: 0xffe066,
    neonColor: 0xffbe0b,
    flameOuter: [249, 115, 22],
    flameMid: [253, 224, 71],
    flameCore: [255, 252, 235],
  },
};

/* ------------------------------------------------------------------ */
/* 程序化纹理生成器（碳纤维编织 / 打孔刹车盘 / 等离子软羽化 / 地面暗影） */
/* ------------------------------------------------------------------ */

function createCarbonFiberTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#12141b';
  ctx.fillRect(0, 0, size, size);

  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const shift = ((x / cell + y / cell) % 2) === 0;
      const grad = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (shift) {
        grad.addColorStop(0, '#2e3342');
        grad.addColorStop(0.5, '#1b1f29');
        grad.addColorStop(1, '#0d0f15');
      } else {
        grad.addColorStop(0, '#10131a');
        grad.addColorStop(0.5, '#252b38');
        grad.addColorStop(1, '#141720');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDrilledRotorTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#b8c0cc';
  ctx.fillRect(0, 0, size, size);

  for (let r = 80; r < 248; r += 2) {
    const shade = 166 + Math.sin(r * 0.65) * 18;
    ctx.strokeStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const arms = 10;
  for (let i = 0; i < arms; i++) {
    const baseAngle = (i / arms) * Math.PI * 2;
    ctx.strokeStyle = '#303540';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let step = 0; step <= 12; step++) {
      const t = step / 12;
      const rad = 122 + t * 110;
      const ang = baseAngle + t * 0.28;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const holeAngleOffset = baseAngle + (Math.PI / arms);
    for (let h = 0; h < 4; h++) {
      const rad = 132 + h * 28;
      const ang = holeAngleOffset + h * 0.085;
      const hx = cx + Math.cos(ang) * rad;
      const hy = cy + Math.sin(ang) * rad;
      ctx.fillStyle = '#12151c';
      ctx.beginPath();
      ctx.arc(hx, hy, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 18, w * 0.5, h * 0.5, w * 0.48);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.94)');
  grad.addColorStop(0.56, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.84, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.save();
  ctx.scale(1.0, 0.5);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 1.0, w * 0.47, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return new THREE.CanvasTexture(canvas);
}

function createTurntableSurfaceTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, cx);
  bg.addColorStop(0, '#161529');
  bg.addColorStop(0.68, '#0e0d1c');
  bg.addColorStop(1, '#080712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  for (let r = 36; r < 246; r += 18) {
    ctx.lineWidth = r % 54 === 0 ? 1.5 : 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/* 几何辅助：居中 Z 轴 + 曲面塑性 + 折角平滑法线 (toCreasedNormals)      */
/* ------------------------------------------------------------------ */

function centerExtrudeZ(geometry, depth) {
  geometry.translate(0, 0, -depth * 0.5);
  return geometry;
}

function smoothAutomotiveGeometry(geometry, creaseAngle = Math.PI * 0.25) {
  geometry.computeVertexNormals();
  return toCreasedNormals(geometry, creaseAngle);
}

/**
 * 焊接重复顶点后重算平滑顶点法线（彻底消除 ExtrudeGeometry 未焊接顶点造成的拉丝伪影）
 * @param {THREE.BufferGeometry} geometry
 * @param {number|null} creaseAngle 折角阈值（传 null 时跳过 toCreasedNormals 保留全平滑）
 * @param {boolean} stripUV 无贴图纯色材质传 true，确保接缝处 100% 焊接
 */
function weldAndSmoothGeometry(geometry, creaseAngle = Math.PI * 0.25, stripUV = false) {
  let src = geometry;
  // 过滤掉 ExtrudeGeometry 产生的极细退化零面积三角面，防止渲染成 1px 亮白拉丝或污染法线
  if (!src.index && src.attributes.position) {
    const pos = src.attributes.position;
    const uv = !stripUV ? src.attributes.uv : null;
    const keptPos = [];
    const keptUv = uv ? [] : null;
    for (let i = 0; i < pos.count; i += 3) {
      const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
      const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
      const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      if (Math.hypot(nx, ny, nz) < 1e-8) continue;
      keptPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      if (keptUv) {
        keptUv.push(
          uv.getX(i), uv.getY(i),
          uv.getX(i + 1), uv.getY(i + 1),
          uv.getX(i + 2), uv.getY(i + 2)
        );
      }
    }
    if (keptPos.length !== pos.count * 3 && keptPos.length > 0) {
      const clean = new THREE.BufferGeometry();
      clean.setAttribute('position', new THREE.Float32BufferAttribute(keptPos, 3));
      if (keptUv) clean.setAttribute('uv', new THREE.Float32BufferAttribute(keptUv, 2));
      src.dispose();
      src = clean;
    }
  }
  if (src.attributes.normal) src.deleteAttribute('normal');
  if (stripUV && src.attributes.uv) src.deleteAttribute('uv');
  const welded = mergeVertices(src, 1e-4);
  if (welded !== src) src.dispose();
  welded.computeVertexNormals();
  return creaseAngle != null ? toCreasedNormals(welded, creaseAngle) : welded;
}

/**
 * 无裂缝对称长边细分（在施加非线性宽体收腰弯曲前细分侧面大跨度封盖三角面，
 * 彻底消除跨车门对角折痕与轮眉肩部高光锯齿，且因仅依赖端点距离保证相邻三角 0 T-junction）
 */
function tessellateLongEdges(geometry, maxEdgeLen = 0.16, passes = 4) {
  let src = geometry.index ? geometry.toNonIndexed() : geometry;

  for (let pass = 0; pass < passes; pass++) {
    const pos = src.attributes.position;
    const triCount = pos.count / 3;
    const nextPos = [];
    let anySplit = false;

    const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
      nextPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    };

    for (let t = 0; t < triCount; t++) {
      const i0 = t * 3;
      const i1 = i0 + 1;
      const i2 = i0 + 2;

      const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
      const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
      const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);

      const s01 = Math.hypot(bx - ax, by - ay, bz - az) > maxEdgeLen;
      const s12 = Math.hypot(cx - bx, cy - by, cz - bz) > maxEdgeLen;
      const s20 = Math.hypot(ax - cx, ay - cy, az - cz) > maxEdgeLen;
      const count = (s01 ? 1 : 0) + (s12 ? 1 : 0) + (s20 ? 1 : 0);

      if (count === 0) {
        pushTri(ax, ay, az, bx, by, bz, cx, cy, cz);
        continue;
      }
      anySplit = true;

      const m01x = (ax + bx) * 0.5, m01y = (ay + by) * 0.5, m01z = (az + bz) * 0.5;
      const m12x = (bx + cx) * 0.5, m12y = (by + cy) * 0.5, m12z = (bz + cz) * 0.5;
      const m20x = (cx + ax) * 0.5, m20y = (cy + ay) * 0.5, m20z = (cz + az) * 0.5;

      if (count === 3) {
        pushTri(ax, ay, az, m01x, m01y, m01z, m20x, m20y, m20z);
        pushTri(m01x, m01y, m01z, bx, by, bz, m12x, m12y, m12z);
        pushTri(m20x, m20y, m20z, m12x, m12y, m12z, cx, cy, cz);
        pushTri(m01x, m01y, m01z, m12x, m12y, m12z, m20x, m20y, m20z);
      } else if (count === 1) {
        if (s01) {
          pushTri(ax, ay, az, m01x, m01y, m01z, cx, cy, cz);
          pushTri(m01x, m01y, m01z, bx, by, bz, cx, cy, cz);
        } else if (s12) {
          pushTri(ax, ay, az, bx, by, bz, m12x, m12y, m12z);
          pushTri(ax, ay, az, m12x, m12y, m12z, cx, cy, cz);
        } else {
          pushTri(ax, ay, az, bx, by, bz, m20x, m20y, m20z);
          pushTri(m20x, m20y, m20z, bx, by, bz, cx, cy, cz);
        }
      } else {
        // count === 2
        if (!s20) {
          // s01 & s12
          pushTri(ax, ay, az, m01x, m01y, m01z, cx, cy, cz);
          pushTri(m01x, m01y, m01z, m12x, m12y, m12z, cx, cy, cz);
          pushTri(m01x, m01y, m01z, bx, by, bz, m12x, m12y, m12z);
        } else if (!s01) {
          // s12 & s20
          pushTri(bx, by, bz, m12x, m12y, m12z, ax, ay, az);
          pushTri(m12x, m12y, m12z, m20x, m20y, m20z, ax, ay, az);
          pushTri(m12x, m12y, m12z, cx, cy, cz, m20x, m20y, m20z);
        } else {
          // s20 & s01
          pushTri(cx, cy, cz, m20x, m20y, m20z, bx, by, bz);
          pushTri(m20x, m20y, m20z, m01x, m01y, m01z, bx, by, bz);
          pushTri(m20x, m20y, m20z, ax, ay, az, m01x, m01y, m01z);
        }
      }
    }

    const nextGeo = new THREE.BufferGeometry();
    nextGeo.setAttribute('position', new THREE.Float32BufferAttribute(nextPos, 3));
    if (src !== geometry) src.dispose();
    src = nextGeo;
    if (!anySplit) break;
  }

  return src;
}

function sculptBodyPlanform(geometry, fnZScale, fnYOffset = null) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nextZ = z * fnZScale(x, y);
    pos.setZ(i, nextZ);
    if (fnYOffset) {
      pos.setY(i, y + fnYOffset(x, y, nextZ));
    }
  }
  pos.needsUpdate = true;
  return geometry;
}

/* ------------------------------------------------------------------ */
/* 核心车身与高精结构件程序化构建                                      */
/* ------------------------------------------------------------------ */

const AXLE = {
  frontX: 1.35,
  frontY: 0.345,
  frontR: 0.345,
  frontZ: 0.850,
  rearX: -1.32,
  rearY: 0.365,
  rearR: 0.365,
  rearZ: 0.840,
};

function getBodyZScale(x) {
  const fBulge = Math.exp(-Math.pow((x - 1.35) / 0.62, 2)) * 0.095;
  const rBulge = Math.exp(-Math.pow((x + 1.32) / 0.68, 2)) * 0.118;
  const waistPinch = -Math.exp(-Math.pow((x - 0.06) / 0.66, 2)) * 0.052;
  const noseTaper = x > 1.52 ? -Math.pow((x - 1.52) / 0.88, 1.45) * 0.165 : 0;
  const tailTaper = x < -1.85 ? -Math.pow((-1.85 - x) / 0.60, 1.35) * 0.055 : 0;
  return 1.0 + fBulge + rBulge + waistPinch + noseTaper + tailTaper;
}

function buildHypercarModel(materials) {
  const carRoot = new THREE.Group();
  carRoot.name = 'GoldenRexHypercar';

  const chassisGroup = new THREE.Group();
  carRoot.add(chassisGroup);

  /* ================================================================
     1. 一体化流线型宽体主车身（单一封闭流形 ExtrudeGeometry，零分块重叠穿模）
     - 确保前后轮拱上方留有充足实体壁厚（前轮眉 7.7cm、后轮眉 10.9cm），彻底根除多边形自交与反转法线；
     - 两侧保留超跑隆起翼子板轮眉峰线，中央机盖平滑下沉导流谷，不触碰侧面封盖三角面；
     - 采用 45° 折角阈值 toCreasedNormals，兼顾曲面丝滑高光与轮拱底角清晰棱线。
     ================================================================ */
  const sillY = 0.160;   // bevelSize=0.026 外扩后底边离地 0.134m
  const fArchR = 0.394;  // bevelSize=0.026 内缩后净空半径 0.368 > 前胎 0.345 (2.3cm 均匀轮拱间隙)
  const rArchR = 0.414;  // bevelSize=0.026 内缩后净空半径 0.388 > 后胎 0.365 (2.3cm 均匀轮拱间隙)

  const fDy = sillY - AXLE.frontY;
  const fDx = Math.sqrt(fArchR * fArchR - fDy * fDy);
  const fAlpha = Math.asin((AXLE.frontY - sillY) / fArchR);

  const rDy = sillY - AXLE.rearY;
  const rDx = Math.sqrt(rArchR * rArchR - rDy * rDy);
  const rAlpha = Math.asin((AXLE.rearY - sillY) / rArchR);

  const mainBodyShape = new THREE.Shape();
  mainBodyShape.moveTo(AXLE.frontX + fDx, sillY);
  // 锐利车头前唇与低趴破风鼻锥
  mainBodyShape.bezierCurveTo(1.94, 0.158, 2.16, 0.165, 2.27, 0.205);
  mainBodyShape.bezierCurveTo(2.31, 0.238, 2.27, 0.305, 2.14, 0.405);
  // 低趴流线前轮眉拱峰（峰值 y=0.784 > 轮拱切口顶 y=0.739，保留 4.5cm 充足壁厚且姿态犀利低趴）
  mainBodyShape.bezierCurveTo(1.94, 0.545, 1.65, 0.784, 1.35, 0.784);
  // 轮眉后方平滑过渡至车门腰线，让出通透深色侧窗视野
  mainBodyShape.bezierCurveTo(1.08, 0.784, 0.92, 0.740, 0.72, 0.728);
  mainBodyShape.bezierCurveTo(0.26, 0.708, -0.22, 0.735, -0.64, 0.820);
  // 后轮宽体肌肉肩线（峰值 y=0.886 > 后轮拱切口顶 y=0.779）与上翘鸭尾
  mainBodyShape.bezierCurveTo(-0.96, 0.884, -1.28, 0.888, -1.64, 0.858);
  mainBodyShape.bezierCurveTo(-1.88, 0.850, -2.08, 0.882, -2.21, 0.906);
  // 车尾内凹贯穿尾灯槽
  mainBodyShape.lineTo(-2.20, 0.832);
  mainBodyShape.bezierCurveTo(-2.09, 0.80, -2.08, 0.68, -2.15, 0.58);
  // 后保险杠下切衔接后轮拱后端
  mainBodyShape.bezierCurveTo(-2.15, 0.40, -1.96, 0.22, AXLE.rearX - rDx, sillY);
  // 圆弧后轮拱切口
  mainBodyShape.absarc(AXLE.rearX, AXLE.rearY, rArchR, Math.PI + rAlpha, -rAlpha, true);
  // 侧裙底沿
  mainBodyShape.lineTo(AXLE.frontX - fDx, sillY);
  // 圆弧前轮拱切口
  mainBodyShape.absarc(AXLE.frontX, AXLE.frontY, fArchR, Math.PI + fAlpha, -fAlpha, true);

  const mainDepth = 1.66;
  const mainBevelThick = 0.085;
  const bodyBaseHalfZ = mainDepth * 0.5 + mainBevelThick; // 0.915m

  let mainBodyGeo = new THREE.ExtrudeGeometry(mainBodyShape, {
    depth: mainDepth,
    steps: 26,
    curveSegments: 64,
    bevelEnabled: true,
    bevelThickness: mainBevelThick,
    bevelSize: 0.026,
    bevelSegments: 6,
  });
  centerExtrudeZ(mainBodyGeo, mainDepth);
  // 先将侧面封盖大跨度三角网细分至 <=0.16m，再施加立体收腰与前机盖导流谷
  mainBodyGeo = tessellateLongEdges(mainBodyGeo, 0.16, 4);

  sculptBodyPlanform(
    mainBodyGeo,
    (x) => getBodyZScale(x),
    (x, y, z) => {
      const absZ = Math.abs(z);
      if (absZ >= 0.66 || y < 0.42 || x < 0.55) return 0;
      const latBell = Math.pow(0.5 * (1 + Math.cos((Math.PI * absZ) / 0.66)), 1.25);
      const longBell = Math.sin(THREE.MathUtils.clamp((x - 0.55) / 1.72, 0, 1) * Math.PI);
      const topMask = THREE.MathUtils.clamp((y - 0.45) / 0.22, 0, 1);
      return -0.052 * latBell * longBell * topMask;
    }
  );
  mainBodyGeo = smoothAutomotiveGeometry(mainBodyGeo, Math.PI * 0.25);

  const mainBodyMesh = new THREE.Mesh(mainBodyGeo, materials.bodyPaint);
  mainBodyMesh.castShadow = true;
  mainBodyMesh.receiveShadow = true;
  mainBodyMesh.updateMatrixWorld(true);
  chassisGroup.add(mainBodyMesh);

  // 射线采样器：用于前大灯带与尾翼法兰在三维曲面上实现 0.0mm 级法向贴合
  const surfaceRaycaster = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const rayOrigin = new THREE.Vector3();
  const sampleBodyTopY = (x, z, fallbackY = 0.55) => {
    rayOrigin.set(x, 2.2, z);
    surfaceRaycaster.set(rayOrigin, downDir);
    const hits = surfaceRaycaster.intersectObject(mainBodyMesh, false);
    return hits.length > 0 ? hits[0].point.y : fallbackY;
  };

  /* ================================================================
     1B. 贴合曲面收腰的侧门碳纤进气风道与 24K 鎏金导流侧刃（保持正手绕序，左右对称浮出）
     ================================================================ */
  const conformSideAccessoryZ = (geo, side, baseOffset, halfThick) => {
    const subGeo = tessellateLongEdges(geo, 0.12, 3);
    const pos = subGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const localZ = pos.getZ(i); // -halfThick .. +halfThick
      const bodyOuterZ = bodyBaseHalfZ * getBodyZScale(x);
      const normT = (localZ + halfThick) / (2 * halfThick); // 0..1 (始终保持 dZ/d(localZ) > 0 防止法线镜像翻转)
      if (side > 0) {
        const zIn = bodyOuterZ - 0.022;
        const zOut = bodyOuterZ + baseOffset;
        pos.setZ(i, zIn + normT * (zOut - zIn));
      } else {
        const zOut = -(bodyOuterZ + baseOffset);
        const zIn = -(bodyOuterZ - 0.022);
        pos.setZ(i, zOut + normT * (zIn - zOut));
      }
    }
    pos.needsUpdate = true;
    return smoothAutomotiveGeometry(subGeo, Math.PI * 0.26);
  };

  for (const side of [-1, 1]) {
    // 侧门碳纤进气风道（严格避开前后轮拱倒角区 x ∈ [-0.54, +0.60]）
    const scoopShape = new THREE.Shape();
    scoopShape.moveTo(0.58, 0.24);
    scoopShape.bezierCurveTo(0.38, 0.45, 0.06, 0.57, -0.46, 0.64);
    scoopShape.lineTo(-0.54, 0.30);
    scoopShape.closePath();

    let scoopGeo = new THREE.ExtrudeGeometry(scoopShape, {
      depth: 0.04,
      steps: 1,
      curveSegments: 28,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    centerExtrudeZ(scoopGeo, 0.04);
    scoopGeo = conformSideAccessoryZ(scoopGeo, side, 0.014, 0.03);
    const scoopMesh = new THREE.Mesh(scoopGeo, materials.carbon);
    chassisGroup.add(scoopMesh);

    // 黄金暴龙侧翼鎏金导流刀锋
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.64, 0.22);
    bladeShape.bezierCurveTo(0.24, 0.35, -0.10, 0.47, -0.48, 0.65);
    bladeShape.lineTo(-0.54, 0.60);
    bladeShape.bezierCurveTo(-0.16, 0.41, 0.18, 0.30, 0.56, 0.19);
    bladeShape.closePath();

    let bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.03,
      steps: 1,
      curveSegments: 28,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 3,
    });
    centerExtrudeZ(bladeGeo, 0.03);
    bladeGeo = conformSideAccessoryZ(bladeGeo, side, 0.026, 0.023);
    const bladeMesh = new THREE.Mesh(bladeGeo, materials.accentMetal);
    bladeMesh.castShadow = true;
    chassisGroup.add(bladeMesh);
  }

  // 四轮轮拱内部深黑防穿帮内衬（严格收于内侧轮腔 z=±0.56..±0.89，绝不触碰外侧轮眉倒角与顶盖）
  const buildArchLiner = (cx, cy, radius) => {
    for (const side of [-1, 1]) {
      const linerGeo = new THREE.CylinderGeometry(radius, radius, 0.33, 36, 1, false, -0.25, Math.PI + 0.5);
      linerGeo.rotateX(Math.PI * 0.5);
      const liner = new THREE.Mesh(linerGeo, materials.matteUnderbody);
      liner.position.set(cx, cy - 0.006, side * 0.725);
      chassisGroup.add(liner);
    }
  };
  buildArchLiner(AXLE.frontX, AXLE.frontY, 0.362);
  buildArchLiner(AXLE.rearX, AXLE.rearY, 0.382);

  /* ================================================================
     2. 独立全包覆战斗机水滴座舱玻璃（前挡风 + 两侧深色高反侧窗 + 溜背车顶盖）
     ================================================================ */
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(0.98, 0.69);
  canopyShape.bezierCurveTo(0.76, 0.85, 0.44, 1.02, 0.08, 1.085);
  canopyShape.bezierCurveTo(-0.28, 1.10, -0.72, 1.01, -1.16, 0.88);
  canopyShape.lineTo(-1.12, 0.76);
  canopyShape.bezierCurveTo(-0.58, 0.71, 0.16, 0.68, 0.98, 0.69);
  canopyShape.closePath();

  const canopyDepth = 1.24;
  let canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: canopyDepth,
    steps: 16,
    curveSegments: 44,
    bevelEnabled: true,
    bevelThickness: 0.095,
    bevelSize: 0.028,
    bevelSegments: 5,
  });
  centerExtrudeZ(canopyGeo, canopyDepth);

  sculptBodyPlanform(canopyGeo, (x, y) => {
    const roofT = THREE.MathUtils.clamp((y - 0.71) / 0.39, 0, 1);
    const tumblehome = 1.0 - roofT * roofT * 0.24;
    const rearTaper = x < -0.25 ? 1.0 - Math.pow((-0.25 - x) / 1.15, 1.35) * 0.26 : 1.0;
    const frontTaper = x > 0.45 ? 1.0 - Math.pow((x - 0.45) / 0.85, 1.25) * 0.14 : 1.0;
    return tumblehome * rearTaper * frontTaper;
  });
  canopyGeo = smoothAutomotiveGeometry(canopyGeo, Math.PI * 0.4);

  const canopyMesh = new THREE.Mesh(canopyGeo, materials.windshield);
  canopyMesh.castShadow = true;
  chassisGroup.add(canopyMesh);

  // 溜背车顶烤漆顶盖脊（贴合水滴座舱顶部与后部快背C柱，保留完整深色前风挡与左右侧窗）
  const roofCapShape = new THREE.Shape();
  roofCapShape.moveTo(0.18, 1.072);
  roofCapShape.bezierCurveTo(-0.22, 1.112, -0.74, 1.025, -1.32, 0.865);
  roofCapShape.lineTo(-1.26, 0.825);
  roofCapShape.bezierCurveTo(-0.72, 0.965, -0.22, 1.055, 0.16, 1.045);
  roofCapShape.closePath();

  let roofCapGeo = new THREE.ExtrudeGeometry(roofCapShape, {
    depth: 0.72,
    steps: 8,
    curveSegments: 32,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.016,
    bevelSegments: 4,
  });
  centerExtrudeZ(roofCapGeo, 0.72);
  sculptBodyPlanform(roofCapGeo, (x) => {
    return x < -0.3 ? 1.0 - Math.pow((-0.3 - x) / 1.25, 1.3) * 0.34 : 1.0;
  });
  roofCapGeo = smoothAutomotiveGeometry(roofCapGeo, Math.PI * 0.38);
  const roofCapMesh = new THREE.Mesh(roofCapGeo, materials.bodyPaint);
  roofCapMesh.castShadow = true;
  chassisGroup.add(roofCapMesh);

  // 座舱内部细节（运动桶椅头枕 + 赛博青发光仪表环，透过半透明高反挡风玻璃清晰可见）
  const interiorGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.28), materials.matteUnderbody);
    seatBack.position.set(-0.14, 0.84, side * 0.25);
    seatBack.rotation.z = 0.34;
    interiorGroup.add(seatBack);

    const headrestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.16), materials.accentMetal);
    headrestTrim.position.set(-0.19, 0.97, side * 0.25);
    headrestTrim.rotation.z = 0.34;
    interiorGroup.add(headrestTrim);
  }
  const dashArc = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.025, 0.64), materials.drlEmissive);
  dashArc.position.set(0.48, 0.80, 0);
  interiorGroup.add(dashArc);
  chassisGroup.add(interiorGroup);

  // 引擎舱百叶窗与中央鎏金龙脊鲨鱼鳍
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const lx = -0.82 - t * 0.68;
    const ly = 0.985 - t * 0.115;
    const lw = 0.54 - t * 0.14;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, lw), materials.carbon);
    louver.position.set(lx, ly, 0);
    louver.rotation.z = 0.17;
    chassisGroup.add(louver);
  }

  const spineShape = new THREE.Shape();
  spineShape.moveTo(-0.48, 1.055);
  spineShape.bezierCurveTo(-0.88, 1.06, -1.32, 0.98, -1.78, 0.86);
  spineShape.lineTo(-1.78, 0.82);
  spineShape.lineTo(-0.48, 0.98);
  spineShape.closePath();
  let spineGeo = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  centerExtrudeZ(spineGeo, 0.024);
  spineGeo = smoothAutomotiveGeometry(spineGeo);
  chassisGroup.add(new THREE.Mesh(spineGeo, materials.accentMetal));

  // 外后视镜
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.13), materials.carbon);
    stalk.position.set(0.56, 0.785, side * 0.69);
    stalk.rotation.x = side * -0.20;
    stalk.rotation.y = side * -0.25;
    chassisGroup.add(stalk);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.095), materials.bodyPaint);
    cap.position.set(0.53, 0.81, side * 0.77);
    cap.rotation.y = side * -0.18;
    cap.castShadow = true;
    chassisGroup.add(cap);
  }

  /* ================================================================
     3. 前碳纤风刀前唇、侧裙、五鳍文丘里后扩散器与双边四出钛合金尾管
     ================================================================ */
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(1.74, -0.84);
  splitterShape.lineTo(2.22, -0.78);
  splitterShape.bezierCurveTo(2.38, -0.45, 2.38, 0.45, 2.22, 0.78);
  splitterShape.lineTo(1.74, 0.84);
  splitterShape.closePath();

  let splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.026,
    curveSegments: 28,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 3,
  });
  splitterGeo.rotateX(Math.PI * 0.5);
  splitterGeo = smoothAutomotiveGeometry(splitterGeo);
  const splitterMesh = new THREE.Mesh(splitterGeo, materials.carbon);
  splitterMesh.position.y = 0.132;
  splitterMesh.castShadow = true;
  chassisGroup.add(splitterMesh);

  for (const side of [-1, 1]) {
    const canardShape = new THREE.Shape();
    canardShape.moveTo(2.04, 0.12);
    canardShape.lineTo(2.31, 0.12);
    canardShape.lineTo(2.23, 0.245);
    canardShape.lineTo(2.00, 0.195);
    canardShape.closePath();
    let canardGeo = new THREE.ExtrudeGeometry(canardShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    centerExtrudeZ(canardGeo, 0.016);
    canardGeo = smoothAutomotiveGeometry(canardGeo);
    const canard = new THREE.Mesh(canardGeo, materials.accentMetal);
    canard.position.z = side * 0.81;
    chassisGroup.add(canard);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.036, 0.14), materials.carbon);
    skirt.position.set(0.02, 0.132, side * 0.915);
    skirt.castShadow = true;
    chassisGroup.add(skirt);

    const skirtTrim = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.012, 0.02), materials.accentMetal);
    skirtTrim.position.set(0.02, 0.151, side * 0.98);
    chassisGroup.add(skirtTrim);
  }

  const undertray = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.05, 1.56), materials.matteUnderbody);
  undertray.position.set(0.04, 0.155, 0);
  chassisGroup.add(undertray);

  // 后部五鳍文丘里扩散器
  const diffuserGroup = new THREE.Group();
  const diffShellShape = new THREE.Shape();
  diffShellShape.moveTo(-1.72, 0.14);
  diffShellShape.lineTo(-2.22, 0.25);
  diffShellShape.lineTo(-2.25, 0.46);
  diffShellShape.lineTo(-1.76, 0.42);
  diffShellShape.closePath();

  let diffShellGeo = new THREE.ExtrudeGeometry(diffShellShape, {
    depth: 1.58,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  centerExtrudeZ(diffShellGeo, 1.58);
  diffShellGeo = smoothAutomotiveGeometry(diffShellGeo);
  const diffShell = new THREE.Mesh(diffShellGeo, materials.carbon);
  diffShell.castShadow = true;
  diffuserGroup.add(diffShell);

  for (const sz of [-0.66, -0.30, 0.0, 0.30, 0.66]) {
    const finShape = new THREE.Shape();
    finShape.moveTo(-1.76, 0.125);
    finShape.lineTo(-2.25, 0.185);
    finShape.lineTo(-2.29, 0.38);
    finShape.lineTo(-1.84, 0.32);
    finShape.closePath();
    let finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    centerExtrudeZ(finGeo, 0.018);
    finGeo = smoothAutomotiveGeometry(finGeo);
    const fin = new THREE.Mesh(finGeo, sz === 0 ? materials.accentMetal : materials.carbon);
    fin.position.z = sz;
    diffuserGroup.add(fin);
  }

  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.078, 0.05), materials.tailLightEmissive);
  rainLight.position.set(-2.265, 0.28, 0);
  diffuserGroup.add(rainLight);
  chassisGroup.add(diffuserGroup);

  // 双边双出钛合金排气尾管
  const exhaustNozzles = [];
  const exhaustZOffsets = [-0.55, -0.41, 0.41, 0.55];
  const pipeLathePts = [
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.058, 0.15),
    new THREE.Vector2(0.052, 0.175),
    new THREE.Vector2(0.043, 0.175),
    new THREE.Vector2(0.043, 0.02),
  ];
  const pipeGeo = new THREE.LatheGeometry(pipeLathePts, 32);
  pipeGeo.rotateZ(Math.PI * 0.5);

  const innerBoreGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.14, 24);
  innerBoreGeo.rotateZ(Math.PI * 0.5);

  for (const ez of exhaustZOffsets) {
    const pipeGroup = new THREE.Group();
    pipeGroup.position.set(-2.14, 0.385, ez);

    const outerSleeve = new THREE.Mesh(pipeGeo, materials.exhaustTitanium);
    outerSleeve.castShadow = true;
    pipeGroup.add(outerSleeve);

    const innerBore = new THREE.Mesh(innerBoreGeo, materials.matteUnderbody);
    innerBore.position.x = -0.07;
    pipeGroup.add(innerBore);

    const hotRingGeo = new THREE.TorusGeometry(0.039, 0.0045, 10, 24);
    hotRingGeo.rotateY(Math.PI * 0.5);
    const hotRing = new THREE.Mesh(hotRingGeo, materials.exhaustGlow);
    hotRing.position.x = -0.155;
    pipeGroup.add(hotRing);

    chassisGroup.add(pipeGroup);
    exhaustNozzles.push(new THREE.Vector3(-2.315, 0.385, ez));
  }

  /* ================================================================
     4. 车头两侧纤细回旋镖激光 LED 大灯 & 车尾内凹贯穿式深红尾灯带
     ================================================================ */
  // 4A. 曲面自适应贴合 Y 型刀锋激光大灯（逐顶点射线投影贴合机盖三维曲率，0.0mm 悬浮或穿模）
  const createConformingRibbonGeo = (xzPoints, halfWidth, yBottomOffset, yTopOffset, taperEnds = true) => {
    const curvePts = xzPoints.map(([px, pz]) => new THREE.Vector3(px, 0, pz));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const segs = 22;
    const positions = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const nx = -tan.z;
      const nz = tan.x;
      const nLen = Math.hypot(nx, nz) || 1;
      const ux = nx / nLen;
      const uz = nz / nLen;

      const taper = taperEnds
        ? Math.max(0.16, Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.12))
        : 1.0;
      const w = halfWidth * taper;

      const xl = pt.x - ux * w;
      const zl = pt.z - uz * w;
      const xr = pt.x + ux * w;
      const zr = pt.z + uz * w;

      const yl = sampleBodyTopY(xl, zl);
      const yr = sampleBodyTopY(xr, zr);

      // 0: TL, 1: TR, 2: BL, 3: BR
      positions.push(
        xl, yl + yTopOffset, zl,
        xr, yr + yTopOffset, zr,
        xl, yl + yBottomOffset, zl,
        xr, yr + yBottomOffset, zr
      );
    }

    const pushQuad = (a, b, c, d) => {
      indices.push(a, b, c, a, c, d);
    };

    for (let i = 0; i < segs; i++) {
      const b0 = i * 4;
      const b1 = (i + 1) * 4;
      // 顶面 (TL0, BL? 注意逆时针法线朝 +Y: TL0 -> TL1 -> TR1 -> TR0 或检测法线)
      // 在 XZ 平面中：tan 沿前进方向，N = (-tan.z, tan.x)
      // (TL1 - TL0) x (TR0 - TL0): T x (2w * N) => (tx,0,tz) x (-tz,0,tx) = (0, -(tx^2 + tz^2), 0) = -Y！
      // 因此顶面法线朝 +Y 的顺序为：TL0 -> TR0 -> TR1 -> TL1
      pushQuad(b0 + 0, b0 + 1, b1 + 1, b1 + 0);
      // 左侧壁法线朝 -N：BL0 -> TL0 -> TL1 -> BL1
      pushQuad(b0 + 2, b0 + 0, b1 + 0, b1 + 2);
      // 右侧壁法线朝 +N：TR0 -> BR0 -> BR1 -> TR1
      pushQuad(b0 + 1, b0 + 3, b1 + 3, b1 + 1);
    }
    // 首尾端面封口
    pushQuad(2, 3, 1, 0);
    const last = segs * 4;
    pushQuad(last + 0, last + 1, last + 3, last + 2);

    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ribbonGeo.setIndex(indices);
    ribbonGeo.computeVertexNormals();
    return ribbonGeo;
  };

  for (const side of [-1, 1]) {
    // 主远近光斜切激光长刃路径（顺应车鼻与前翼子板内沿流线）
    const mainPath = [
      [2.16, side * 0.44],
      [2.01, side * 0.54],
      [1.83, side * 0.65],
    ];
    // Y 型外侧分叉暴龙獠牙日行灯路径
    const fangPath = [
      [2.05, side * 0.52],
      [1.98, side * 0.63],
      [1.88, side * 0.72],
    ];

    // 熏黑底座衬框（下端嵌入车漆 -6mm 消除一切底部悬空缝，上端仅浮出 +3.5mm）
    const mainBezel = new THREE.Mesh(
      createConformingRibbonGeo(mainPath, 0.036, -0.006, 0.0035, true),
      materials.matteUnderbody
    );
    const fangBezel = new THREE.Mesh(
      createConformingRibbonGeo(fangPath, 0.028, -0.006, 0.0035, true),
      materials.matteUnderbody
    );
    // 高亮白钻主激光灯芯与赛博青/金分叉日行灯芯（浮出 +7mm）
    const mainCrystal = new THREE.Mesh(
      createConformingRibbonGeo(mainPath, 0.021, 0.001, 0.0075, true),
      materials.headlightEmissive
    );
    const fangCrystal = new THREE.Mesh(
      createConformingRibbonGeo(fangPath, 0.015, 0.001, 0.0072, true),
      materials.drlEmissive
    );

    chassisGroup.add(mainBezel, fangBezel, mainCrystal, fangCrystal);
  }

  // 4B. 车尾贯穿式深红激光尾灯带（嵌于内凹尾槽内，饱满深红不泛白，两端干净收边）
  const tailBarGroup = new THREE.Group();
  const tailBacking = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.092, 1.72), materials.matteUnderbody);
  tailBacking.position.set(-2.14, 0.725, 0);
  tailBarGroup.add(tailBacking);

  const tailSegCount = 22;
  const tailSpan = 1.72;
  const segW = tailSpan / tailSegCount;
  for (let i = 0; i < tailSegCount; i++) {
    const zc = -tailSpan * 0.5 + (i + 0.5) * segW;
    const nz = Math.abs(zc) / (tailSpan * 0.5);
    const xc = -2.185 + nz * nz * 0.048;
    const segMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.026, segW + 0.004),
      materials.tailLightEmissive
    );
    segMesh.position.set(xc, 0.732, zc);
    tailBarGroup.add(segMesh);

    if (nz > 0.24) {
      const subSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.034, 0.013, segW + 0.003),
        materials.tailLightEmissive
      );
      subSeg.position.set(xc + 0.005, 0.695, zc);
      tailBarGroup.add(subSeg);
    }
  }

  // 尾槽两端竖向折角收尾灯刃（严格收纳于尾槽内沿 z=±0.855，不刺破翼子板外侧）
  for (const side of [-1, 1]) {
    const outerClaw = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.078, 0.026), materials.tailLightEmissive);
    outerClaw.position.set(-2.145, 0.712, side * 0.855);
    outerClaw.rotation.z = 0.24;
    tailBarGroup.add(outerClaw);
  }
  chassisGroup.add(tailBarGroup);

  /* ================================================================
     5. 双层碳纤维 GT 鹅颈式大尾翼（支架锚固后机盖 + 双层弧形翼片 + 侧端板）
     ================================================================ */
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'GooseneckGTWing';

  const pylonShape = new THREE.Shape();
  pylonShape.moveTo(-1.56, 0.78);
  pylonShape.bezierCurveTo(-1.67, 0.96, -1.82, 1.18, -1.96, 1.29);
  pylonShape.bezierCurveTo(-2.05, 1.34, -2.14, 1.33, -2.16, 1.25);
  pylonShape.lineTo(-2.12, 1.19);
  pylonShape.lineTo(-2.02, 1.20);
  pylonShape.bezierCurveTo(-2.03, 1.26, -1.96, 1.25, -1.88, 1.15);
  pylonShape.bezierCurveTo(-1.76, 1.01, -1.67, 0.88, -1.65, 0.78);
  pylonShape.closePath();

  let pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
    depth: 0.024,
    curveSegments: 28,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  centerExtrudeZ(pylonGeo, 0.024);
  pylonGeo = smoothAutomotiveGeometry(pylonGeo);

  for (const side of [-1, 1]) {
    const pz = side * 0.34;
    const pylon = new THREE.Mesh(pylonGeo, materials.carbon);
    pylon.position.z = pz;
    pylon.castShadow = true;
    spoilerGroup.add(pylon);

    // CNC 底座锚固法兰（射线精确采样后舱盖曲面高度，严丝合缝贴合）
    const deckY = sampleBodyTopY(-1.61, pz, 0.875);
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.064), materials.accentMetal);
    flange.position.set(-1.61, deckY + 0.002, pz);
    flange.rotation.z = 0.04;
    spoilerGroup.add(flange);
  }

  const wingSpan = 1.88;
  const buildAirfoilGeo = (chord, thickness, camberAngle) => {
    const foil = new THREE.Shape();
    foil.moveTo(chord * 0.5, 0);
    foil.bezierCurveTo(chord * 0.25, -thickness * 0.85, -chord * 0.2, -thickness * 0.55, -chord * 0.5, 0.006);
    foil.bezierCurveTo(-chord * 0.2, thickness * 0.35, chord * 0.22, thickness * 0.42, chord * 0.5, 0);

    let geo = new THREE.ExtrudeGeometry(foil, {
      depth: wingSpan,
      steps: 24,
      curveSegments: 24,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    centerExtrudeZ(geo, wingSpan);
    geo.rotateZ(-camberAngle);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const nz = Math.abs(z) / (wingSpan * 0.5);
      const gullY = Math.sin(nz * Math.PI) * 0.026 - nz * nz * 0.012;
      const sweepX = -nz * nz * 0.065;
      pos.setX(i, x + sweepX);
      pos.setY(i, y + gullY);
    }
    pos.needsUpdate = true;
    return smoothAutomotiveGeometry(geo, Math.PI * 0.35);
  };

  const mainWingMesh = new THREE.Mesh(buildAirfoilGeo(0.27, 0.036, 0.14), materials.carbon);
  mainWingMesh.position.set(-2.07, 1.205, 0);
  mainWingMesh.castShadow = true;
  spoilerGroup.add(mainWingMesh);

  const upperFlapMesh = new THREE.Mesh(buildAirfoilGeo(0.145, 0.024, 0.34), materials.carbon);
  upperFlapMesh.position.set(-2.225, 1.265, 0);
  upperFlapMesh.castShadow = true;
  spoilerGroup.add(upperFlapMesh);

  for (const rz of [-0.52, 0.0, 0.52]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.012), materials.accentMetal);
    rib.position.set(-2.16, 1.235, rz);
    rib.rotation.z = -0.35;
    spoilerGroup.add(rib);
  }

  const endplateShape = new THREE.Shape();
  endplateShape.moveTo(-1.89, 1.13);
  endplateShape.lineTo(-1.94, 1.28);
  endplateShape.lineTo(-2.36, 1.35);
  endplateShape.lineTo(-2.39, 1.15);
  endplateShape.lineTo(-2.18, 1.07);
  endplateShape.closePath();

  let endplateGeo = new THREE.ExtrudeGeometry(endplateShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  centerExtrudeZ(endplateGeo, 0.016);
  endplateGeo = smoothAutomotiveGeometry(endplateGeo);

  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(endplateGeo, materials.carbon);
    plate.position.z = side * (wingSpan * 0.5 + 0.008);
    plate.castShadow = true;
    spoilerGroup.add(plate);

    const plateTrim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.008), materials.accentMetal);
    plateTrim.position.set(-2.15, 1.31, side * (wingSpan * 0.5 + 0.02));
    plateTrim.rotation.z = -0.16;
    spoilerGroup.add(plateTrim);
  }

  chassisGroup.add(spoilerGroup);

  /* ================================================================
     6. 精细四轮总成（旋转轮组 spinGroup vs 固定制动层 fixedBrakeGroup）
     ================================================================ */
  const wheelSpinGroups = [];

  const createWheelAssembly = ({ x, y, z, radius, width, isRear }) => {
    const side = Math.sign(z);
    const wheelRoot = new THREE.Group();
    wheelRoot.position.set(x, y, z);

    // -------- A. 旋转层（深灰哑光宽胎 + 5组双辐条合金轮毂 + 中心锁孔） --------
    const spinGroup = new THREE.Group();
    wheelRoot.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const rimRadius = radius * 0.68;
    const halfW = width * 0.5;
    const sh = 0.026;

    const tireProfile = [
      new THREE.Vector2(rimRadius - 0.006, -halfW + 0.018),
      new THREE.Vector2(rimRadius + 0.032, -halfW),
      new THREE.Vector2(radius - sh, -halfW + 0.006),
      new THREE.Vector2(radius, -halfW + sh + 0.008),
      new THREE.Vector2(radius, halfW - sh - 0.008),
      new THREE.Vector2(radius - sh, halfW - 0.006),
      new THREE.Vector2(rimRadius + 0.032, halfW),
      new THREE.Vector2(rimRadius - 0.006, halfW - 0.018),
    ];
    const tireGeo = new THREE.LatheGeometry(tireProfile, 60);
    tireGeo.rotateX(Math.PI * 0.5);
    const tireMesh = new THREE.Mesh(tireGeo, materials.rubberTire);
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    spinGroup.add(tireMesh);

    const sidewallRingGeo = new THREE.RingGeometry(rimRadius + 0.026, rimRadius + 0.033, 52);
    const sidewallRing = new THREE.Mesh(sidewallRingGeo, materials.accentMetal);
    sidewallRing.position.z = side * (halfW + 0.001);
    if (side < 0) sidewallRing.rotation.y = Math.PI;
    spinGroup.add(sidewallRing);

    const barrelPts = [
      new THREE.Vector2(rimRadius - 0.016, -halfW + 0.022),
      new THREE.Vector2(rimRadius + 0.005, -halfW + 0.014),
      new THREE.Vector2(rimRadius + 0.005, halfW - 0.014),
      new THREE.Vector2(rimRadius - 0.012, halfW - 0.014),
      new THREE.Vector2(rimRadius - 0.024, halfW - 0.045),
      new THREE.Vector2(rimRadius - 0.024, -halfW + 0.045),
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 52);
    barrelGeo.rotateX(Math.PI * 0.5);
    const barrelMesh = new THREE.Mesh(barrelGeo, materials.alloyRim);
    barrelMesh.castShadow = true;
    spinGroup.add(barrelMesh);

    const dishZ = side * (halfW - 0.038);
    const hubZ = side * (halfW - 0.062);
    const hubRadius = rimRadius * 0.29;
    const spokeLen = rimRadius - 0.014 - hubRadius * 0.72;

    const centerHubGeo = new THREE.CylinderGeometry(hubRadius, hubRadius * 1.08, 0.052, 32);
    centerHubGeo.rotateX(Math.PI * 0.5);
    const centerHub = new THREE.Mesh(centerHubGeo, materials.alloyRim);
    centerHub.position.z = hubZ;
    spinGroup.add(centerHub);

    for (let g = 0; g < 5; g++) {
      const groupAngle = (g / 5) * Math.PI * 2;
      for (const pairSign of [-1, 1]) {
        const spokeAngle = groupAngle + pairSign * 0.165;
        const midR = hubRadius * 0.75 + spokeLen * 0.5;
        const spokeGeo = new THREE.BoxGeometry(0.021, spokeLen, 0.023);
        const spoke = new THREE.Mesh(spokeGeo, materials.alloyRim);

        const sx = Math.cos(spokeAngle) * midR;
        const sy = Math.sin(spokeAngle) * midR;
        spoke.position.set(
          sx + Math.cos(groupAngle + Math.PI * 0.5) * pairSign * -0.012,
          sy + Math.sin(groupAngle + Math.PI * 0.5) * pairSign * -0.012,
          (hubZ + dishZ) * 0.5
        );
        spoke.rotation.z = spokeAngle - Math.PI * 0.5 + pairSign * -0.07;
        spoke.rotation.x = Math.sin(spokeAngle) * side * -0.14;
        spoke.rotation.y = Math.cos(spokeAngle) * side * 0.14;
        spoke.castShadow = true;
        spinGroup.add(spoke);
      }
    }

    const lockHexGeo = new THREE.CylinderGeometry(hubRadius * 0.56, hubRadius * 0.64, 0.026, 6);
    lockHexGeo.rotateX(Math.PI * 0.5);
    const lockNut = new THREE.Mesh(lockHexGeo, materials.caliperPaint);
    lockNut.position.z = hubZ + side * 0.024;
    spinGroup.add(lockNut);

    const lockBoreGeo = new THREE.CylinderGeometry(hubRadius * 0.30, hubRadius * 0.24, 0.032, 20);
    lockBoreGeo.rotateX(Math.PI * 0.5);
    const lockBore = new THREE.Mesh(lockBoreGeo, materials.matteUnderbody);
    lockBore.position.z = hubZ + side * 0.026;
    spinGroup.add(lockBore);

    // -------- B. 静止制动层（钻孔通风金属刹车盘 + 亮色卡钳，固定不随轮毂旋转） --------
    const fixedBrakeGroup = new THREE.Group();
    wheelRoot.add(fixedBrakeGroup);

    const brakeZ = side * (halfW - 0.095);
    const discRadius = rimRadius * 0.80;

    const discGeo = new THREE.CylinderGeometry(discRadius, discRadius, 0.022, 48);
    discGeo.rotateX(Math.PI * 0.5);
    const discMesh = new THREE.Mesh(discGeo, materials.brakeDisc);
    discMesh.position.z = brakeZ;
    fixedBrakeGroup.add(discMesh);

    const bellGeo = new THREE.CylinderGeometry(discRadius * 0.44, discRadius * 0.44, 0.028, 28);
    bellGeo.rotateX(Math.PI * 0.5);
    const bellMesh = new THREE.Mesh(bellGeo, materials.carbon);
    bellMesh.position.z = brakeZ;
    fixedBrakeGroup.add(bellMesh);

    const calInner = discRadius * 0.58;
    const calOuter = discRadius * 1.07;
    const calSpan = 0.92;
    const calCenterAng = isRear ? 0.35 : Math.PI - 0.35;

    const calShape = new THREE.Shape();
    calShape.absarc(0, 0, calOuter, calCenterAng - calSpan * 0.5, calCenterAng + calSpan * 0.5, false);
    calShape.absarc(0, 0, calInner, calCenterAng + calSpan * 0.5, calCenterAng - calSpan * 0.5, true);
    calShape.closePath();

    let calGeo = new THREE.ExtrudeGeometry(calShape, {
      depth: 0.056,
      curveSegments: 24,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
    });
    centerExtrudeZ(calGeo, 0.056);
    calGeo = smoothAutomotiveGeometry(calGeo);
    const caliperMesh = new THREE.Mesh(calGeo, materials.caliperPaint);
    caliperMesh.position.z = brakeZ + side * 0.006;
    fixedBrakeGroup.add(caliperMesh);

    carRoot.add(wheelRoot);
  };

  createWheelAssembly({ x: AXLE.frontX, y: AXLE.frontY, z: AXLE.frontZ, radius: AXLE.frontR, width: 0.275, isRear: false });
  createWheelAssembly({ x: AXLE.frontX, y: AXLE.frontY, z: -AXLE.frontZ, radius: AXLE.frontR, width: 0.275, isRear: false });
  createWheelAssembly({ x: AXLE.rearX, y: AXLE.rearY, z: AXLE.rearZ, radius: AXLE.rearR, width: 0.335, isRear: true });
  createWheelAssembly({ x: AXLE.rearX, y: AXLE.rearY, z: -AXLE.rearZ, radius: AXLE.rearR, width: 0.335, isRear: true });

  /* ================================================================
     7. 动态双层半透明等离子尾焰特效（内窄外宽层次分明，软羽化无边界裁剪）
     ================================================================ */
  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'PlasmaExhaustFlames';
  const flamePlumes = [];

  const createPlumeGeometry = (baseR, length) => {
    const segsX = 28;
    const segsR = 24;
    const geo = new THREE.CylinderGeometry(baseR * 0.08, baseR, length, segsR, segsX, true);
    geo.translate(0, length * 0.5, 0);
    geo.rotateZ(Math.PI * 0.5);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const t = THREE.MathUtils.clamp(-px / length, 0, 1);
      // 柔和流线水滴轮廓（根部收敛贴合管口内径，中前段微膨胀，尾端纤细消散）
      const envelope = Math.sin(Math.pow(t, 0.58) * Math.PI) * 1.15 + (1 - t) * 0.62;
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

  // 外层半透明宽幅等离子鞘 + 内层纤细高温聚变芯（避免双层叠加过曝成纯白块）
  const outerPlumeGeo = createPlumeGeometry(0.038, 0.70);
  const innerPlumeGeo = createPlumeGeometry(0.017, 0.44);
  const shockRingGeo = new THREE.RingGeometry(0.006, 0.021, 24);
  shockRingGeo.rotateY(-Math.PI * 0.5);

  exhaustNozzles.forEach((nozzlePos, idx) => {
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
    shock1.position.x = -0.10;
    shock1.renderOrder = 12;
    unit.add(shock1);

    const shock2 = new THREE.Mesh(shockRingGeo, materials.flameShock);
    shock2.position.x = -0.22;
    shock2.scale.setScalar(0.68);
    shock2.renderOrder = 12;
    unit.add(shock2);

    flamesGroup.add(unit);
    flamePlumes.push({
      unit,
      outerMesh,
      innerMesh,
      shock1,
      shock2,
      phase: idx * 1.41,
    });
  });

  const flameLight = new THREE.PointLight(0xa855f7, 1.35, 2.4, 2.0);
  flameLight.position.set(-2.55, 0.40, 0);

  chassisGroup.add(flamesGroup);
  chassisGroup.add(flameLight);

  return {
    carRoot,
    chassisGroup,
    spoilerGroup,
    flamesGroup,
    flamePlumes,
    flameLight,
    wheelSpinGroups,
    materials,
  };
}

/* ------------------------------------------------------------------ */
/* 影棚展台与灯光系统（深色反光圆形旋转展台 + 霓虹光环 + 三点影棚布光） */
/* ------------------------------------------------------------------ */

function buildStudioStage(scene, materials, textures) {
  const stageGroup = new THREE.Group();
  stageGroup.name = 'ShowroomTurntable';

  // 顶部深色高质感圆形展台（顶面精确位于 y = 0.000）
  const podiumTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.26, 3.34, 0.14, 96),
    materials.turntableTop
  );
  podiumTop.position.y = -0.07;
  podiumTop.receiveShadow = true;
  stageGroup.add(podiumTop);

  const podiumBase = new THREE.Mesh(
    new THREE.CylinderGeometry(3.40, 3.56, 0.14, 96),
    materials.turntableBase
  );
  podiumBase.position.y = -0.20;
  podiumBase.receiveShadow = true;
  stageGroup.add(podiumBase);

  // 展台边缘微弱霓虹光环
  const neonRingGeo = new THREE.TorusGeometry(3.31, 0.016, 16, 128);
  neonRingGeo.rotateX(Math.PI * 0.5);
  const neonRing = new THREE.Mesh(neonRingGeo, materials.stageNeon);
  neonRing.position.y = -0.012;
  stageGroup.add(neonRing);

  const innerRingGeo = new THREE.TorusGeometry(2.68, 0.006, 10, 108);
  innerRingGeo.rotateX(Math.PI * 0.5);
  const innerRing = new THREE.Mesh(innerRingGeo, materials.stageNeonSubtle);
  innerRing.position.y = 0.001;
  stageGroup.add(innerRing);

  // 车底接地接触暗影（Contact AO）
  const aoPlaneGeo = new THREE.PlaneGeometry(4.90, 2.42);
  aoPlaneGeo.rotateX(-Math.PI * 0.5);
  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const aoMesh = new THREE.Mesh(aoPlaneGeo, aoMat);
  aoMesh.position.set(-0.02, 0.002, 0);
  stageGroup.add(aoMesh);

  const floorGeo = new THREE.CircleGeometry(28, 64);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x06050f,
    roughness: 0.48,
    metalness: 0.30,
    envMapIntensity: 0.35,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.27;
  floor.receiveShadow = true;
  scene.add(floor);

  scene.add(stageGroup);

  // ==================== 影棚三点布光（柔和无刺眼地板高光斑） ====================
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x161233, 0.72);
  scene.add(hemiLight);

  // 主平行光（开启柔和阴影 PCFSoftShadowMap）
  const keyLight = new THREE.DirectionalLight(0xfff8eb, 2.45);
  keyLight.position.set(4.8, 7.2, 3.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 18.0;
  const d = 3.6;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3.2;
  scene.add(keyLight);

  // 冷色调轮廓补光（Rim Light — 勾勒溜背车顶与宽体翼子板边缘）
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.15);
  rimLight.position.set(-5.6, 3.6, -4.4);
  scene.add(rimLight);

  // 柔和侧向补光（默认紫罗兰，NIO Blue 切换为清冷天蓝以防车漆泛粉灰）
  const sideFillLight = new THREE.DirectionalLight(0xc084fc, 0.95);
  sideFillLight.position.set(-3.2, 2.4, 5.2);
  scene.add(sideFillLight);

  return { stageGroup, neonRing, hemiLight, keyLight, rimLight, sideFillLight };
}

/* ------------------------------------------------------------------ */
/* 材质工厂（汽车清漆 MeshPhysicalMaterial）                           */
/* ------------------------------------------------------------------ */

function createMaterialSuite(preset, textures) {
  return {
    // 汽车烤漆清漆层（支持各配色独立锐度/金属度覆写，未指定时回退默认参数）
    bodyPaint: new THREE.MeshPhysicalMaterial({
      color: preset.bodyColor,
      metalness: preset.metalness ?? 0.75,
      roughness: preset.roughness ?? 0.18,
      clearcoat: preset.clearcoat ?? 1.0,
      clearcoatRoughness: preset.clearcoatRoughness ?? 0.06,
      sheen: preset.sheen ?? 0.35,
      sheenRoughness: 0.24,
      sheenColor: new THREE.Color(preset.sheenColor),
      envMapIntensity: preset.envMapIntensity ?? 1.65,
    }),

    accentMetal: new THREE.MeshPhysicalMaterial({
      color: preset.accentColor,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.8,
    }),

    carbon: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.carbon,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.11,
      envMapIntensity: 1.25,
    }),

    // 深色半透明镜面高反射座舱挡风玻璃（深曜石熏黑镜面反射）
    windshield: new THREE.MeshPhysicalMaterial({
      color: 0x010205,
      metalness: 0.28,
      roughness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      transparent: true,
      opacity: 0.92,
      ior: 1.54,
      reflectivity: 1.0,
      envMapIntensity: 1.85,
    }),

    rubberTire: new THREE.MeshStandardMaterial({
      color: 0x1b1d23,
      roughness: 0.84,
      metalness: 0.06,
      envMapIntensity: 0.42,
    }),

    alloyRim: new THREE.MeshPhysicalMaterial({
      color: preset.rimColor,
      metalness: 0.92,
      roughness: 0.15,
      clearcoat: 0.75,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.75,
    }),

    brakeDisc: new THREE.MeshStandardMaterial({
      color: 0xd8dee9,
      map: textures.rotor,
      metalness: 0.88,
      roughness: 0.28,
      bumpMap: textures.rotor,
      bumpScale: 0.008,
      envMapIntensity: 1.3,
    }),

    caliperPaint: new THREE.MeshPhysicalMaterial({
      color: preset.caliperColor,
      metalness: 0.45,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.4,
    }),

    exhaustTitanium: new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.95,
      roughness: 0.15,
      clearcoat: 0.6,
      envMapIntensity: 1.8,
    }),

    exhaustGlow: new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    }),

    headlightEmissive: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f8ff,
      emissiveIntensity: 3.6,
      roughness: 0.08,
    }),

    drlEmissive: new THREE.MeshStandardMaterial({
      color: preset.drlColor,
      emissive: preset.drlColor,
      emissiveIntensity: 3.0,
      roughness: 0.12,
    }),

    tailLightEmissive: new THREE.MeshStandardMaterial({
      color: 0x2a0004,
      emissive: 0xff001a,
      emissiveIntensity: 2.25,
      roughness: 0.12,
    }),

    matteUnderbody: new THREE.MeshStandardMaterial({
      color: 0x080a0f,
      roughness: 0.92,
      metalness: 0.08,
    }),

    flameOuter: new THREE.MeshBasicMaterial({
      map: textures.plasmaOuter,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),

    flameInner: new THREE.MeshBasicMaterial({
      map: textures.plasmaInner,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),

    flameShock: new THREE.MeshBasicMaterial({
      color: 0xdff9ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),

    turntableTop: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.turntable,
      metalness: 0.45,
      roughness: 0.38,
      clearcoat: 0.22,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.95,
    }),

    turntableBase: new THREE.MeshStandardMaterial({
      color: 0x0c0b18,
      metalness: 0.75,
      roughness: 0.28,
    }),

    stageNeon: new THREE.MeshStandardMaterial({
      color: preset.neonColor,
      emissive: preset.neonColor,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),

    stageNeonSubtle: new THREE.MeshStandardMaterial({
      color: preset.neonColor,
      emissive: preset.neonColor,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.5,
    }),
  };
}

/* ------------------------------------------------------------------ */
/* 3D 车库展厅控制器                                                   */
/* ------------------------------------------------------------------ */

/**
 * 构建黄金暴龙（赛博暴龙 GT-X）程序化模型，供 3D 赛道使用。
 * 返回结构与 GLB 加载器一致：{ carRoot, wheelSpinGroups, flamesGroup, flamePlumes, flameLight }。
 */
export function buildGoldenRexModel() {
  const preset = PAINT_PRESETS['golden-rex'];
  const textures = {
    carbon: createCarbonFiberTexture(),
    rotor: createDrilledRotorTexture(),
    contactShadow: createContactShadowTexture(),
    turntable: createTurntableSurfaceTexture(),
    plasmaOuter: createPlasmaGradientTexture(preset.flameOuter, preset.flameMid, preset.flameCore, false),
    plasmaInner: createPlasmaGradientTexture(preset.flameOuter, preset.flameMid, preset.flameCore, true),
  };
  const materials = createMaterialSuite(preset, textures);
  return buildHypercarModel(materials);
}

export class HypercarGarage3D {
  constructor(container, options = {}) {
    this.container = container;
    const requestedModel = SHOWROOM_MODELS[options.model] ? options.model : 'nio-ep9';
    this.state = {
      model: requestedModel,
      // 涂装/尾焰 id 与 2D 车库 PARTS 一致；'factory' = 原厂漆面
      paint: options.paint || 'factory',
      flame: options.flame || 'blue',
      spoilerVisible: options.spoilerVisible !== false,
      flameVisible: options.flameVisible !== false,
      wheelSpinning: Boolean(options.wheelSpinning),
      autoRotate: options.autoRotate !== false,
      lighting: Number.isFinite(options.lighting)
        ? THREE.MathUtils.clamp(options.lighting, 0.4, 1.5)
        : (SHOWROOM_MODELS[requestedModel].defaultLighting ?? 1.0),
    };

    this._disposed = false;
    this._models = {};
    this._loadingModels = {};
    this._requestedModel = requestedModel;
    this._onModelLoadingChange = typeof options.onModelLoadingChange === 'function'
      ? options.onModelLoadingChange
      : null;
    this._onLightingChange = typeof options.onLightingChange === 'function'
      ? options.onLightingChange
      : null;
    this._clock = new THREE.Clock();
    this._elapsed = 0;
    this._wheelOmega = 0;
    this._spoilerBlend = this.state.spoilerVisible ? 1 : 0;
    this._flameBlend = this.state.flameVisible ? 1 : 0;

    this._initEngine();
    this._initAssets();
    this._bindEvents();
    this._animate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  _initEngine() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070611);
    this.scene.fog = new THREE.FogExp2(0x070611, 0.044);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    this.camera.position.set(4.55, 1.92, 4.85);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, (()=>{try{const v=JSON.parse(localStorage.getItem('nitroword.v1.profile')||'{}')?.settings?.renderScale;return v==='smooth'?1:v==='high'?2:1.5;}catch{return 1.5;}})()));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this._envRT = pmremGenerator.fromScene(roomEnv, 0.032);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 1.22;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 0.50, 0);
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 11.5;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.482;
    this.controls.enablePan = false;
    this.controls.autoRotate = this.state.autoRotate;
    this.controls.autoRotateSpeed = 1.05;
    this.controls.update();
  }

  _buildModelInstance() {
    return buildHypercarModel(this.materials);
  }

  _loadGlbModel(modelId) {
    if (modelId === 'nio-ep9') return loadNioEp9GlbModel(this.materials);
    if (modelId === 'koenigsegg-jesko-attack') return loadJeskoAttackGlbModel(this.materials);
    if (modelId === 'lego-ferrari-fxxk') return loadLegoFxxkGlbModel(this.materials);
    if (modelId === 'lego-mclaren-senna-gtr') return loadLegoSennaGtrGlbModel(this.materials);
    if (modelId === 'tesla-cybertruck') return loadTeslaCybertruckGlbModel(this.materials);
    if (modelId === 'lykan-hypersport') return loadLykanHyperSportGlbModel(this.materials);
    if (modelId === 'ford-mustang-gt') return loadFordMustangGtGlbModel(this.materials);
    if (modelId === 'dodge-challenger-demon') return loadDodgeChallengerDemonGlbModel(this.materials);
    if (modelId === 'ford-f150-raptor') return loadFordF150RaptorGlbModel(this.materials);
    if (GENERIC_GLB_CARS[modelId]) return loadGenericGlbModel(this.materials, modelId, { accentHex: SHOWROOM_MODELS[modelId]?.accentHex });
    return loadPaganiZondaRModel(this.materials);
  }

  _initAssets() {
    // 材质套件恒以黄金暴龙原厂配色构建（bodyPaint 即暴龙原厂漆），
    // 当前涂装/尾焰由 customizer 套到具体模型上
    const preset = PAINT_PRESETS['golden-rex'];

    this.textures = {
      carbon: createCarbonFiberTexture(),
      rotor: createDrilledRotorTexture(),
      contactShadow: createContactShadowTexture(),
      turntable: createTurntableSurfaceTexture(),
      plasmaOuter: createPlasmaGradientTexture(preset.flameOuter, preset.flameMid, preset.flameCore, false),
      plasmaInner: createPlasmaGradientTexture(preset.flameOuter, preset.flameMid, preset.flameCore, true),
    };

    this.materials = createMaterialSuite(preset, this.textures);
    this.stage = buildStudioStage(this.scene, this.materials, this.textures);
    if (this.stage.sideFillLight) {
      this.stage.sideFillLight.color.setHex(preset.sideFillColor ?? 0xc084fc);
    }
    this.setLighting(this.state.lighting);

    this.customizer = new Car3DCustomizer();
    this.customizer.paintId = this.state.paint;
    this.customizer.flameId = this.state.flame;

    const initialMeta = SHOWROOM_MODELS[this.state.model];
    if (initialMeta?.isGlb) {
      this.car = null;
      this.setModel(this.state.model);
      return;
    }

    this.car = this._buildModelInstance(this.state.model);
    this._models[this.state.model] = this.car;
    this.scene.add(this.car.carRoot);
    this._activateCachedModel(this.state.model);
  }

  _applyStageAtmosphere(neonColor, sideFillColor) {
    if (this.stage?.sideFillLight) {
      this.stage.sideFillLight.color.setHex(sideFillColor);
    }
    this.materials.stageNeon.color.setHex(neonColor);
    this.materials.stageNeon.emissive.setHex(neonColor);
    this.materials.stageNeonSubtle.color.setHex(neonColor);
    this.materials.stageNeonSubtle.emissive.setHex(neonColor);
  }

  /** 展台霓虹跟随涂装色；原厂漆时回车型氛围色 */
  _syncStageNeonToPaint() {
    const meta = SHOWROOM_MODELS[this.state.model];
    const paintDef = PAINT_3D[this.state.paint];
    if (paintDef) {
      this._applyStageAtmosphere(paintDef.hex, meta?.atmosphere?.sideFillColor ?? 0xc084fc);
    } else if (meta?.atmosphere) {
      this._applyStageAtmosphere(meta.atmosphere.neonColor, meta.atmosphere.sideFillColor);
    } else {
      const preset = PAINT_PRESETS['golden-rex'];
      this._applyStageAtmosphere(preset.neonColor, preset.sideFillColor ?? 0xc084fc);
    }
  }

  _activateCachedModel(targetId, cacheKey = targetId) {
    for (const [id, entry] of Object.entries(this._models)) {
      entry.carRoot.visible = (id === cacheKey);
    }
    this.state.model = targetId;
    this.car = this._models[cacheKey];

    const meta = SHOWROOM_MODELS[targetId];
    // 当前涂装/尾焰套到新车（原厂则精确恢复该车出厂漆面）
    this.customizer.setModel(this.car, targetId, this.materials);
    this._syncStageNeonToPaint();

    // 切换车型时自动套用该车型的推荐默认光照
    this.setLighting(meta?.defaultLighting ?? 1.0);
  }

  setModel(modelId) {
    const targetId = SHOWROOM_MODELS[modelId] ? modelId : 'nio-ep9';
    const meta = SHOWROOM_MODELS[targetId];
    const cacheKey = targetId;
    this._requestedModel = cacheKey;

    // 命中内存缓存：秒切、零请求、无闪烁
    if (this._models[cacheKey]) {
      this._activateCachedModel(targetId, cacheKey);
      if (this._onModelLoadingChange) this._onModelLoadingChange(false, targetId);
      return Promise.resolve(this._models[cacheKey]);
    }

    // 程序化模型同步构建并缓存
    if (!meta?.isGlb) {
      const built = this._buildModelInstance(targetId);
      this._models[targetId] = built;
      this.scene.add(built.carRoot);
      this._activateCachedModel(targetId);
      if (this._onModelLoadingChange) this._onModelLoadingChange(false, targetId);
      return Promise.resolve(built);
    }

    // GLB 模型懒加载 + 并发去重（防止快速重复点击发起多次请求）
    if (this._onModelLoadingChange) this._onModelLoadingChange(true, targetId);

    if (!this._loadingModels[cacheKey]) {
      this._loadingModels[cacheKey] = this._loadGlbModel(targetId)
        .then((loaded) => {
          if (this._disposed) return null;
          loaded.carRoot.visible = false;
          this._models[cacheKey] = loaded;
          this.scene.add(loaded.carRoot);
          if (this._requestedModel === cacheKey) {
            this._activateCachedModel(targetId, cacheKey);
            if (this._onModelLoadingChange) this._onModelLoadingChange(false, targetId);
          }
          return loaded;
        })
        .catch((err) => {
          console.error(`[Showroom3D] 模型 ${targetId} 加载失败:`, err);
          if (this._requestedModel === cacheKey && this._onModelLoadingChange) {
            this._onModelLoadingChange(false, targetId, err);
          }
          throw err;
        })
        .finally(() => {
          delete this._loadingModels[cacheKey];
        });
    }

    return this._loadingModels[cacheKey];
  }

  _bindEvents() {
    this._onResize = () => {
      if (this._disposed) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w < 8 || h < 8) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this._onResize());
      this._resizeObserver.observe(this.container);
    }
  }

  resize() {
    if (this._onResize) this._onResize();
  }

  pause() {
    if (this._paused || this._disposed) return;
    this._paused = true;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  resume() {
    if (this._disposed || !this._paused) return;
    this._paused = false;
    this._clock.getDelta(); // 清除暂停期间累积的时间差
    this.resize();
    this._rafId = requestAnimationFrame(this._animate);
  }

  /** paintId 为车库涂装 id，或 'factory' 恢复原厂漆面 */
  setPaint(paintId) {
    const currentMeta = SHOWROOM_MODELS[this.state.model];
    if (currentMeta?.supportsPaint === false && paintId !== 'factory') return;
    this.state.paint = paintId;
    this.customizer.setPaint(paintId);
    this._syncStageNeonToPaint();
  }

  /** flameId 为车库尾焰 id */
  setFlame(flameId) {
    this.state.flame = flameId;
    this.customizer.setFlame(flameId);
  }

  setSpoilerVisible(visible) {
    this.state.spoilerVisible = Boolean(visible);
  }

  setFlameVisible(visible) {
    this.state.flameVisible = Boolean(visible);
  }

  setWheelSpinning(spinning) {
    this.state.wheelSpinning = Boolean(spinning);
  }

  setAutoRotate(enabled) {
    this.state.autoRotate = Boolean(enabled);
    this.controls.autoRotate = this.state.autoRotate;
  }

  setLighting(scale) {
    const s = THREE.MathUtils.clamp(Number(scale) || 1.0, 0.4, 1.5);
    this.state.lighting = s;
    if (this.renderer) {
      this.renderer.toneMappingExposure = BASE_STUDIO_LIGHTING.exposure * (0.45 + 0.55 * s);
    }
    if (this.scene) {
      this.scene.environmentIntensity = BASE_STUDIO_LIGHTING.envIntensity * s;
    }
    if (this.stage?.hemiLight) {
      this.stage.hemiLight.intensity = BASE_STUDIO_LIGHTING.hemi * s;
    }
    if (this.stage?.keyLight) {
      this.stage.keyLight.intensity = BASE_STUDIO_LIGHTING.key * s;
    }
    if (this.stage?.rimLight) {
      this.stage.rimLight.intensity = BASE_STUDIO_LIGHTING.rim * s;
    }
    if (this.stage?.sideFillLight) {
      this.stage.sideFillLight.intensity = BASE_STUDIO_LIGHTING.sideFill * s;
    }
    if (this._onLightingChange) {
      this._onLightingChange(s);
    }
  }

  resetLighting() {
    const meta = SHOWROOM_MODELS[this.state.model];
    this.setLighting(meta?.defaultLighting ?? 1.0);
  }

  setCameraPreset(presetName) {
    const views = {
      front34: { pos: [4.65, 1.88, 4.85], target: [-0.05, 0.50, 0] },
      side:    { pos: [-0.12, 1.28, 8.15], target: [-0.12, 0.52, 0] },
      rear34:  { pos: [-5.75, 2.15, 5.10], target: [-0.30, 0.55, 0] },
      closeup: this.state.model === 'nio-ep9'
        ? { pos: [2.40, 0.76, 2.58], target: [1.35, 0.36, 0.72] }
        : this.state.model === 'pagani-zonda-r'
          ? { pos: [2.36, 0.68, 2.38], target: [1.28, 0.32, 0.66] }
          : this.state.model === 'koenigsegg-jesko-attack'
            ? { pos: [2.38, 0.74, 2.56], target: [1.38, 0.36, 0.74] }
            : this.state.model === 'lego-ferrari-fxxk'
              ? { pos: [2.30, 0.76, 2.48], target: [1.26, 0.36, 0.72] }
              : this.state.model === 'lego-mclaren-senna-gtr'
                ? { pos: [2.26, 0.74, 2.48], target: [1.22, 0.34, 0.74] }
                : this.state.model === 'tesla-cybertruck'
                  ? { pos: [2.68, 0.80, 2.66], target: [1.56, 0.38, 0.74] }
                  : { pos: [2.25, 0.86, 2.55], target: [1.18, 0.38, 0.52] },
    };
    const v = views[presetName];
    if (!v) return;
    this.camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
    this.controls.target.set(v.target[0], v.target[1], v.target[2]);
    this.controls.update();
  }

  _animate() {
    if (this._disposed || this._paused) return;
    this._rafId = requestAnimationFrame(this._animate);

    const dt = Math.min(this._clock.getDelta(), 0.05);
    this._elapsed += dt;
    const t = this._elapsed;
    this.customizer?.update(t);

    if (!this.car) {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // 1. 车轮高速旋转（仅外胎与5组双辐条旋转，内部钻孔刹车盘与亮色卡钳固定不动）
    const targetOmega = this.state.wheelSpinning ? 36.0 : 0.0;
    this._wheelOmega += (targetOmega - this._wheelOmega) * Math.min(1, dt * 5.5);

    if (this._wheelOmega > 0.01) {
      const dTheta = this._wheelOmega * dt;
      for (const spinGrp of this.car.wheelSpinGroups) {
        spinGrp.rotation.z -= dTheta;
      }
    }

    const speedRatio = this._wheelOmega / 36.0;
    this.car.chassisGroup.position.y = speedRatio * (Math.sin(t * 48.0) * 0.0014 - 0.0035);
    this.car.chassisGroup.rotation.z = speedRatio * -0.0032;

    // 2. 尾翼显隐
    const targetSpoiler = this.state.spoilerVisible ? 1 : 0;
    this._spoilerBlend += (targetSpoiler - this._spoilerBlend) * Math.min(1, dt * 14.0);
    this.car.spoilerGroup.visible = this._spoilerBlend > 0.02;

    // 3. 动态双层半透明等离子尾焰脉动（flameLight 常驻 chassisGroup，仅调 intensity 归零，避免触发 WebGL 着色器重编译卡顿）
    const targetFlame = this.state.flameVisible ? 1 : 0;
    this._flameBlend += (targetFlame - this._flameBlend) * Math.min(1, dt * 12.0);
    const flameActive = this._flameBlend > 0.01;
    this.car.flamesGroup.visible = flameActive;

    if (flameActive) {
      const boostMul = 1.0 + speedRatio * 0.55;
      for (const plume of this.car.flamePlumes) {
        const wave1 = Math.sin(t * 28.0 + plume.phase);
        const wave2 = Math.cos(t * 43.0 + plume.phase * 1.7);
        const jitter = 1.0 + wave1 * 0.12 + wave2 * 0.07;

        const lenScale = this._flameBlend * boostMul * jitter;
        const radScale = this._flameBlend * (0.94 + wave2 * 0.09 + speedRatio * 0.12);

        plume.outerMesh.scale.set(lenScale, radScale, radScale);
        plume.innerMesh.scale.set(
          lenScale * (0.92 + wave1 * 0.07),
          radScale * 0.85,
          radScale * 0.85
        );

        plume.shock1.position.x = -0.10 * lenScale;
        plume.shock2.position.x = -0.22 * lenScale;
        const shockPulse = Math.max(0, 0.58 + wave1 * 0.25) * this._flameBlend;
        plume.shock1.scale.setScalar(shockPulse * (0.9 + speedRatio * 0.2));
        plume.shock2.scale.setScalar(shockPulse * 0.68);
      }

      this.materials.flameOuter.opacity = (0.56 + Math.sin(t * 34.0) * 0.10) * this._flameBlend;
      this.materials.flameInner.opacity = (0.68 + Math.cos(t * 41.0) * 0.10) * this._flameBlend;
      this.car.flameLight.intensity = (1.2 + speedRatio * 1.2 + Math.sin(t * 31.0) * 0.3) * this._flameBlend;
    } else if (this.car.flameLight) {
      this.car.flameLight.intensity = 0;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this._disposed = true;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.controls.dispose();
    if (this._envRT) this._envRT.dispose();
    this.renderer.dispose();
  }
}
