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
 *   4. 贴图车身处理：
 *      - EP9 / 乐高 Senna GTR / 乐高 FXX K：色相偏移（hue-shift shader）——
 *        保留原厂拉花贴图与明暗图案，只把主色相旋转到目标涂装色相，
 *        饱和/明度按目标漆缩放；纯色摘贴图会丢拉花且与黑白积木件违和。
 *        无彩色漆（珍珠白/曜石黑/隐形碳）以强降饱和 + 明度缩放近似。
 *        原厂按钮把偏移归零并精确恢复材质。
 *      - Zonda R：主车身 Meshpart4Mtl 是深色碳纤贴图，乘色得到彩色碳纤，
 *        colorScale 放大补偿贴图暗度；黑色空力套件 Meshpart3Mtl 保持原厂黑。
 *      - Cybertruck：不锈钢外骨骼无贴图，直接换色均匀，微调金属度避免死暗。
 *   5. 渐变涂装（幻彩极光漆 / 星云全息紫）与彩虹尾焰在 3D 中动态变色（update 驱动）。
 */

import * as THREE from 'three';
import { MODEL_SKINS } from './car-3d-skins.js?v=4';

export { MODEL_SKINS };

/** 调色板自选色 paint id：custom:#rrggbb → hex 数值，否则 null */
export function customPaintHexValue(paintId) {
  const m = /^custom:#([0-9a-f]{6})$/i.exec(paintId || '');
  return m ? parseInt(m[1], 16) : null;
}
const skinTextureCache = new Map();
function loadSkinTexture(skin, materialName) {
  const src = (materialName && skin.textures?.[materialName]) || skin.texture;
  const cacheKey = `${skin.id}|${materialName || ''}`;
  if (!skinTextureCache.has(cacheKey)) {
    const tex = new THREE.TextureLoader().load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // glTF UV 原点左上，与内嵌贴图一致
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; // 与原模型 sampler 一致
    tex.anisotropy = 8;
    skinTextureCache.set(cacheKey, tex);
  }
  return skinTextureCache.get(cacheKey);
}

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
  'flow-light':      { hex: 0x818cf8, animated: 'flow' }, // 流光：shader 渐变沿车身流动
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
/* mode: replace = 无贴图材质直接换色；hue-shift = 保留贴图/拉花旋色相； */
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
    mode: 'hue-shift',
    baseHue: 0.58, // 原厂宝石蓝
    finish: { roughness: 0.28, envMapIntensity: 0.45 },
    note: '涂装以色相偏移保留原厂拉花图案，点「原厂」恢复',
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
    // 红色积木件旋色相（保留原厂饱和/明暗），黑白积木与贴纸保留
    materials: ['carpaint.008'],
    mode: 'hue-shift',
    baseHue: 0.0, // 法拉利红
    note: '涂装以色相偏移保留积木拼搭与贴纸，点「原厂」恢复',
  },
  'lego-mclaren-senna-gtr': {
    materials: ['carpaint'],
    mode: 'hue-shift',
    baseHue: 0.60, // 原厂竞速蓝（黄色拉花随之等量偏移保持对比）
    note: '涂装以色相偏移保留原厂蓝黄竞速拉花，点「原厂」恢复',
  },
  'peugeot-inception': { materials: ['carpaint', 'carpaint_custom01', 'carpaint_custom02', 'carpaint_custom03'], mode: 'replace' },
  // Apollo/LaFerrari/Furai 原厂是银白灰漆贴图：hue-shift 旋色相对无彩色
  // 像素无效（2026-12-30 审计实测换色车身纹丝不动），改 tint-map 乘色——
  // 白漆区染成目标色，黑色拉花/字标乘色后仍黑；colorScale 补偿贴图灰度
  // factoryHex：原厂默认色（儿子指定 Furai 灰 / Apollo 橙 / LaFerrari 红），
  // 模型贴图本身是银白，靠乘色染成原厂色；选涂装照常覆盖，点「原厂」回此色
  'mazda-furai': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18, factoryHex: 0x7d8590 },
  'ford-gt': { materials: ['GT17_Paint'], mode: 'replace' },
  // 洋红探针实测：整车红色是无贴图材质 0021_DarkRed，名为 body 的材质
  // 是不可见内部件，登记 body 时改色毫无变化（娃实测反馈）
  'de-tomaso-p72': { materials: ['0021_DarkRed'], mode: 'replace' },
  'porsche-918-asphalt': { materials: ['P1car_Mistery_Porsche_carpaint1', 'Internal_CarPaint'], mode: 'replace' },
  'apollo-evo': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18, factoryHex: 0xff7a18 },
  'ferrari-laferrari': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18, factoryHex: 0xb91c1c },
  'mclaren-w1': { materials: ['Carpaint_Flakes_Ruby'], mode: 'replace' },
  'ferrari-fxxk-real': { materials: ['carpaint.007', 'carpaint_custom01.005', 'carpaint_custom03.002'], mode: 'replace' },
  'nilu27': { materials: ['carpaint.002', 'carpaint_custom01.002', 'carpaint_custom02.002'], mode: 'replace' },
  'jesko-sadairs-spear': { materials: ['carpaint', 'carpaint_custom01', 'carpaint_custom02', 'carpaint_custom03'], mode: 'replace' },
  // custom02 是车尾顶盖、custom03 是尾翼嵌件（探针实测），漏掉会留白尾；
  // carpaint_stickers 是黑色碳纤饰件、details 是排气/灯组，保留不染
  'devel-sixteen': {
    materials: ['carpaint.001', 'carpaint_custom01', 'carpaint_custom02', 'carpaint_custom03'],
    mode: 'replace',
  },
  // 第二批 5 辆（2026-12-30 洋红探针实测）：
  // Fenomeno Paint 无贴图黄漆；Tourbillon Paint 为浅蓝前/侧身（深蓝后身
  // col_2 与 Coloured 饰条保留双色）；F80 paint 红漆；F1 SG1 整车白漆；
  // Huayra PaintA 为白金拉花贴图，乘色保留金色拉花（tint-map）。
  'lamborghini-fenomeno': { materials: ['Paint'], mode: 'replace' },
  'bugatti-tourbillon': {
    materials: ['bBugatti_Tourbillon_2026Paint_Material1'], mode: 'replace',
    note: '涂装只染浅蓝前/侧身，深蓝后身保留双色，点「原厂」恢复',
  },
  'pagani-huayra-r-evo': {
    materials: ['pagPagani_HuayraREvo_2024PaintA_Material1'], mode: 'tint-map',
    note: '白金拉花贴图乘色，点「原厂」恢复',
  },
  'mclaren-f1': { materials: ['fullSM_RearKit_0000.001SG1'], mode: 'replace' },
  'ferrari-f80': { materials: ['paint'], mode: 'replace' },
  /* 2026-12-30 第二波 10 辆（洋红探针实测） */
  'toyota-ae86': { materials: ['sprinterMAT__AE86_Carpaint_004', 'sprinterMAT_Details_MAT_016'], mode: 'tint-map', note: '白漆贴图乘色保留藤原とうふ店字与黑下围，点「原厂」恢复熊猫配色' },
  'mercedes-silver-lightning': { materials: ['UV2carpaint_custom04', 'LUV1details_carpaint1'], mode: 'replace' },
  'vencer-sarthe': { materials: ['CarPaint'], mode: 'replace' },
  'apollo-ie': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'hue-shift', baseHue: 0.0, note: '涂装以色相偏移保留红黑金拉花，点「原厂」恢复' },
  'vw-idr': { materials: ['2019_volkswagen_idr_ext_id_blue.etc.png'], mode: 'hue-shift', baseHue: 0.58, note: '涂装以色相偏移保留蓝白拉花，点「原厂」恢复' },
  'byd-yangwang-u9': { materials: ['MAT_BYD_YangWang_U9_Carpaint'], mode: 'replace', finish: { roughness: 0.3 } },
  'lamborghini-temerario': { materials: ['Lamborghini_LB634_2024Paint_Material'], mode: 'replace' },
  'pininfarina-battista': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18 },
  'lamborghini-countach-lpi': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18 },
  'lamborghini-temerario-gt3': { materials: ['EXT_Body_LPT'], mode: 'hue-shift', baseHue: 0.36, note: '涂装以色相偏移保留意式拉花，点「原厂」恢复' },
  'nissan-gtr-r35': { materials: ['NNissan_GTRTNR0_2017PaintTNR_Material1'], mode: 'tint-map', colorScale: 1.18 },
  'ferrari-499p': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'hue-shift', baseHue: 0.0, note: '涂装以色相偏移保留勒芒拉花，点「原厂」恢复' },
  'rimac-nevera-r': { materials: ['neveraRimac_NeveraR_2025Paint_Material1'], mode: 'tint-map', colorScale: 1.18 },
  // Mustang RTR：纯色原厂深灰；皮肤按钮换 livery01 贴图（同几何双皮肤）
  'ford-mustang-rtr': { materials: ['car_Ford_Mustang_RTR_Spec_5-FD_carpaint'], mode: 'replace', finish: { roughness: 0.3, envMapIntensity: 0.5 }, skinFinish: { color: 0xc8c8c8, metalness: 0.18, roughness: 0.42, envMapIntensity: 0.35, neutralTone: 0.45 }, note: '涂装条可切换 RTR拉花 皮肤，点「原厂」恢复纯色' },
  /* 2026-12-31 新 10 辆（洋红探针实测；此前漏登记导致全部改不了色） */
  // RX-7 ext 是黑色车身贴图，乘色染不动，涂装时摘贴图纯色上漆，原厂恢复贴图
  'mazda-rx7': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'replace', stripMap: true, finish: { roughness: 0.34 } },
  'nissan-r34': { materials: ['Material.001'], mode: 'replace', finish: { roughness: 0.34 } },
  'mercedes-g63': { materials: ['M_Carpaint'], mode: 'replace', finish: { roughness: 0.34 } },
  'porsche-911-gt3rs': { materials: ['Paint1Mtl'], mode: 'replace', finish: { roughness: 0.32 } },
  // SF90 黑色 NERO 是饰件保留，只染 ROSSO 主车身
  'ferrari-sf90': { materials: ['modelMAT_Carpaint_ROSSO_CORSA1'], mode: 'replace', finish: { roughness: 0.3 } },
  'lamborghini-revuelto': { materials: ['Body'], mode: 'replace', finish: { roughness: 0.32 } },
  // Czinger 车身与轮盖共用材质，loader 按节点克隆出 czinger_carpaint 专供涂装
  'czinger-21c': { materials: ['czinger_carpaint'], mode: 'replace', stripMap: true, finish: { roughness: 0.34 } },
  'rimac-nevera': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'hue-shift', baseHue: 0.55, note: '涂装以色相偏移保留车身明暗，点「原厂」恢复' },
  'bugatti-bolide': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'hue-shift', baseHue: 0.55, note: '涂装以色相偏移保留蓝黑拉花，点「原厂」恢复' },
  'ssc-tuatara': { materials: ['SSC_Tuatara_2019Paint_Material'], mode: 'replace', finish: { roughness: 0.32 } },
  'aspark-owl': { materials: ['Body'], mode: 'replace' },
  'ferrari-daytona-sp3': { materials: ['Ferrari_DaytonaSP3_2022Paint_Material'], mode: 'replace' },
  'minecraft-minecart': { materials: ['material_0'], mode: 'tint-map' },
  'benz-patent-motorwagen': { materials: ['Framework'], mode: 'replace' },
  'hongqi-s9': { materials: ['S9MAT_Hongqi_S9_Carpaint1'], mode: 'replace' },
  'aston-valkyrie-amr-pro': { materials: ['car_Aston_Martin_Valkyrie_AMR_Pro_carpaint', 'car_Aston_Martin_Valkyrie_AMR_Pro_carpaint02', 'car_Aston_Martin_Valkyrie_AMR_Pro_carpaint03'], mode: 'replace' },
  'lotus-evija': { materials: ['Material.001'], mode: 'tint-map' },
  'lotus-evija-x': { materials: ['material'], mode: 'replace' },
  'lotus-e-r9': { materials: ['primary'], mode: 'replace' },
  'lamborghini-scv12': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18, factoryHex: 0x22b04b }, // 原厂改绿色（专业人士指定）
  'tushek-aeon-e': { materials: ['carpaint_custom01', 'carpaint_roof'], mode: 'replace' },
  'tushek-aeon-r': { materials: ['paint_yellow_shader_opaque', 'paint_shader_opaque'], mode: 'replace' },
  'koenigsegg-jesko-absolut': { materials: ['Koenigsegg_JeskoAbsolut_2021Paint_Material'], mode: 'replace' },
  'mclaren-senna': { materials: ['2019_mclaren_senna_ext_black.etc.png'], mode: 'replace', stripMap: true, finish: { roughness: 0.32 } }, // 原厂黑贴图乘色染不动，摘贴图纯色上漆，原厂恢复黑
  'mclaren-senna-gtr': { materials: ['2020_mclaren_senna_gtr_ext.etc.png'], mode: 'replace' },
  'porsche-mission-r': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'hue-shift' },
  'toyota-gr-gt': { materials: ['Paintable', 'body2', 'DoorLeft', 'DoorRight'], mode: 'replace' },
  'hennessey-venom-f5': { materials: ['Hennessey_VenomF5_2021Paint_Material'], mode: 'replace' },
  'hennessey-venom-f5-revolution': { materials: ['HennHennessey_VenomF5Revolution_2023Paint_Material1'], mode: 'replace' },
  'vanda-dendrobium': { materials: ['Material.001'], mode: 'tint-map' },
  'koenigsegg-chimera': { materials: ['kcarpaint1'], mode: 'replace' },
  'arash-imperium': { materials: ['CarPaint', 'CarPaint_2'], mode: 'replace' },
  'raesr-tartarus': { materials: ['car_RAESR_Tartarus_carpaint', 'car_RAESR_Tartarus_carpaint_02'], mode: 'replace' },
  'maserati-mc12': { materials: ['detach_door_R_60_carpaint__0', 'Material.001'], mode: 'replace', stripMap: true },
  'maserati-mc20': { materials: ['2022_Maserati_MC20_Bianco'], mode: 'replace' },
  'mcmurtry-speirling': { materials: ['Material.001'], mode: 'tint-map', factoryHex: 0x646a70 }, // 本体原厂灰，其余部位 loader 压黑
  'mercedes-amg-one': { materials: ['AMGMAT_CarPaint_Metallic_White_074', 'AMGMAT_AMG_One_CarPaint2_014'], mode: 'replace' },
  'genty-akylone': { materials: ['Detachdoorr75carpaint1Mtl'], mode: 'replace' },
  'lamborghini-sesto-elemento': { materials: ['Main_Body'], mode: 'replace', stripMap: true, finish: { roughness: 0.34 } },
  'bentley-continental-gt3': { materials: ['2020_bentley_gt3_ext.etc.png'], mode: 'replace' },
  'toyota-gr-super-sport': { materials: ['carpaint.002', 'carpaint_custom01.002', 'carpaint_custom02.001', 'carpaint_custom03'], mode: 'replace' },
  'koenigsegg-cc850': { materials: ['CARSKIN_0x7c7ba407'], mode: 'replace' },
  'dodge-tomahawk-vision-gt': { materials: ['HEADLIGHTGLASS_SKIN1'], mode: 'replace', finish: { metalness: 0.25, roughness: 0.32 } },
  'pagani-utopia': { materials: ['Material.001'], mode: 'tint-map', colorScale: 1.18, factoryHex: 0xe6e0d2 }, // 原厂首发色 Rinascimento Lucido（珍珠白灰）
  'pagani-imola': { materials: ['Material.001','material','material_7','material_8','material_9','material_10'], mode: 'tint-map', colorScale: 1.18, factoryHex: 0xb9bdc4 }, // 车身原厂银，车轮/其余 loader 压黑
  'pagani-huayra-codalunga': { materials: ['Pagani_HuayraCodalunga_2022Paint_Material'], mode: 'replace', finish: { roughness: 0.38 } },
  'peugeot-9x8': { materials: ['peugeot9x8_carpaint'], mode: 'tint-map', colorScale: 1.8 },
  'mercedes-biome': { materials: ['Material_2','Material_9','Material_10','Material_11'], mode: 'replace', finish: { roughness: 0.34 } },
  'ferrari-f40': { materials: ['Vehicle_Exterior_mm_ext'], mode: 'hue-shift', baseHue: 0.0, finish: { roughness: 0.3 } },
  'ferrari-512s-modulo': { materials: ['Material.004'], mode: 'replace' },
  'ferrari-j50': { materials: ['LOD_A_BODY_mm_ext_Mat','LOD_A_FRONTBUMPER_mm_ext_Mat','LOD_A_HOOD_mm_ext_Mat','LOD_A_DOOR_LEFT_mm_ext_Mat','LOD_A_DOOR_RIGHT_mm_ext_Mat','LOD_A_BOOT_mm_ext_Mat','LOD_A_MIRROR_LEFT_mm_ext_Mat','LOD_A_MIRROR_RIGHT_mm_ext_Mat'], mode: 'tint-map', colorScale: 1.18 },
  'cadillac-cien': { materials: ['carpaint_mat'], mode: 'replace' },
  'tvr-cerbera-speed12': { materials: ['Car_Body_Paint.007','Matt.007'], mode: 'hue-shift', baseHue: 0.58 },
  'faraday-ff91': { materials: ['CarPaint'], mode: 'replace' },
  'faraday-ffzero1': { materials: ['carpaint','carpaint_custom02','carpaint_custom03'], mode: 'replace', finish: { roughness: 0.38 } },
  'ginetta-g60': { materials: ['carpaint'], mode: 'replace', finish: { roughness: 0.3 } },
  'brabham-bt62': { materials: ['2020_brabham_bt62_ext_12.etc.png'], mode: 'hue-shift', baseHue: 0.36, finish: { roughness: 0.34 } },
  'italdesign-davinci': { materials: ['pait'], mode: 'replace', finish: { roughness: 0.3 } },
  'inferno-exotic-car': { materials: ['red_CarPaint'], mode: 'replace', finish: { roughness: 0.3 } },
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

/* ------------------------------------------------------------------ */
/* 色相偏移 shader：保留贴图拉花与明暗，只旋色相 + 缩放饱和/明度      */
/* 明度缩放按像素饱和度加权：白色贴纸/黑色件不受珍珠白/曜石黑影响     */
/* ------------------------------------------------------------------ */

const hueUniforms = new WeakMap();

function installHueShift(material) {
  let uniforms = hueUniforms.get(material);
  if (uniforms) return uniforms;
  uniforms = {
    uHueShift: { value: 0 },
    uSatScale: { value: 1 },
    uLightScale: { value: 1 },
  };
  hueUniforms.set(material, uniforms);
  const prevOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uHueShift;
        uniform float uSatScale;
        uniform float uLightScale;
        vec3 nwRgb2Hsv(vec3 c) {
          vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
          vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
          vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
          float d = q.x - min(q.w, q.y);
          float e = 1.0e-10;
          return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
        }
        vec3 nwHsv2Rgb(vec3 c) {
          vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
          vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
          return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 nwHsv = nwRgb2Hsv(diffuseColor.rgb);
          float nwWeight = smoothstep(0.04, 0.35, nwHsv.y);
          nwHsv.x = fract(nwHsv.x + uHueShift);
          nwHsv.y = clamp(nwHsv.y * uSatScale, 0.0, 1.0);
          nwHsv.z = clamp(nwHsv.z * mix(1.0, uLightScale, nwWeight), 0.0, 1.6);
          diffuseColor.rgb = nwHsv2Rgb(nwHsv);
        }`);
  };
  material.customProgramCacheKey = () => 'nw-hue-shift-paint';
  material.needsUpdate = true;
  return uniforms;
}


/* ------------------------------------------------------------------ */
/* 流光涂装 shader：渐变色带沿车身纵轴流动（object-space 位置驱动，   */
/* 与贴图/拉花叠加混合，保留车身明暗；uFlowOn=0 时完全不影响原材质）  */
/* ------------------------------------------------------------------ */

const flowUniforms = new WeakMap();

function installFlow(material) {
  let uniforms = flowUniforms.get(material);
  if (uniforms) return uniforms;
  uniforms = { uFlowOn: { value: 0 }, uFlowTime: { value: 0 }, uFlowOrigin: { value: new THREE.Vector3() } };
  flowUniforms.set(material, uniforms);
  const prevOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFlowOrigin;\nvarying vec3 vNwFlowPos;')
      // w 必须为 1：meshopt 量化（KHR_mesh_quantization）把每块面板的
      // 反量化偏移放在节点 translation 里，w=0 会丢掉平移，导致每块
      // 面板各自从局部原点起算渐变、流光碎成一块一块。减去车身原点
      // 让坐标系锚定车身，赛道横移/前进不改变色带相位。
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNwFlowPos = (modelMatrix * vec4(position, 1.0)).xyz - uFlowOrigin;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uFlowOn;
        uniform float uFlowTime;
        varying vec3 vNwFlowPos;
        vec3 nwFlowPalette(float t) {
          // 青 -> 蓝紫 -> 品红 -> 金 -> 青 的余弦色带
          return 0.42 + 0.40 * cos(6.28318 * (t + vec3(0.00, 0.33, 0.67)));
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (uFlowOn > 0.5) {
          float nwFlowBand = vNwFlowPos.x * 0.30 + vNwFlowPos.y * 0.45 - uFlowTime * 0.25;
          vec3 nwFlowCol = pow(nwFlowPalette(nwFlowBand), vec3(1.7)) * 1.55;
          // 亮带扫过车身：主色带 + 一道高光流光
          float nwSweep = pow(0.5 + 0.5 * sin(6.28318 * (nwFlowBand * 1.0)), 6.0);
          nwFlowCol += nwSweep * 0.35;
          float nwLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(diffuseColor.rgb, nwFlowCol * (0.45 + nwLum * 0.5), 0.95);
        }`);
  };
  // 与 hue-shift 共存：cache key 需区分组合
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `nw-flow-paint|${prevKey ? prevKey() : ''}`;
  material.needsUpdate = true;
  return uniforms;
}

function setFlow(material, on) {
  const uniforms = installFlow(material);
  uniforms.uFlowOn.value = on ? 1 : 0;
}

const neutralToneUniforms = new WeakMap();
function setNeutralTone(material, factor) {
  let uniforms = neutralToneUniforms.get(material);
  if (!uniforms) {
    uniforms = { uNeutralTone: { value: 0 } };
    neutralToneUniforms.set(material, uniforms);
    const prevOnBeforeCompile = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNeutralTone;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          if (uNeutralTone > 0.001) {
            vec3 nwC = diffuseColor.rgb;
            float nwMax = max(nwC.r, max(nwC.g, nwC.b));
            float nwMin = min(nwC.r, min(nwC.g, nwC.b));
            float nwSat = nwMax > 0.001 ? (nwMax - nwMin) / nwMax : 0.0;
            float nwW = smoothstep(0.10, 0.42, nwMax) * (1.0 - smoothstep(0.10, 0.38, nwSat));
            diffuseColor.rgb = nwC * mix(1.0, uNeutralTone, nwW);
          }`);
    };
    const prevKey = material.customProgramCacheKey?.bind(material);
    material.customProgramCacheKey = () => `nw-neutral-tone-paint|${prevKey ? prevKey() : ''}`;
    material.needsUpdate = true;
  }
  uniforms.uNeutralTone.value = factor || 0;
}

function setHueShift(material, shift, satScale, lightScale) {
  const uniforms = installHueShift(material);
  uniforms.uHueShift.value = shift;
  uniforms.uSatScale.value = satScale;
  uniforms.uLightScale.value = lightScale;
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
    this.carRoot = model?.carRoot || null;
    this.flameMaterials = flameMaterials || model?.materials || null;
    this.flameLight = model?.flameLight || null;

    const cfg = MODEL_PAINT_3D[modelId];
    const wanted = new Set(cfg?.materials || []);
    for (const skin of MODEL_SKINS[modelId] || []) for (const n of skin.materials) wanted.add(n);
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
    const isSkin = (MODEL_SKINS[this.modelId] || []).some((s) => s.id === paintId);
    this.paintId = paintId === 'factory' || PAINT_3D[paintId] || isSkin
      || customPaintHexValue(paintId) !== null ? paintId : 'factory';
    this._applyPaint();
  }

  setFlame(flameId) {
    this.flameId = FLAME_3D[flameId] ? flameId : 'blue';
    this._applyFlame();
  }

  /** 目标涂装的原始色（未做防洗白加深），色相偏移以此算 delta */
  _rawPaintColorAt(t, target) {
    const customHex = customPaintHexValue(this.paintId);
    if (customHex !== null) return target.setHex(customHex);
    const def = PAINT_3D[this.paintId];
    if (!def) return null;
    if (def.animated && def.animated !== 'flow') animatedPaintColor(def.animated, t, target);
    else target.setHex(def.hex);
    return target;
  }

  /** 色相偏移参数：delta 色相 + 饱和/明度缩放（无彩色漆强降饱和） */
  _hueParamsAt(t) {
    const cfg = MODEL_PAINT_3D[this.modelId];
    const raw = this._rawPaintColorAt(t, this._tmpColor);
    if (!raw || !cfg) return null;
    const hsl = {};
    raw.getHSL(hsl);
    let shift = hsl.h - (cfg.baseHue ?? 0);
    shift -= Math.round(shift); // 取最短弧，避免绕远路
    let satScale;
    let lightScale;
    if (hsl.s < 0.08) { // 自选黑/白/灰：强降饱和，明度按目标缩放
      satScale = 0.10;
      lightScale = Math.min(2.2, Math.max(0.05, hsl.l / 0.5));
    }
    else if (this.paintId === 'pearl-white') { satScale = 0.10; lightScale = 1.9; }
    else if (this.paintId === 'black-gold') { satScale = 0.22; lightScale = 0.07; }
    else if (this.paintId === 'stealth-carbon') { satScale = 0.18; lightScale = 0.5; }
    else {
      satScale = Math.min(1.25, Math.max(0.72, hsl.s / 0.82));
      lightScale = Math.min(1.3, Math.max(0.78, hsl.l / 0.5));
      // ACES 色调映射会把高明度饱和红推向橙：暖红目标降明度并预旋回一点
      if (hsl.h > 0.95 || hsl.h < 0.03) { shift -= 0.015; lightScale *= 0.88; }
      else if (hsl.h < 0.09) { lightScale *= 0.88; }
    }
    return { shift, satScale, lightScale };
  }

  _paintColorAt(t, target) {
    const customHex = customPaintHexValue(this.paintId);
    const def = PAINT_3D[this.paintId];
    if (customHex === null && !def) return null;
    if (customHex !== null) target.setHex(customHex);
    else if (def.animated && def.animated !== 'flow') animatedPaintColor(def.animated, t, target);
    else target.setHex(def.hex);
    // 影棚/赛道强光 + ACES 会把漆面洗向白：上色前加深并提饱和，
    // 让渲染结果接近 2D 色卡（珍珠白只轻压，避免变灰）
    const hsl = {};
    target.getHSL(hsl);
    // 自选色轻压即可（选什么尽量是什么，黑白不压灰）；固定漆按旧标定
    const isCustom = customPaintHexValue(this.paintId) !== null;
    const lScale = isCustom ? (hsl.l > 0.85 ? 0.95 : hsl.l < 0.08 ? 1 : 0.88)
      : this.paintId === 'pearl-white' ? 0.9 : 0.78;
    target.setHSL(hsl.h, Math.min(1, hsl.s * (isCustom ? 1.08 : 1.2) + (isCustom ? 0 : 0.05)), hsl.l * lScale);
    const scale = MODEL_PAINT_3D[this.modelId]?.colorScale ?? 1;
    if (scale !== 1) target.multiplyScalar(scale);
    return target;
  }

  /** 原厂默认色的乘色值：与涂装同一套防洗白加深 + colorScale 补偿 */
  _factoryColor(target) {
    const cfg = MODEL_PAINT_3D[this.modelId];
    if (!cfg?.factoryHex) return null;
    target.setHex(cfg.factoryHex);
    const hsl = {};
    target.getHSL(hsl);
    target.setHSL(hsl.h, Math.min(1, hsl.s * 1.2 + 0.05), hsl.l * 0.78);
    if (cfg.colorScale && cfg.colorScale !== 1) target.multiplyScalar(cfg.colorScale);
    return target;
  }

  _applySkinVisibility(skin) {
    // 皮肤可隐藏覆盖层网格（如 AE86 碳纤机盖盖住下方烘焙了人物的机盖面）
    const hide = new Set(skin?.hideMaterials || []);
    this.carRoot?.traverse((obj) => {
      if (!obj.isMesh) return;
      const names = (Array.isArray(obj.material) ? obj.material : [obj.material]).map((m) => m?.name);
      if (names.some((n) => hide.has(n))) { obj.visible = false; obj.userData.nwSkinHidden = true; }
      else if (obj.userData.nwSkinHidden) { obj.visible = true; obj.userData.nwSkinHidden = false; }
    });
  }

  _applySkinDecal(skin) {
    // 投影贴花面片：机盖等 UV 平铺/无展开的曲面无法烘焙贴图，
    // 用贴合表面高度曲线的透明面片承载图案（AE86 机盖动漫人物）
    if (this._decalMesh) this._decalMesh.visible = false;
    if (!skin?.decal || !this.carRoot) return;
    if (!this._decalMesh || this._decalSkinId !== skin.id) {
      const d = skin.decal;
      const segX = 32, segZ = 24;
      const geo = new THREE.PlaneGeometry(1, 1, segX, segZ);
      const pos = geo.attributes.position;
      const yAt = (x) => {
        const pr = d.profile;
        if (x <= pr[0][0]) return pr[0][1];
        for (let i = 1; i < pr.length; i++) {
          if (x <= pr[i][0]) {
            const [x0, y0] = pr[i - 1], [x1, y1] = pr[i];
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
          }
        }
        return pr[pr.length - 1][1];
      };
      // 逐顶点射线采样真实车体表面贴合（旧版 profile+crown+6mm 间隙最高约 18mm，
      // 拉近看明显浮空）。采样后只留 1.2mm 间隙，靠 polygonOffset 防 z-fighting。
      const GAP = 0.0012;
      const targets = [];
      this.carRoot.traverse((obj) => { if (obj.isMesh && obj.visible) targets.push(obj); });
      this.carRoot.updateMatrixWorld(true);
      const ray = new THREE.Raycaster();
      const down = new THREE.Vector3(0, -1, 0)
        .applyQuaternion(this.carRoot.getWorldQuaternion(new THREE.Quaternion()));
      const grid = [];
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + 0.5; // 0..1 沿车长（0=机盖后缘/挡风玻璃侧）
        const v = pos.getY(i) + 0.5; // 0..1 沿车宽
        const x = d.x[0] + u * (d.x[1] - d.x[0]);
        const z = d.z[0] + v * (d.z[1] - d.z[0]);
        let y = null;
        ray.set(this.carRoot.localToWorld(new THREE.Vector3(x, 2.5, z)), down);
        ray.far = 3;
        for (const hit of ray.intersectObjects(targets, false)) {
          const local = this.carRoot.worldToLocal(hit.point.clone());
          if (local.y > 0.55 && local.y < 1.15) { y = local.y; break; }
        }
        // 上限钳制：雨刮等凸起件采样会顶出尖刺，机盖面不会高于中心线 profile+8mm
        grid.push({ x, z, y: Math.min(y ?? yAt(x), yAt(x) + 0.008) });
      }
      // 3x3 平滑去采样尖刺（边缘翼子板骤降等），再贴回顶点
      const cols = segX + 1;
      const smooth = grid.map((p, i) => {
        const cx = i % cols, cy = Math.floor(i / cols);
        let sum = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx > segX || ny > segZ) continue;
          sum += grid[ny * cols + nx].y; n++;
        }
        // 以采样值为准、平滑只压尖刺：取两者较高者避免穿进机盖
        return Math.max(p.y, sum / n - 0.004);
      });
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, grid[i].x, smooth[i] + GAP, grid[i].z);
      }
      geo.computeVertexNormals();
      // UV：人物头朝挡风玻璃（x 小端），从车头看正立
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i));
      const tex = new THREE.TextureLoader().load(d.texture);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({
        map: tex, transparent: true, alphaTest: 0.02, roughness: 0.35, metalness: 0.05,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
        depthWrite: false, side: THREE.DoubleSide,
      });
      this._decalMesh = new THREE.Mesh(geo, mat);
      this._decalMesh.renderOrder = 3;
      this._decalSkinId = skin.id;
      this.carRoot.add(this._decalMesh);
    }
    if (this._decalMesh.parent !== this.carRoot) this.carRoot.add(this._decalMesh);
    this._decalMesh.visible = true;
  }

  _applyPaint(t = 0) {
    const cfg = MODEL_PAINT_3D[this.modelId];
    if (!cfg || !this.paintMaterials.length) return;
    const skin = (MODEL_SKINS[this.modelId] || []).find((s) => s.id === this.paintId);
    for (const mat of this.paintMaterials) setNeutralTone(mat, skin ? (cfg.skinFinish?.neutralTone || 0) : 0);
    this._applySkinVisibility(skin);
    this._applySkinDecal(skin);
    if (skin) {
      for (const mat of this.paintMaterials) {
        if (flowUniforms.has(mat)) setFlow(mat, false);
        restoreFactory(mat);
        if (hueUniforms.has(mat)) setHueShift(mat, 0, 1, 1);
        if (skin.materials.includes(mat.name)) {
          mat.map = loadSkinTexture(skin, mat.name);
          const sf = cfg.skinFinish || {};
          if (mat.color) mat.color.setHex(sf.color ?? 0xffffff);
          if (sf.metalness !== undefined && mat.metalness !== undefined) mat.metalness = sf.metalness;
          if (sf.roughness !== undefined && mat.roughness !== undefined) mat.roughness = sf.roughness;
          if (sf.envMapIntensity !== undefined && mat.envMapIntensity !== undefined) mat.envMapIntensity = sf.envMapIntensity;
          mat.needsUpdate = true;
        }
      }
      return;
    }
    // 非皮肤路径先恢复原厂贴图（皮肤 map 不残留到涂装/原厂）
    for (const mat of this.paintMaterials) {
      const snap = snapshotFactory(mat);
      if (mat.map !== snap.map) { mat.map = snap.map; mat.needsUpdate = true; }
    }
    if (this.paintId === 'factory') {
      const factoryColor = this._factoryColor(this._tmpColor);
      for (const mat of this.paintMaterials) {
        if (flowUniforms.has(mat)) setFlow(mat, false);
        restoreFactory(mat);
        if (hueUniforms.has(mat)) setHueShift(mat, 0, 1, 1);
        // 指定了原厂色的车：恢复快照后乘上原厂色（贴图拉花保留）
        if (factoryColor && mat.color) mat.color.copy(factoryColor);
      }
      return;
    }
    const def = PAINT_3D[this.paintId];
    if (this.paintId === 'flow-light') {
      // 流光：恢复原厂贴图/明暗作底，shader 渐变色带沿车身流动
      for (const mat of this.paintMaterials) {
        restoreFactory(mat);
        if (hueUniforms.has(mat)) setHueShift(mat, 0, 1, 1);
        if (mat.color) mat.color.setHex(0xffffff);
        const fin = cfg.finish || {};
        if (mat.roughness !== undefined) mat.roughness = fin.roughness ?? 0.32;
        if (mat.envMapIntensity !== undefined) mat.envMapIntensity = Math.min(fin.envMapIntensity ?? 0.5, 0.28);
        setFlow(mat, true);
      }
      return;
    }
    for (const mat of this.paintMaterials) {
      if (flowUniforms.has(mat)) setFlow(mat, false);
    }
    if (cfg.mode === 'hue-shift') {
      const params = this._hueParamsAt(t);
      for (const mat of this.paintMaterials) {
        restoreFactory(mat); // 贴图/原色完整保留，只旋色相
        if (params) setHueShift(mat, params.shift, params.satScale, params.lightScale);
        const fin = cfg.finish || {};
        if (mat.roughness !== undefined && fin.roughness !== undefined) mat.roughness = fin.roughness;
        if (mat.envMapIntensity !== undefined && fin.envMapIntensity !== undefined) {
          mat.envMapIntensity = fin.envMapIntensity;
        }
      }
      return;
    }
    const color = this._paintColorAt(t, this._tmpColor);
    for (const mat of this.paintMaterials) {
      const snap = snapshotFactory(mat);
      // 黑色车身贴图乘色染不动（RX-7/Czinger）：涂装摘贴图纯色上漆，
      // 上方非皮肤路径已先恢复原厂贴图，切回原厂/流光自动带回
      if (cfg.stripMap && mat.map) { mat.map = null; mat.needsUpdate = true; }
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
        if (def?.sheenHex) mat.sheenColor.setHex(def.sheenHex);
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
    if (this.paintId === 'flow-light') {
      const origin = this.carRoot?.getWorldPosition(this._flowOrigin || (this._flowOrigin = new THREE.Vector3()));
      for (const mat of this.paintMaterials) {
        const u = flowUniforms.get(mat);
        if (u) {
          u.uFlowTime.value = t;
          if (origin) u.uFlowOrigin.value.copy(origin);
        }
      }
    }
    const paintDef = PAINT_3D[this.paintId];
    if (paintDef?.animated && paintDef.animated !== 'flow' && this.paintMaterials.length) {
      if (MODEL_PAINT_3D[this.modelId]?.mode === 'hue-shift') {
        const params = this._hueParamsAt(t);
        if (params) {
          for (const mat of this.paintMaterials) {
            setHueShift(mat, params.shift, params.satScale, params.lightScale);
          }
        }
      } else {
        const color = this._paintColorAt(t, this._tmpColor);
        for (const mat of this.paintMaterials) {
          if (mat.color) mat.color.copy(color);
        }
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
