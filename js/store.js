/**
 * store.js — localStorage 本地存档、四阶稀有度、50 关双轨解锁经济系统与向后兼容迁移
 *
 * 双轨解锁规范：
 *   1. 稀有度（rarity）：common（普通）| rare（稀有）| epic（史诗）| legendary（传奇）
 *   2. 关卡里程碑（unlockStage）：0 表示初始/无门槛，>0 表示需已通关对应锦标赛关卡（1~50）
 *   3. 氮气能量点（cost）：达成里程碑后消耗对应能量点（⚡ EP）永久解锁并装车
 */

const KEY = 'nitroword.v1.profile';
export const SCHEMA_VERSION = 3;

export const RARITIES = {
  common:    { id: 'common',    label: '普通', en: 'COMMON',    color: '#94a3b8', bg: 'rgba(148,163,184,0.14)' },
  rare:      { id: 'rare',      label: '稀有', en: 'RARE',      color: '#38bdf8', bg: 'rgba(56,189,248,0.15)' },
  epic:      { id: 'epic',      label: '史诗', en: 'EPIC',      color: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
  legendary: { id: 'legendary', label: '传奇', en: 'LEGENDARY', color: '#ffd54a', bg: 'rgba(255,213,74,0.16)' },
};

/* ------------------------------------------------------------------ */
/* 40 款车（全部真实车型 + 3D 模型；替换原 2D/虚构槽位时保留槽位解锁
   关卡与 EP 价格，第二批 Fenomeno/Tourbillon/F1/Huayra 替换最后 4 个
   虚构槽位，Ferrari F80 为新增第 27 款） */
/* ------------------------------------------------------------------ */

export const TOTAL_STAGES = 80;

export const CARS = [
  {
    id: 'hw-twinflame',
    name: '福特野马 GT',
    en: 'Ford Mustang GT',
    rarity: 'common',
    unlockStage: 0,
    cost: 0,
    palette: ['#ff7a18', '#1b6fff'],
    desc: '初始座驾 · 2005 款 4.6L V8 · 复古肌肉线条与三圆尾灯',
    has3D: true,
  },
  {
    id: 'hw-boneshaker',
    name: '道奇挑战者 Demon',
    en: 'Dodge Challenger Demon',
    rarity: 'common',
    unlockStage: 5,
    cost: 200,
    palette: ['#d8d8dc', '#e63946'],
    desc: '6.2L 机械增压 HEMI V8 · 840 马力直线加速怪兽 · 宽体轮眉',
    has3D: true,
  },
  {
    id: 'us-muscle-pickup',
    name: '福特 F-150 Raptor',
    en: 'Ford F-150 Raptor',
    rarity: 'common',
    unlockStage: 8,
    cost: 280,
    palette: ['#ef4444', '#f8fafc'],
    desc: '3.5L 双涡轮 EcoBoost V6 · 沙漠越野猛禽 · FOX 减震与全地形胎',
    has3D: true,
  },
  {
    id: 'tesla-cybertruck',
    name: '特斯拉 Cybertruck',
    en: 'Tesla Cybertruck',
    rarity: 'rare',
    unlockStage: 10,
    cost: 360,
    palette: ['#cbd5e1', '#38bdf8'],
    has3D: true,
    desc: '赛博不锈钢外骨骼纯电皮卡 · 极致几何折面车身 · 贯穿式冰刃 LED 灯带',
  },
  {
    id: 'jdm-popup',
    name: '马自达 Furai',
    en: 'Mazda Furai',
    rarity: 'epic',
    unlockStage: 12,
    cost: 380,
    palette: ['#f8fafc', '#dc2626'],
    desc: '马自达转子概念赛车 · 三转子引擎 · 长尾流线车身',
    has3D: true,
  },
  {
    id: 'gt-porsche',
    name: '保时捷 918 Spyder Asphalt Edition',
    en: 'Porsche 918 Spyder Asphalt Edition',
    rarity: 'legendary',
    unlockStage: 15,
    cost: 450,
    palette: ['#334155', '#38bdf8'],
    desc: '保时捷 918 Spyder Asphalt Edition · 4.6L V8 混动',
    has3D: true,
  },
  {
    id: 'asphalt-ferrari',
    name: '法拉利 LaFerrari',
    en: 'Ferrari LaFerrari',
    rarity: 'legendary',
    unlockStage: 16,
    cost: 500,
    palette: ['#f8fafc', '#dc2626'],
    desc: '法拉利 LaFerrari · 6.3L V12 混动 · 三大神车之一',
    has3D: true,
  },
  {
    id: 'armor-offroad',
    name: '阿波罗 EVO',
    en: 'Apollo EVO',
    rarity: 'legendary',
    unlockStage: 18,
    cost: 520,
    palette: ['#f8fafc', '#111827'],
    desc: 'Apollo Project EVO · 6.3L 自吸 V12 · 夸张空气动力学',
    has3D: true,
  },
  {
    id: 'jdm-gtr',
    name: 'Nilu27',
    en: 'Nilu27 NILU',
    rarity: 'legendary',
    unlockStage: 22,
    cost: 580,
    palette: ['#f8fafc', '#dc2626'],
    desc: 'Nilu27 · 6.5L 自吸 V12 手动挡 · 极致机械感',
    has3D: true,
  },
  {
    id: 'asphalt-mclaren',
    name: '迈凯伦 W1',
    en: 'McLaren W1',
    rarity: 'legendary',
    unlockStage: 24,
    cost: 720,
    palette: ['#f97316', '#111827'],
    desc: '迈凯伦 W1 · 4.0L 双涡轮 V8 混动 · P1 继任者',
    has3D: true,
  },
  {
    id: 'retro-lemans',
    name: '福特 GT',
    en: 'Ford GT',
    rarity: 'epic',
    unlockStage: 26,
    cost: 760,
    palette: ['#1d4ed8', '#f8fafc'],
    desc: '2017 福特 GT · 3.5L 双涡轮 V6 · 勒芒冠军血统',
    has3D: true,
  },
  {
    id: 'gt-hyper',
    name: 'De Tomaso P72',
    en: 'De Tomaso P72',
    rarity: 'legendary',
    unlockStage: 30,
    cost: 880,
    palette: ['#dc2626', '#facc15'],
    desc: 'De Tomaso P72 · 5.0L 机械增压 V8 · 复古手工超跑',
    has3D: true,
  },
  {
    id: 'asphalt-lambo',
    name: '兰博基尼 Fenomeno',
    en: 'Lamborghini Fenomeno',
    rarity: 'legendary',
    unlockStage: 32,
    cost: 920,
    palette: ['#facc15', '#111827'],
    desc: '6.5L V12 混动 · 全球限量 29 台 · 宣称极速 >350 km/h',
    has3D: true,
  },
  {
    id: 'future-maglev',
    name: '标致 Inception 概念车',
    en: 'Peugeot Inception',
    rarity: 'epic',
    unlockStage: 34,
    cost: 960,
    palette: ['#cbd5e1', '#38bdf8'],
    desc: '标致纯电概念车 · 光轨座舱 · 双电机四驱',
    has3D: true,
  },
  {
    id: 'hw-cyber',
    name: '法拉利 FXX K',
    en: 'Ferrari FXX K',
    rarity: 'legendary',
    unlockStage: 38,
    cost: 1020,
    palette: ['#dc2626', '#111827'],
    desc: '法拉利 FXX K 真车版 · 6.3L V12 混动赛道版',
    has3D: true,
  },
  {
    id: 'nio-ep9',
    name: '蔚来 EP9',
    en: 'NIO EP9',
    rarity: 'legendary',
    unlockStage: 40,
    cost: 1280,
    palette: ['#3b67c4', '#1e222b'],
    has3D: true,
    desc: '纽北纯电传奇超跑 · LMP 极低宽体水滴座舱 · 悬浮多连杆可调大尾翼',
  },
  {
    id: 'asphalt-bugatti',
    name: '布加迪 Tourbillon',
    en: 'Bugatti Tourbillon',
    rarity: 'legendary',
    unlockStage: 42,
    cost: 1350,
    palette: ['#a5d8e6', '#0f2a3d'],
    desc: '8.3L 自然吸气 V16 混动 · 陀飞轮仪表 · 宣称极速 445 km/h',
    has3D: true,
  },
  {
    id: 'f1-apex',
    name: '迈凯伦 F1',
    en: 'McLaren F1',
    rarity: 'legendary',
    unlockStage: 45,
    cost: 1400,
    palette: ['#f1f5f9', '#111827'],
    desc: '6.1L BMW V12 · 中央驾驶座 · 实测极速 386 km/h',
    has3D: true,
  },
  {
    id: 'twin-jet-racer',
    name: '柯尼塞格 Jesko Sadair\'s Spear',
    en: 'Koenigsegg Jesko Sadair\'s Spear',
    rarity: 'legendary',
    unlockStage: 48,
    cost: 1620,
    palette: ['#92400e', '#f8fafc'],
    desc: 'Jesko Sadair\'s Spear · 5.0L 双涡轮 V8 · 极速约 480 km/h',
    has3D: true,
  },
  {
    id: 'asphalt-jesko',
    name: 'Devel Sixteen',
    en: 'Devel Sixteen',
    rarity: 'legendary',
    unlockStage: 50,
    cost: 1750,
    palette: ['#f8fafc', '#111827'],
    desc: 'Devel Sixteen · 12.3L 四涡轮 V16 · 宣称极速 560',
    has3D: true,
  },
  {
    id: 'pagani-zonda-r',
    name: '帕加尼 Zonda R',
    en: 'Pagani Zonda R',
    rarity: 'legendary',
    unlockStage: 46,
    cost: 1680,
    palette: ['#181b22', '#d4a024'],
    has3D: true,
    desc: '全裸碳纤维赛道猛兽 · 车顶潜望进气道 · 高耸碳纤大尾翼与锻造金轮',
  },
  {
    id: 'koenigsegg-jesko-attack',
    name: '柯尼塞格 Jesko Attack',
    en: 'Koenigsegg Jesko Attack',
    rarity: 'legendary',
    unlockStage: 47,
    cost: 1720,
    palette: ['#f1f5f9', '#4ade80'],
    has3D: true,
    desc: '终极下压力赛道幽灵 · 顶置天鹅颈回旋镖大尾翼 · 珍珠白清漆配荧光绿卡钳',
  },
  {
    id: 'lego-ferrari-fxxk',
    name: '乐高法拉利 FXX K',
    en: 'LEGO Technic FXX K',
    rarity: 'legendary',
    unlockStage: 49,
    cost: 1780,
    palette: ['#dc2626', '#18181b'],
    has3D: true,
    desc: '乐高机械组 42212 联名典藏 · 积木孔梁雕塑车身 · 红黑双色分体空气套件',
  },
  {
    id: 'lego-mclaren-senna-gtr',
    name: '乐高迈凯伦塞纳 GTR',
    en: 'LEGO Technic Senna GTR',
    rarity: 'legendary',
    unlockStage: 48,
    cost: 1760,
    palette: ['#0284c7', '#facc15'],
    has3D: true,
    desc: '乐高机械组 42123 联名典藏 · 蓝黄竞速拉花与机械孔梁 · 高耸一体赛道尾翼',
  },
  {
    id: 'asphalt-lykan',
    name: '莱肯 Lykan HyperSport Neon Edition',
    en: 'Lykan HyperSport Neon Edition',
    rarity: 'legendary',
    unlockStage: 49,
    cost: 1820,
    palette: ['#ef4444', '#38bdf8'],
    desc: 'W Motors 莱肯 · 黑蓝霓虹 Neon Edition · 钻石切割棱角 · 3.7L 双涡轮平六',
    has3D: true,
  },
  {
    id: 'hw-dragon',
    name: '帕加尼 Huayra R Evo Roadster',
    en: 'Pagani Huayra R Evo Roadster',
    rarity: 'legendary',
    unlockStage: 50,
    cost: 1880,
    palette: ['#f8fafc', '#d4af37'],
    has3D: true,
    desc: '50 关殿堂款 · 6.0L V12 赛道敞篷 · 宣称极速 350 km/h',
  },
  {
    id: 'ferrari-f80',
    name: '法拉利 F80',
    en: 'Ferrari F80',
    rarity: 'legendary',
    unlockStage: 50,
    cost: 1950,
    palette: ['#dc2626', '#111827'],
    has3D: true,
    desc: '3.0L 双涡轮 V6 混动 · LaFerrari 继任者 · 宣称极速 350 km/h',
  },
  {
    id: 'toyota-ae86',
    name: '丰田 AE86 Sprinter Trueno',
    en: 'Toyota AE86 Sprinter Trueno',
    rarity: 'common',
    unlockStage: 3,
    cost: 180,
    palette: ['#f8fafc', '#111827'],
    has3D: true,
    desc: 'Project D 熊猫配色 · 1.6L 自吸直四 4A-GE · 藤原豆腐店',
  },
  {
    id: 'vw-idr',
    name: '大众 ID.R',
    en: 'Volkswagen ID.R',
    rarity: 'epic',
    unlockStage: 26,
    cost: 860,
    palette: ['#2563eb', '#f8fafc'],
    has3D: true,
    desc: '双电机纯电爬山赛车 · 派克峰纪录车 · 极速 270 齿比限制',
  },
  {
    id: 'mercedes-silver-lightning',
    name: '奔驰 Silver Lightning',
    en: 'Mercedes-Benz Silver Lightning',
    rarity: 'epic',
    unlockStage: 28,
    cost: 900,
    palette: ['#cbd5e1', '#f97316'],
    has3D: true,
    desc: '2011 概念车 · 环形全向轮 · 纯电 · 极速为游戏估计',
  },
  {
    id: 'vencer-sarthe',
    name: 'Vencer Sarthe',
    en: 'Vencer Sarthe',
    rarity: 'epic',
    unlockStage: 30,
    cost: 980,
    palette: ['#7dd3fc', '#111827'],
    has3D: true,
    desc: '荷兰超跑 · 6.3L 机械增压 V8 · 宣称极速 338 km/h',
  },
  {
    id: 'lamborghini-temerario',
    name: '兰博基尼 Temerario',
    en: 'Lamborghini Temerario',
    rarity: 'epic',
    unlockStage: 34,
    cost: 1080,
    palette: ['#84cc16', '#111827'],
    has3D: true,
    desc: '4.0L 双涡轮 V8 混动 · Huracán 继任者 · 宣称极速 343 km/h',
  },
  {
    id: 'byd-yangwang-u9',
    name: '仰望 U9',
    en: 'BYD Yangwang U9',
    rarity: 'epic',
    unlockStage: 36,
    cost: 1150,
    palette: ['#a5b4fc', '#111827'],
    has3D: true,
    desc: '四电机纯电 · 1306 马力 · 实测极速 309 km/h · 能跳舞的超跑',
  },
  {
    id: 'lamborghini-temerario-gt3',
    name: '兰博基尼 Temerario GT3',
    en: 'Lamborghini Temerario GT3',
    rarity: 'epic',
    unlockStage: 38,
    cost: 1200,
    palette: ['#f8fafc', '#16a34a'],
    has3D: true,
    desc: 'GT3 赛车 · 4.0L 双涡轮 V8 · 意式绿白红拉花 · 极速为 BoP 估计',
  },
  {
    id: 'lamborghini-countach-lpi',
    name: '兰博基尼 Countach LPI 800-4',
    en: 'Lamborghini Countach LPI 800-4',
    rarity: 'legendary',
    unlockStage: 42,
    cost: 1400,
    palette: ['#f8fafc', '#111827'],
    has3D: true,
    desc: '6.5L 自吸 V12 轻混 · Countach 致敬款 · 宣称极速 355 km/h',
  },
  {
    id: 'apollo-ie',
    name: '阿波罗 IE',
    en: 'Apollo Intensa Emozione',
    rarity: 'legendary',
    unlockStage: 44,
    cost: 1500,
    palette: ['#dc2626', '#111827'],
    has3D: true,
    desc: '6.3L 自吸 V12 · 红黑金拉花 · 宣称极速 335 km/h',
  },
  {
    id: 'pininfarina-battista',
    name: '宾尼法利纳 Battista',
    en: 'Pininfarina Battista',
    rarity: 'legendary',
    unlockStage: 46,
    cost: 1600,
    palette: ['#f8fafc', '#111827'],
    has3D: true,
    desc: '四电机纯电 1900 马力 · 极速 350 km/h 限速',
  },
  {
    id: 'nissan-gtr-r35',
    name: '日产 GT-R R35',
    en: 'Nissan GT-R R35',
    rarity: 'rare',
    unlockStage: 14,
    cost: 420,
    palette: ['#e2e8f0', '#111827'],
    has3D: true,
    desc: '3.8L 双涡轮 V6 · 东瀛战神 · 宣称极速 315 km/h',
  },
  {
    id: 'ferrari-499p',
    name: '法拉利 499P',
    en: 'Ferrari 499P',
    rarity: 'legendary',
    unlockStage: 48,
    cost: 1700,
    palette: ['#dc2626', '#facc15'],
    has3D: true,
    desc: '勒芒 Hypercar · 3.0L 双涡轮 V6 混动 · 极速为 BoP 估计',
  },
  {
    id: 'rimac-nevera-r',
    name: 'Rimac Nevera R',
    en: 'Rimac Nevera R',
    rarity: 'legendary',
    unlockStage: 50,
    cost: 1980,
    palette: ['#334155', '#38bdf8'],
    has3D: true,
    desc: '四电机纯电 2078 马力 · 宣称极速 431 km/h',
  },
  {
    id: 'ford-mustang-rtr',
    name: '福特野马 RTR Spec 5-FD',
    en: 'Ford Mustang RTR Spec 5-FD',
    rarity: 'epic',
    unlockStage: 20,
    cost: 640,
    palette: ['#1f2937', '#f59e0b'],
    has3D: true,
    desc: '漂移赛车 · 5.0L 机械增压 V8 · 纯色/RTR拉花双皮肤',
  },
  {
    id: 'mazda-rx7', name: '马自达 RX-7 Spirit R', en: 'Mazda RX-7 Spirit R', rarity: 'rare', unlockStage: 8, cost: 300,
    palette: ['#f8fafc', '#111827'], has3D: true, desc: '1.3L 双转子涡轮 · Spirit R 末代限定 · 极速 250 km/h',
  },
  {
    id: 'nissan-r34', name: '日产 Skyline GT-R R34', en: 'Nissan Skyline GT-R R34', rarity: 'rare', unlockStage: 12, cost: 400,
    palette: ['#2563eb', '#111827'], has3D: true, desc: '2.6L 双涡轮直六 RB26 · 东瀛战神初代传奇 · 极速 265 km/h',
  },
  {
    id: 'mercedes-g63', name: '奔驰 G63 AMG', en: 'Mercedes-AMG G 63', rarity: 'rare', unlockStage: 16, cost: 480,
    palette: ['#111827', '#cbd5e1'], has3D: true, desc: '4.0L 双涡轮 V8 · 方盒子越野猛兽 · 极速 220 km/h',
  },
  {
    id: 'porsche-911-gt3rs', name: '保时捷 911 GT3 RS', en: 'Porsche 911 GT3 RS', rarity: 'epic', unlockStage: 24, cost: 780,
    palette: ['#f8fafc', '#dc2626'], has3D: true, desc: '4.0L 自吸水平对置六缸 · 991.1 GT3 RS · 极速 312 km/h',
  },
  {
    id: 'ferrari-sf90', name: '法拉利 SF90 Stradale', en: 'Ferrari SF90 Stradale', rarity: 'legendary', unlockStage: 44, cost: 1520,
    palette: ['#dc2626', '#111827'], has3D: true, desc: '4.0L 双涡轮 V8 混动 1000 马力 · 宣称极速 340 km/h',
  },
  {
    id: 'lamborghini-revuelto', name: '兰博基尼 Revuelto', en: 'Lamborghini Revuelto', rarity: 'legendary', unlockStage: 45, cost: 1580,
    palette: ['#f97316', '#111827'], has3D: true, desc: '6.5L 自吸 V12 混动 1015 马力 · 宣称极速 350 km/h',
  },
  {
    id: 'czinger-21c', name: 'Czinger 21C', en: 'Czinger 21C', rarity: 'legendary', unlockStage: 47, cost: 1680,
    palette: ['#cbd5e1', '#111827'], has3D: true, desc: '2.88L 双涡轮 V8 混动 · 3D 打印超跑 · 宣称极速 408 km/h',
  },
  {
    id: 'rimac-nevera', name: 'Rimac Nevera', en: 'Rimac Nevera', rarity: 'legendary', unlockStage: 48, cost: 1750,
    palette: ['#334155', '#38bdf8'], has3D: true, desc: '四电机纯电 1914 马力 · 宣称极速 412 km/h',
  },
  {
    id: 'bugatti-bolide', name: '布加迪 Bolide', en: 'Bugatti Bolide', rarity: 'legendary', unlockStage: 49, cost: 1850,
    palette: ['#2563eb', '#111827'], has3D: true, desc: '8.0L W16 赛道猛兽 · 极速 400+ km/h',
  },
  {
    id: 'ssc-tuatara', name: 'SSC Tuatara', en: 'SSC Tuatara', rarity: 'legendary', unlockStage: 50, cost: 1950,
    palette: ['#f8fafc', '#dc2626'], has3D: true, desc: '5.9L 双涡轮 V8 · 宣称极速 474 km/h',
  },
  { id: 'aspark-owl', name: 'Aspark Owl', en: 'Aspark Owl', rarity: 'legendary', unlockStage: 46, cost: 1650, palette: ['#38bdf8', '#111827'], has3D: true, desc: '四电机纯电 · 宣称极速 413 km/h' },
  { id: 'ferrari-daytona-sp3', name: '法拉利 Daytona SP3', en: '法拉利 Daytona SP3', rarity: 'legendary', unlockStage: 45, cost: 1580, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.5L 自吸 V12 · 极速 340+ km/h' },
  { id: 'minecraft-minecart', name: '我的世界矿车', en: '我的世界矿车', rarity: 'common', unlockStage: 1, cost: 60, palette: ['#38bdf8', '#111827'], has3D: true, desc: '方块世界矿车 · 游戏内极速 28.8 km/h' },
  { id: 'benz-patent-motorwagen', name: '奔驰1号', en: '奔驰1号', rarity: 'common', unlockStage: 2, cost: 80, palette: ['#38bdf8', '#111827'], has3D: true, desc: '1886 世界第一辆汽车 · 极速约 16 km/h' },
  { id: 'hongqi-s9', name: '红旗 S9', en: '红旗 S9', rarity: 'legendary', unlockStage: 44, cost: 1520, palette: ['#38bdf8', '#111827'], has3D: true, desc: 'V8 混动 · 宣称极速 400 km/h' },
  { id: 'aston-valkyrie-amr-pro', name: '阿斯顿马丁 Valkyrie AMR Pro', en: '阿斯顿马丁 Valkyrie AMR Pro', rarity: 'legendary', unlockStage: 47, cost: 1680, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.5L 自吸 V12 赛道版 · 宣称极速约 362 km/h' },
  { id: 'lotus-evija', name: '路特斯 Evija', en: '路特斯 Evija', rarity: 'legendary', unlockStage: 46, cost: 1650, palette: ['#38bdf8', '#111827'], has3D: true, desc: '四电机纯电 · 限速 350 km/h' },
  { id: 'lotus-evija-x', name: '路特斯 Evija X', en: '路特斯 Evija X', rarity: 'legendary', unlockStage: 47, cost: 1680, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电赛道版 · 估计极速约 350 km/h' },
  { id: 'lotus-e-r9', name: '路特斯 E-R9', en: '路特斯 E-R9', rarity: 'epic', unlockStage: 38, cost: 1100, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电勒芒概念车 · 估计极速约 360 km/h' },
  { id: 'lamborghini-scv12', name: '兰博基尼 Essenza SCV12', en: '兰博基尼 Essenza SCV12', rarity: 'legendary', unlockStage: 44, cost: 1520, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.5L 自吸 V12 赛道版 · 估计极速约 330 km/h' },
  { id: 'tushek-aeon-e', name: 'Tushek Aeon E', en: 'Tushek Aeon E', rarity: 'legendary', unlockStage: 49, cost: 1850, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电 · 宣称极速 450 km/h' },
  { id: 'tushek-aeon-r', name: 'Tushek Aeon R', en: 'Tushek Aeon R', rarity: 'legendary', unlockStage: 49, cost: 1850, palette: ['#38bdf8', '#111827'], has3D: true, desc: '燃油版 · 狂野飙车内极速 450 km/h' },
  { id: 'koenigsegg-jesko-absolut', name: '科尼塞格 Jesko Absolut', en: '科尼塞格 Jesko Absolut', rarity: 'legendary', unlockStage: 50, cost: 1980, palette: ['#38bdf8', '#111827'], has3D: true, desc: '5.0L 双涡轮 V8 · 模拟宣称极速约 531 km/h' },
  { id: 'mclaren-senna', name: '迈凯伦 Senna', en: '迈凯伦 Senna', rarity: 'legendary', unlockStage: 43, cost: 1450, palette: ['#38bdf8', '#111827'], has3D: true, desc: '4.0L 双涡轮 V8 · 极速 340 km/h' },
  { id: 'mclaren-senna-gtr', name: '迈凯伦 Senna GTR', en: '迈凯伦 Senna GTR', rarity: 'legendary', unlockStage: 43, cost: 1450, palette: ['#38bdf8', '#111827'], has3D: true, desc: '赛道版 · 估计极速约 313 km/h' },
  { id: 'porsche-mission-r', name: '保时捷 Mission R', en: '保时捷 Mission R', rarity: 'epic', unlockStage: 36, cost: 1000, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电赛车概念 · 极速 300+ km/h' },
  { id: 'toyota-gr-gt', name: '丰田 GR GT', en: '丰田 GR GT', rarity: 'epic', unlockStage: 40, cost: 1200, palette: ['#38bdf8', '#111827'], has3D: true, desc: 'GR GT 原型 · 目标极速 320+ km/h' },
  { id: 'hennessey-venom-f5', name: 'Hennessey Venom F5', en: 'Hennessey Venom F5', rarity: 'legendary', unlockStage: 50, cost: 1950, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.6L 双涡轮 V8 · 目标宣称极速 500 km/h' },
  { id: 'hennessey-venom-f5-revolution', name: 'Hennessey Venom F5 Revolution', en: 'Hennessey Venom F5 Revolution', rarity: 'legendary', unlockStage: 48, cost: 1750, palette: ['#38bdf8', '#111827'], has3D: true, desc: '赛道版 · 极速约 402 km/h' },
  { id: 'vanda-dendrobium', name: 'Vanda Electrics Dendrobium', en: 'Vanda Electrics Dendrobium', rarity: 'epic', unlockStage: 34, cost: 920, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电 · 目标极速 320+ km/h' },
  { id: 'koenigsegg-chimera', name: '科尼塞格 Chimera', en: '科尼塞格 Chimera', rarity: 'legendary', unlockStage: 48, cost: 1750, palette: ['#38bdf8', '#111827'], has3D: true, desc: 'Jesko+CC850 合体 · 估计极速约 447 km/h' },
  { id: 'arash-imperium', name: 'Arash Imperium', en: 'Arash Imperium', rarity: 'legendary', unlockStage: 50, cost: 1980, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电概念 · 狂野飙车内极速 520 km/h' },
  { id: 'raesr-tartarus', name: 'Raesr Tartarus', en: 'Raesr Tartarus', rarity: 'legendary', unlockStage: 50, cost: 1980, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电概念 · 极速 530 km/h' },
  { id: 'maserati-mc12', name: '玛莎拉蒂 MC12', en: '玛莎拉蒂 MC12', rarity: 'legendary', unlockStage: 42, cost: 1380, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.0L 自吸 V12 · 极速 330 km/h' },
  { id: 'maserati-mc20', name: '玛莎拉蒂 MC20', en: '玛莎拉蒂 MC20', rarity: 'epic', unlockStage: 32, cost: 860, palette: ['#38bdf8', '#111827'], has3D: true, desc: '3.0L 双涡轮 V6 · 极速 325+ km/h' },
  { id: 'mcmurtry-speirling', name: 'McMurtry Spéirling', en: 'McMurtry Spéirling', rarity: 'epic', unlockStage: 30, cost: 780, palette: ['#38bdf8', '#111827'], has3D: true, desc: '风扇纯电赛车 · 极速 306 km/h' },
  { id: 'mercedes-amg-one', name: '奔驰 AMG One', en: '奔驰 AMG One', rarity: 'legendary', unlockStage: 45, cost: 1580, palette: ['#38bdf8', '#111827'], has3D: true, desc: 'F1 混动系统 · 极速 352 km/h' },
  { id: 'genty-akylone', name: 'Genty Akylone', en: 'Genty Akylone', rarity: 'legendary', unlockStage: 42, cost: 1380, palette: ['#38bdf8', '#111827'], has3D: true, desc: '4.8L 双涡轮 V8 · 宣称极速 354 km/h' },
  { id: 'lamborghini-sesto-elemento', name: '兰博基尼 Sesto Elemento', en: '兰博基尼 Sesto Elemento', rarity: 'legendary', unlockStage: 42, cost: 1380, palette: ['#38bdf8', '#111827'], has3D: true, desc: '5.2L 自吸 V10 碳纤 · 估计极速约 350 km/h' },
  { id: 'bentley-continental-gt3', name: '宾利 Continental GT3', en: '宾利 Continental GT3', rarity: 'epic', unlockStage: 28, cost: 700, palette: ['#38bdf8', '#111827'], has3D: true, desc: '4.0L 双涡轮 V8 GT3 · 估计极速约 295 km/h' },
  { id: 'toyota-gr-super-sport', name: '丰田 GR Super Sport Concept', en: '丰田 GR Super Sport Concept', rarity: 'legendary', unlockStage: 43, cost: 1450, palette: ['#38bdf8', '#111827'], has3D: true, desc: '勒芒混动概念 · 估计极速 330+ km/h' },
  { id: 'koenigsegg-cc850', name: '科尼塞格 CC850', en: '科尼塞格 CC850', rarity: 'legendary', unlockStage: 49, cost: 1850, palette: ['#38bdf8', '#111827'], has3D: true, desc: '5.0L 双涡轮 V8 · 估计极速约 450 km/h' },
  { id: 'dodge-tomahawk-vision-gt', name: '道奇 Tomahawk Vision GT', en: '道奇 Tomahawk Vision GT', rarity: 'legendary', unlockStage: 47, cost: 1680, palette: ['#38bdf8', '#111827'], has3D: true, desc: '8.4L V10 混动 Vision GT · 宣称极速 402 km/h' },
  { id: 'pagani-utopia', name: '帕加尼 Utopia', en: '帕加尼 Utopia', rarity: 'legendary', unlockStage: 45, cost: 1580, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.0L 双涡轮 V12 · 估计极速 350 km/h' },
  { id: 'pagani-imola', name: '帕加尼 Imola', en: '帕加尼 Imola', rarity: 'legendary', unlockStage: 46, cost: 1650, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.0L 双涡轮 V12 赛道版 · 估计极速 357 km/h' },
  { id: 'pagani-huayra-codalunga', name: '帕加尼 Huayra Codalunga', en: '帕加尼 Huayra Codalunga', rarity: 'legendary', unlockStage: 47, cost: 1680, palette: ['#38bdf8', '#111827'], has3D: true, desc: '6.0L 双涡轮 V12 长尾版 · 估计极速 370 km/h' },
  { id: 'peugeot-9x8', name: '标致 9X8', en: '标致 9X8', rarity: 'epic', unlockStage: 38, cost: 1100, palette: ['#38bdf8', '#111827'], has3D: true, desc: '勒芒 Hypercar 混动 · 实测极速 339 km/h' },
  { id: 'mercedes-biome', name: '奔驰 Biome', en: '奔驰 Biome', rarity: 'epic', unlockStage: 34, cost: 920, palette: ['#38bdf8', '#111827'], has3D: true, desc: '生物概念车 · 估计极速 300 km/h' },
  { id: 'ferrari-f40', name: '法拉利 F40', en: '法拉利 F40', rarity: 'legendary', unlockStage: 42, cost: 1380, palette: ['#38bdf8', '#111827'], has3D: true, desc: '2.9L 双涡轮 V8 经典 · 宣称极速 324 km/h' },
  { id: 'ferrari-512s-modulo', name: '法拉利 512S Modulo', en: '法拉利 512S Modulo', rarity: 'legendary', unlockStage: 44, cost: 1520, palette: ['#38bdf8', '#111827'], has3D: true, desc: '5.0L V12 概念车 · 宣称极速 354 km/h' },
  { id: 'ferrari-j50', name: '法拉利 J50', en: '法拉利 J50', rarity: 'legendary', unlockStage: 42, cost: 1380, palette: ['#38bdf8', '#111827'], has3D: true, desc: '3.9L 双涡轮 V8 限量版 · 宣称极速 325 km/h' },
  { id: 'cadillac-cien', name: '凯迪拉克 Cien Concept', en: '凯迪拉克 Cien Concept', rarity: 'epic', unlockStage: 36, cost: 1000, palette: ['#38bdf8', '#111827'], has3D: true, desc: '7.5L V12 概念车 · 估计极速 349 km/h' },
  { id: 'tvr-cerbera-speed12', name: 'TVR Cerbera Speed 12', en: 'TVR Cerbera Speed 12', rarity: 'legendary', unlockStage: 45, cost: 1580, palette: ['#38bdf8', '#111827'], has3D: true, desc: '7.7L V12 怪兽 · 宣称极速 386 km/h' },
  { id: 'faraday-ff91', name: '法拉第未来 FF 91 2.0 Futurist Alliance', en: '法拉第未来 FF 91 2.0 Futurist Alliance', rarity: 'rare', unlockStage: 18, cost: 520, palette: ['#38bdf8', '#111827'], has3D: true, desc: '三电机纯电 · 宣称极速 250 km/h' },
  { id: 'faraday-ffzero1', name: '法拉第未来 FFZero1', en: '法拉第未来 FFZero1', rarity: 'epic', unlockStage: 36, cost: 1000, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电概念赛车 · 概念宣称极速 320 km/h' },
  { id: 'ginetta-g60', name: 'Ginetta G60', en: 'Ginetta G60', rarity: 'rare', unlockStage: 20, cost: 580, palette: ['#38bdf8', '#111827'], has3D: true, desc: '3.7L V6 轻量跑车 · 极速 266 km/h' },
  { id: 'brabham-bt62', name: 'Brabham BT62', en: 'Brabham BT62', rarity: 'epic', unlockStage: 36, cost: 1000, palette: ['#38bdf8', '#111827'], has3D: true, desc: '5.4L 自吸 V8 赛道版 · 极速约 322 km/h' },
  { id: 'italdesign-davinci', name: 'Italdesign DaVinci', en: 'Italdesign DaVinci', rarity: 'epic', unlockStage: 36, cost: 1000, palette: ['#38bdf8', '#111827'], has3D: true, desc: '纯电 GT 概念车 · 游戏估计极速 323 km/h' },
  { id: 'inferno-exotic-car', name: 'Inferno Automobili Inferno', en: 'Inferno Automobili Inferno', rarity: 'legendary', unlockStage: 46, cost: 1650, palette: ['#38bdf8', '#111827'], has3D: true, desc: '双涡轮 V8 · 宣称极速 395 km/h' },
];

/* ------------------------------------------------------------------ */
/* 4 大改装分类（12 涂装 / 10 尾翼 / 10 轮毂 / 10 尾焰 = 42 款套件）   */
/* ------------------------------------------------------------------ */

export const PARTS = {
  paint: [
    { id: 'factory',       name: '原厂涂装',   color: 'linear-gradient(135deg,#e2e8f0,#64748b,#1e293b)', rarity: 'common', unlockStage: 0, cost: 0 },
    { id: 'flame-orange',    name: '烈焰金属橙', color: '#ff7a18', rarity: 'common',    unlockStage: 0,  cost: 0 },
    { id: 'crimson-rossa',   name: '赛道炽焰红', color: '#dc2626', rarity: 'common',    unlockStage: 2,  cost: 100 },
    { id: 'gulf-blue',       name: '海湾竞速蓝', color: '#1b6fff', rarity: 'rare',      unlockStage: 6,  cost: 240 },
    { id: 'nio-blue',        name: '蔚来宝石蓝', color: '#3b67c4', rarity: 'rare',      unlockStage: 10, cost: 280 },
    { id: 'neon-green',      name: '赛道荧光绿', color: '#84cc16', rarity: 'rare',      unlockStage: 11, cost: 300 },
    { id: 'pearl-white',     name: '冠军珍珠白', color: '#e2e8f0', rarity: 'rare',      unlockStage: 16, cost: 380 },
    { id: 'midnight-purple', name: '午夜电光紫', color: '#9b4dff', rarity: 'epic',      unlockStage: 20, cost: 520 },
    { id: 'black-gold',      name: '暗夜鎏黑金', color: '#d4af37', rarity: 'epic',      unlockStage: 25, cost: 600 },
    { id: 'cyber-teal',      name: '海神电光青', color: '#14b8a6', rarity: 'epic',      unlockStage: 31, cost: 720 },
    { id: 'stealth-carbon',  name: '隐身战机灰', color: '#475569', rarity: 'epic',      unlockStage: 36, cost: 840 },
    { id: 'solar-gold',      name: '太阳神流金', color: '#f59e0b', rarity: 'legendary', unlockStage: 41, cost: 1020 },
    { id: 'rainbow',         name: '幻彩极光漆', color: 'rainbow', rarity: 'legendary', unlockStage: 45, cost: 1150 },
    { id: 'galaxy-holo',     name: '星云全息紫', color: 'linear-gradient(135deg,#38bdf8,#a855f7,#ec4899)', rarity: 'legendary', unlockStage: 49, cost: 1320 },
  ],
  spoiler: [
    { id: 'stock',        name: '原厂碳纤鸭尾',   rarity: 'common',    unlockStage: 0,  cost: 0 },
    { id: 'ducktail-lip', name: '高翘碳纤鸭尾唇', rarity: 'common',    unlockStage: 3,  cost: 140 },
    { id: 'gt-wing',      name: 'GT 鹅颈碳纤翼',  rarity: 'rare',      unlockStage: 10, cost: 320 },
    { id: 'rally-box',    name: 'WRC 箱式拉力翼', rarity: 'rare',      unlockStage: 14, cost: 400 },
    { id: 'twin-swan',    name: '双天鹅颈碳纤翼', rarity: 'rare',      unlockStage: 21, cost: 500 },
    { id: 'rocket-wing',  name: '双层火箭推进翼', rarity: 'epic',      unlockStage: 28, cost: 620 },
    { id: 'lemans-fin',   name: '勒芒垂直安定翼', rarity: 'epic',      unlockStage: 33, cost: 780 },
    { id: 'active-aero',  name: '主动液压气动翼', rarity: 'epic',      unlockStage: 37, cost: 900 },
    { id: 'cyber-blade',  name: '赛博等离子光刃', rarity: 'legendary', unlockStage: 42, cost: 1050 },
    { id: 'dragon-wings', name: '黄金电镀龙翼',   rarity: 'legendary', unlockStage: 47, cost: 1240 },
  ],
  wheels: [
    { id: 'five-spoke',       name: '五辐锻造竞速轮', rarity: 'common',    unlockStage: 0,  cost: 0 },
    { id: 'steel-deep',       name: '复古深唇钢圈',   rarity: 'common',    unlockStage: 4,  cost: 160 },
    { id: 'bbs-gold',         name: 'BBS 锻造金网轮', rarity: 'rare',      unlockStage: 8,  cost: 280 },
    { id: 'offroad-beadlock', name: '越野防脱铆钉轮', rarity: 'rare',      unlockStage: 17, cost: 420 },
    { id: 'te37-bronze',      name: 'TE37 古铜六辐轮', rarity: 'rare',     unlockStage: 21, cost: 490 },
    { id: 'nio-petal',        name: 'EP9 双Y花瓣轮',   rarity: 'epic',     unlockStage: 24, cost: 540 },
    { id: 'flame-blade',      name: '火焰旋风刀锋轮', rarity: 'epic',      unlockStage: 25, cost: 580 },
    { id: 'turbofan-aero',    name: '拉力涡扇散热轮', rarity: 'epic',      unlockStage: 32, cost: 740 },
    { id: 'carbon-star',      name: '碳纤中锁星形轮', rarity: 'epic',      unlockStage: 36, cost: 860 },
    { id: 'neon-disc',        name: '赛博涡扇发光轮', rarity: 'legendary', unlockStage: 40, cost: 950 },
    { id: 'plasma-reactor',   name: '等离子磁能光环', rarity: 'legendary', unlockStage: 46, cost: 1180 },
  ],
  flame: [
    { id: 'blue',                name: '高压幽蓝氮气',   color: '#38bdf8', rarity: 'common',    unlockStage: 0,  cost: 0 },
    { id: 'orange-nitro',        name: '炽烈橘红尾焰',   color: '#f97316', rarity: 'common',    unlockStage: 4,  cost: 150 },
    { id: 'emerald-ion',         name: '翡翠离子喷焰',   color: '#10b981', rarity: 'rare',      unlockStage: 9,  cost: 290 },
    { id: 'violet',              name: '紫罗兰等离子焰', color: '#b14cff', rarity: 'rare',      unlockStage: 15, cost: 360 },
    { id: 'crimson-afterburner', name: '赤焰加力燃烧室', color: '#ef4444', rarity: 'rare',      unlockStage: 23, cost: 510 },
    { id: 'gold',                name: '暗金超音速爆焰', color: '#ffc42e', rarity: 'epic',      unlockStage: 30, cost: 680 },
    { id: 'arctic-plasma',       name: '极寒青等离子焰', color: '#06b6d4', rarity: 'epic',      unlockStage: 35, cost: 820 },
    { id: 'cyber-magenta',       name: '赛博洋红电弧焰', color: '#ec4899', rarity: 'epic',      unlockStage: 39, cost: 940 },
    { id: 'solar-flare',         name: '太阳耀斑冲击焰', color: '#facc15', rarity: 'legendary', unlockStage: 44, cost: 1120 },
    { id: 'rainbow',             name: '彩虹音爆星云焰', color: 'rainbow', rarity: 'legendary', unlockStage: 50, cost: 1280 },
  ],
};


/* ------------------------------------------------------------------ */
/* 每车独立涂装/尾焰（2026-12-31 狂野飙车式车辆系统第一步）            */
/* 公共涂装/尾焰商店下架：每辆车原厂 + 约 5 色精选（按车身 palette     */
/* 就近取色 + 轮换补色）+ 专属皮肤；尾焰仅燃油/混动车，纯电无尾焰。   */
/* 颜色 id 复用原 PARTS.paint/flame 的 id，3D 渲染层无需改动。          */
/* ------------------------------------------------------------------ */

export const EV_CAR_IDS = new Set([
  'tesla-cybertruck', 'future-maglev', 'nio-ep9', 'vw-idr',
  'mercedes-silver-lightning', 'byd-yangwang-u9',
    'aspark-owl', 'minecraft-minecart', 'lotus-evija', 'lotus-evija-x', 'lotus-e-r9', 'tushek-aeon-e', 'porsche-mission-r', 'vanda-dendrobium', 'arash-imperium', 'raesr-tartarus', 'mcmurtry-speirling',
'pininfarina-battista', 'rimac-nevera-r', 'rimac-nevera', 'mercedes-biome', 'faraday-ff91', 'faraday-ffzero1', 'italdesign-davinci',
]);
export const isElectricCar = (carId) => EV_CAR_IDS.has(carId);

export const CAR_SPECIAL_SKINS = {
  'toyota-ae86': [{ id: 'skin:ae86-nitro', name: 'Nitro拉花', color: 'linear-gradient(135deg,#0ea5e9,#f59e0b,#dc2626)', rarity: 'epic', cost: 600, desc: '专属皮肤 · 深蓝青渐变+扫掠条纹+机盖动漫赛车手' }],
  'byd-yangwang-u9': [{ id: 'skin:u9-nitro-itasha', name: 'Nitro痛车', color: 'linear-gradient(135deg,#0ea5e9,#f59e0b,#dc2626)', rarity: 'legendary', cost: 900, desc: '专属皮肤 · 真烘焙痛车贴图，机盖/车门动漫人物' }],
  'ford-mustang-rtr': [{ id: 'skin:rtr-livery01', name: 'RTR拉花', color: 'linear-gradient(135deg,#0ea5e9,#f59e0b,#dc2626)', rarity: 'epic', cost: 700, desc: '专属皮肤 · RTR 漂移赛车原厂拉花' }],
};

const RARITY_COST_MULT = { common: 0.7, rare: 1, epic: 1.3, legendary: 1.7 };

/* 调色板自选色（2027-01-01 狂野飙车式：改颜色免费任意选，只有涂装/皮肤解锁）。
   paint id 编码为 custom:#rrggbb，随每车 carCustom.paint 存档/云同步。 */
export const CUSTOM_PAINT_PREFIX = 'custom:';
export function customPaintHex(id) {
  const m = /^custom:(#[0-9a-f]{6})$/i.exec(id || '');
  return m ? m[1].toLowerCase() : null;
}
export const isCustomPaint = (id) => customPaintHex(id) !== null;
export function makeCustomPaintId(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  return m ? `${CUSTOM_PAINT_PREFIX}#${m[1].toLowerCase()}` : null;
}
const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);

function hexHue(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max - min < 0.08) return null; // 无彩色不参与就近取色
  let h;
  if (max === r) h = ((g - b) / (max - min)) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  return (h * 60 + 360) % 360;
}
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

/** 旧版每车涂装目录（原厂 + 5 色精选 + 流光 + 皮肤）：仅供调色板迁移退 EP 用 */
function getLegacyCarPaints(carId) {
  const car = CARS.find((c) => c.id === carId) || CARS[0];
  const pool = PARTS.paint.filter((p) => p.id !== 'factory');
  const idx = Math.max(0, CARS.indexOf(car));
  const picked = [];
  // 1) 与车身 palette 就近的 2 色
  for (const hex of car.palette || []) {
    const h = hexHue(hex);
    if (h === null) continue;
    const sorted = [...pool].filter((p) => !picked.includes(p) && hexHue(p.color) !== null)
      .sort((a, b) => hueDist(hexHue(a.color), h) - hueDist(hexHue(b.color), h));
    if (sorted[0] && hueDist(hexHue(sorted[0].color), h) < 45) picked.push(sorted[0]);
    if (picked.length >= 2) break;
  }
  // 2) 按车序轮换补齐到 5 色（动态漆只给史诗/传奇作压轴）
  const plain = pool.filter((p) => p.id !== 'rainbow' && p.id !== 'galaxy-holo');
  for (let i = 0; picked.length < 5 && i < plain.length * 2; i++) {
    const cand = plain[(idx * 3 + i * 2) % plain.length];
    if (!picked.includes(cand)) picked.push(cand);
  }
  if (car.rarity === 'epic' || car.rarity === 'legendary') {
    picked[4] = pool.find((p) => p.id === (idx % 2 ? 'rainbow' : 'galaxy-holo'));
  }
  const mult = RARITY_COST_MULT[car.rarity] || 1;
  const baseCosts = [90, 140, 200, 300, 450];
  return [
    { id: 'factory', name: '原厂涂装', color: 'linear-gradient(135deg,#e2e8f0,#64748b,#1e293b)', rarity: 'common', cost: 0, desc: `${car.name} 出厂漆面` },
    ...picked.map((p, i) => ({ ...p, cost: round10(baseCosts[i] * mult), desc: `${car.name} 专属配色` })),
    { id: 'flow-light', name: '流光涂装', color: 'linear-gradient(120deg,#22d3ee,#818cf8,#e879f9,#fbbf24,#22d3ee)', rarity: 'legendary', cost: round10(900 * mult), desc: `${car.name} 高级涂装 · 渐变流光在车身上流动` },
    ...(CAR_SPECIAL_SKINS[car.id] || []),
  ];
}

/** 每车涂装目录：原厂(免费) + 调色板自选色(免费，UI 单独渲染) + 流光/专属皮肤(EP 解锁) */
export function getCarPaints(carId) {
  const car = CARS.find((c) => c.id === carId) || CARS[0];
  const mult = RARITY_COST_MULT[car.rarity] || 1;
  return [
    { id: 'factory', name: '原厂涂装', color: 'linear-gradient(135deg,#e2e8f0,#64748b,#1e293b)', rarity: 'common', cost: 0, desc: `${car.name} 出厂漆面` },
    { id: 'flow-light', name: '流光涂装', color: 'linear-gradient(120deg,#22d3ee,#818cf8,#e879f9,#fbbf24,#22d3ee)', rarity: 'legendary', cost: round10(900 * mult), desc: `${car.name} 高级涂装 · 渐变流光在车身上流动` },
    ...(CAR_SPECIAL_SKINS[car.id] || []),
  ];
}

/** 每车尾焰目录：纯电返回 []；燃油/混动 原厂蓝(免费) + 4 色 */
export function getCarFlames(carId) {
  const car = CARS.find((c) => c.id === carId) || CARS[0];
  if (isElectricCar(car.id)) return [];
  const pool = PARTS.flame.filter((f) => f.id !== 'blue');
  const idx = Math.max(0, CARS.indexOf(car));
  const picked = [];
  for (let i = 0; picked.length < 4 && i < pool.length * 2; i++) {
    const cand = pool[(idx * 2 + i * 3) % pool.length];
    if (!picked.includes(cand)) picked.push(cand);
  }
  const mult = RARITY_COST_MULT[car.rarity] || 1;
  const baseCosts = [80, 150, 240, 360];
  return [
    { id: 'blue', name: '原厂幽蓝氮气', color: '#38bdf8', rarity: 'common', cost: 0, desc: `${car.name} 出厂尾焰` },
    ...picked.map((f, i) => ({ ...f, cost: round10(baseCosts[i] * mult), desc: `${car.name} 专属尾焰` })),
  ];
}

export function defaultCarCustom() {
  return { paint: 'factory', flame: 'blue', paints: ['factory'], flames: ['blue'] };
}

/* ------------------------------------------------------------------ */
/* 能量点产出参数（50 关长线经济平衡）                                 */
/* ------------------------------------------------------------------ */

export const ECONOMY = {
  nodeEnergy: 10,          // 锦标赛 Reach 节点充能 (+10 ⚡ × 3 = +30 ⚡/局)
  lapEnergy: 25,           // 无尽测速台每 10 题赛段空投 (+25 ⚡)
  overdrivePerHit: 3,      // 加时赛每答对 1 题 (+3 ⚡)
  // 关卡结算 EP 只看本局表现，首通与复刷同一公式（2027-01-01 Tanis 定）：
  // 正确率（首答）满分 80 + 答题反应时间满分 40 + 完成用时满分 40。
  accuracyEnergyMax: 80,
  reactionEnergyMax: 40,
  reactionFullMs: 1500,    // 首答答对平均反应 ≤1.5s 拿满反应分
  reactionZeroMs: 7000,    // ≥7s 反应分为 0，中间线性
  completionEnergyMax: 40,
  completionFullSecPerQ: 3.5, // 平均每题完成 ≤3.5s 拿满用时分
  completionZeroSecPerQ: 9,   // ≥9s/题用时分为 0，中间线性
};

const LEGACY_PAINT_MAP = {};

/* 第一批新车曾短暂以独立条目追加，现改为替换原槽位：旧 id 迁移到槽位 id */
const LEGACY_CAR_MAP = {
  'mazda-furai': 'jdm-popup',
  'porsche-918-asphalt': 'gt-porsche',
  'ferrari-laferrari': 'asphalt-ferrari',
  'apollo-evo': 'armor-offroad',
  'nilu27': 'jdm-gtr',
  'mclaren-w1': 'asphalt-mclaren',
  'ford-gt': 'retro-lemans',
  'de-tomaso-p72': 'gt-hyper',
  'peugeot-inception': 'future-maglev',
  'ferrari-fxxk-real': 'hw-cyber',
  'jesko-sadairs-spear': 'twin-jet-racer',
  'devel-sixteen': 'asphalt-jesko',
};


export const DEFAULT_PROFILE = () => ({
  schemaVersion: SCHEMA_VERSION,
  updatedAt: 0,
  bestVocab: 0,
  bestHP: 100,
  bestScore: 0,
  totalQuestions: 0,
  knownWords: [],          // 已认识的独立英文单词小写去重列表
  energy: 0,
  clearedStages: [],       // 已通关关卡编号数组 [1, 2, ...]
  stageStars: {},          // { [stage]: 1 | 2 | 3 }
  unlockedCars: ['hw-twinflame'],
  unlockedParts: {
    paint: ['factory', 'flame-orange'],
    spoiler: ['stock'],
    wheels: ['five-spoke'],
    flame: ['blue'],
  },
  equipped: {
    car: 'hw-twinflame',
    paint: 'factory',
    spoiler: 'stock',
    wheels: 'five-spoke',
    flame: 'blue',
  },
  carCustom: {},           // { [carId]: { paint, flame, paints:[], flames:[] } } 每车独立涂装/尾焰
  paintPaletteV1: true,    // 调色板迁移完成标记（旧固定色退 EP 只退一次）
  wrongPool: [],           // { id, dueAt, misses }
  settings: { sound: true, voice: true, motion: true, renderScale: 'balanced' },
});

/**
 * 向后兼容存档迁移器（v1 -> v2）
 * - 映射已精简的旧版涂装 ID（neon-green / black-gold）
 * - 针对旧版“几局全解锁”存档：若未经过 v2 双轨系统，按历史答题量折算初始能量点并重置未达里程碑的越级解锁件，
 *   确保 50 关里程碑锁与能量经济一致生效，同时完整保留历史最高纪录、设置与有效错题池。
 */
export function migrateProfile(raw) {
  const def = DEFAULT_PROFILE();
  if (!raw || typeof raw !== 'object') return def;

  const isV1 = !raw.schemaVersion || raw.schemaVersion < 2;
  const validCarIds = new Set(CARS.map((c) => c.id));
  const validPartIds = {
    paint: new Set(PARTS.paint.map((p) => p.id)),
    spoiler: new Set(PARTS.spoiler.map((p) => p.id)),
    wheels: new Set(PARTS.wheels.map((p) => p.id)),
    flame: new Set(PARTS.flame.map((p) => p.id)),
  };

  const clearedStages = Array.isArray(raw.clearedStages)
    ? Array.from(new Set(raw.clearedStages.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL_STAGES))).sort((a, b) => a - b)
    : [];
  const clearedSet = new Set(clearedStages);

  const totalQuestions = Math.max(0, Number(raw.totalQuestions) || 0);
  let energy = typeof raw.energy === 'number' && !Number.isNaN(raw.energy)
    ? Math.max(0, Math.floor(raw.energy))
    : Math.min(600, Math.round(totalQuestions * 4));

  // 迁移车辆解锁列表
  let unlockedCars = Array.isArray(raw.unlockedCars)
    ? raw.unlockedCars.map((id) => LEGACY_CAR_MAP[id] || id).filter((id) => validCarIds.has(id))
    : [...def.unlockedCars];

  // 迁移改装件解锁列表（含旧涂装 ID 映射）
  const rawParts = raw.unlockedParts && typeof raw.unlockedParts === 'object' ? raw.unlockedParts : {};
  const unlockedParts = {};
  for (const cat of ['paint', 'spoiler', 'wheels', 'flame']) {
    const src = Array.isArray(rawParts[cat]) ? rawParts[cat] : def.unlockedParts[cat];
    const mapped = src
      .map((id) => (cat === 'paint' && LEGACY_PAINT_MAP[id] ? LEGACY_PAINT_MAP[id] : id))
      .filter((id) => validPartIds[cat].has(id));
    unlockedParts[cat] = Array.from(new Set([...def.unlockedParts[cat], ...mapped]));
  }

  // v1 旧存档兼容：校验关卡里程碑门禁，将旧版免费空投越级获得的未达标高阶物品折算为能量点补偿
  if (isV1) {
    let refund = 0;
    unlockedCars = unlockedCars.filter((id) => {
      const meta = CARS.find((c) => c.id === id);
      if (!meta || meta.unlockStage === 0 || clearedSet.has(meta.unlockStage)) return true;
      refund += 60;
      return false;
    });
    for (const cat of ['paint', 'spoiler', 'wheels', 'flame']) {
      unlockedParts[cat] = unlockedParts[cat].filter((id) => {
        const meta = PARTS[cat].find((p) => p.id === id);
        if (!meta || meta.unlockStage === 0 || clearedSet.has(meta.unlockStage)) return true;
        refund += 40;
        return false;
      });
    }
    energy += refund;
  }

  if (!unlockedCars.includes('hw-twinflame')) unlockedCars.unshift('hw-twinflame');

  // 校验当前装车配置（若所装物品未解锁或已映射，则回退至默认标配件）
  const rawEq = raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};
  const mappedPaintEq = LEGACY_PAINT_MAP[rawEq.paint] || rawEq.paint;
  const equipped = {
    car: unlockedCars.includes(LEGACY_CAR_MAP[rawEq.car] || rawEq.car) ? (LEGACY_CAR_MAP[rawEq.car] || rawEq.car) : 'hw-twinflame',
    paint: unlockedParts.paint.includes(mappedPaintEq) ? mappedPaintEq : 'flame-orange',
    spoiler: unlockedParts.spoiler.includes(rawEq.spoiler) ? rawEq.spoiler : 'stock',
    wheels: unlockedParts.wheels.includes(rawEq.wheels) ? rawEq.wheels : 'five-spoke',
    flame: unlockedParts.flame.includes(rawEq.flame) ? rawEq.flame : 'blue',
  };


  // v3 每车独立涂装/尾焰迁移：公共涂装/尾焰商店下架。
  // 已购公共涂装/尾焰（免费款除外）全额退 EP；当前装备的涂装/尾焰
  // 免费授予当前座驾（不丢外观）；其余车从原厂开始。旧 unlockedParts
  // 字段保留不动（可逆/审计），新系统只读 carCustom。
  const carCustom = {};
  const rawCustom = raw.carCustom && typeof raw.carCustom === 'object' ? raw.carCustom : null;
  if (rawCustom) {
    // 调色板迁移（只跑一次）：旧固定色购买全额退 EP，当前固定色转成
    // 同色自选色不丢外观；旧动态漆（幻彩/星云）转为流光涂装免费授予。
    const paletteMigrated = raw.paintPaletteV1 === true;
    for (const car of CARS) {
      const c = rawCustom[car.id];
      if (!c || typeof c !== 'object') continue;
      const paintIds = new Set(getCarPaints(car.id).map((p) => p.id));
      const flameIds = new Set(getCarFlames(car.id).map((f) => f.id));
      const owned = Array.isArray(c.paints) ? c.paints : [];
      const paints = Array.from(new Set(['factory', ...owned.filter((id) => paintIds.has(id))]));
      let paint = c.paint;
      if (!paletteMigrated) {
        for (const legacy of getLegacyCarPaints(car.id)) {
          if (legacy.cost > 0 && legacy.id !== 'flow-light' && !legacy.id.startsWith('skin:')
              && owned.includes(legacy.id)) energy += legacy.cost;
        }
        if (owned.includes('rainbow') || owned.includes('galaxy-holo')) {
          if (!paints.includes('flow-light')) paints.push('flow-light');
        }
      }
      if (isCustomPaint(paint)) { /* 自选色原样保留 */ }
      else if (paints.includes(paint)) { /* 原厂/流光/皮肤 */ }
      else if (paint === 'rainbow' || paint === 'galaxy-holo') paint = 'flow-light';
      else {
        const legacyMeta = PARTS.paint.find((p) => p.id === paint);
        paint = (legacyMeta && makeCustomPaintId(legacyMeta.color)) || 'factory';
      }
      const flames = Array.from(new Set(['blue', ...(Array.isArray(c.flames) ? c.flames.filter((id) => flameIds.has(id)) : [])]));
      carCustom[car.id] = {
        paint,
        flame: flames.includes(c.flame) ? c.flame : 'blue',
        paints, flames,
      };
    }
  } else {
    let refund = 0;
    for (const id of unlockedParts.paint) {
      const meta = PARTS.paint.find((p) => p.id === id);
      if (meta && meta.cost > 0) refund += meta.cost;
    }
    for (const id of unlockedParts.flame) {
      const meta = PARTS.flame.find((f) => f.id === id);
      if (meta && meta.cost > 0) refund += meta.cost;
    }
    energy += refund;
    const cur = defaultCarCustom();
    // 当前外观免费保留：装备涂装须在该车目录内（皮肤/目录外则回原厂，EP 已退）
    if (getCarPaints(equipped.car).some((p) => p.id === equipped.paint)) {
      cur.paint = equipped.paint;
      if (!cur.paints.includes(equipped.paint)) cur.paints.push(equipped.paint);
    } else {
      const legacyMeta = PARTS.paint.find((p) => p.id === equipped.paint);
      cur.paint = (legacyMeta && makeCustomPaintId(legacyMeta.color)) || 'factory';
    }
    if (!isElectricCar(equipped.car) && getCarFlames(equipped.car).some((f) => f.id === equipped.flame)) {
      cur.flame = equipped.flame;
      if (!cur.flames.includes(equipped.flame)) cur.flames.push(equipped.flame);
    }
    carCustom[equipped.car] = cur;
  }
  // equipped.paint/flame 是当前座驾的派生缓存（赛道/展示/2D 旧路径共用）
  const curCustom = carCustom[equipped.car] || defaultCarCustom();
  equipped.paint = curCustom.paint;
  equipped.flame = curCustom.flame;

  // 过滤旧版 L1-xx 格式的失效错题 ID，保留新版 Sxx-xx / 扩展词库 E00001 错题记录
  const wrongPool = Array.isArray(raw.wrongPool)
    ? raw.wrongPool.filter((w) => w && typeof w.id === 'string' && (w.id.startsWith('S') || w.id.startsWith('E')))
    : [];

  const knownWords = Array.isArray(raw.knownWords)
    ? Array.from(new Set(raw.knownWords
      .filter((w) => typeof w === 'string' && w.trim())
      .map((w) => w.trim().toLowerCase())))
    : [];

  return {
    ...def,
    bestVocab: Math.max(0, Math.round(Number(raw.bestVocab) || 0)),
    bestHP: Math.max(100, Math.round(Number(raw.bestHP) || 100)),
    bestScore: Math.max(0, Math.round(Number(raw.bestScore) || 0)),
    totalQuestions,
    knownWords,
    energy,
    clearedStages,
    stageStars: raw.stageStars && typeof raw.stageStars === 'object' ? { ...raw.stageStars } : {},
    unlockedCars: Array.from(new Set(unlockedCars)),
    unlockedParts,
    carCustom,
    paintPaletteV1: true,
    equipped,
    wrongPool,
    settings: { ...def.settings, ...(raw.settings || {}) },
    schemaVersion: SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
      ? Math.floor(raw.updatedAt)
      : 0,
  };
}

export function getItemMeta(cat, id, carId) {
  if (cat === 'car') return CARS.find((c) => c.id === id) || null;
  if (cat === 'paint' && isCustomPaint(id)) {
    return { id, name: `自选颜色 ${customPaintHex(id).toUpperCase()}`, color: customPaintHex(id), rarity: 'common', cost: 0, desc: '调色板自选色 · 免费' };
  }
  if (cat === 'paint' && carId) return getCarPaints(carId).find((p) => p.id === id) || null;
  if (cat === 'flame' && carId) return getCarFlames(carId).find((f) => f.id === id) || null;
  return (PARTS[cat] || []).find((p) => p.id === id) || null;
}

export class Store {
  constructor() {
    this._saveListeners = new Set();
    this.data = this.load();
  }

  onSave(listener) {
    if (typeof listener !== 'function') return () => {};
    this._saveListeners.add(listener);
    return () => this._saveListeners.delete(listener);
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return DEFAULT_PROFILE();
      const migrated = migrateProfile(JSON.parse(raw));
      return migrated;
    } catch (err) {
      console.warn('[Store] 存档读取失败，已重置：', err);
      return DEFAULT_PROFILE();
    }
  }

  save({ touch = true, silent = false, reason = 'mutation' } = {}) {
    if (touch) this.data.updatedAt = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[Store] 存档写入失败：', err);
    }
    if (!silent) {
      for (const listener of this._saveListeners) {
        try {
          listener(this.data, { reason });
        } catch (err) {
          console.warn('[Store] save listener 执行异常：', err);
        }
      }
    }
  }

  hasMeaningfulProgress() {
    return (
      (this.data.totalQuestions || 0) > 0
      || (this.data.clearedStages || []).length > 0
      || (this.data.knownWords || []).length > 0
      || (this.data.energy || 0) > 0
      || (this.data.unlockedCars || []).length > 1
    );
  }

  exportProfile() {
    const cloned = JSON.parse(JSON.stringify(this.data));
    cloned.updatedAt = cloned.updatedAt > 0 ? cloned.updatedAt : Date.now();
    return cloned;
  }

  importProfile(raw, { silent = false, preserveUpdatedAt = true, reason = 'import' } = {}) {
    const migrated = migrateProfile(raw);
    if (!preserveUpdatedAt || !migrated.updatedAt) {
      migrated.updatedAt = Date.now();
    }
    this.data = migrated;
    this.save({ touch: false, silent, reason });
    return this.data;
  }

  /* -------------------------- 能量点与关卡进度 -------------------------- */

  get energy() { return this.data.energy; }
  get clearedCount() { return this.data.clearedStages.length; }
  get knownWordCount() { return this.data.knownWords.length; }
  get highestStage() {
    return this.data.clearedStages.length ? Math.max(...this.data.clearedStages) : 0;
  }

  hasClearedStage(stage) {
    return stage <= 0 || this.data.clearedStages.includes(Number(stage));
  }

  getStageStars(stage) {
    return this.data.stageStars[stage] || 0;
  }

  addEnergy(amount) {
    const gain = Math.max(0, Math.round(amount || 0));
    if (!gain) return 0;
    this.data.energy += gain;
    this.save();
    return gain;
  }

  /**
   * 结算通关：更新通关列表、星级并发放能量点，同时返回本关刚达成里程碑门槛的新车/改装件提示
   */
  completeStage(stage, { accuracy = 1, avgReactionMs = null, elapsedMs = null, questionCount = 0 } = {}) {
    const st = Number(stage);
    const firstClear = !this.hasClearedStage(st);
    // EP 公式（首通/复刷相同）：正确率 + 反应时间 + 完成用时。
    // 反应只统计首答答对题的平均反应，乱点抢答（答错）不计，防刷。
    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    const accuracyEP = Math.round(ECONOMY.accuracyEnergyMax * clamp01(accuracy));
    const reactionEP = avgReactionMs == null ? 0 : Math.round(
      ECONOMY.reactionEnergyMax * clamp01(
        (ECONOMY.reactionZeroMs - avgReactionMs)
        / (ECONOMY.reactionZeroMs - ECONOMY.reactionFullMs),
      ),
    );
    const secPerQ = elapsedMs != null && questionCount > 0
      ? elapsedMs / 1000 / questionCount : null;
    const completionEP = secPerQ == null ? 0 : Math.round(
      ECONOMY.completionEnergyMax * clamp01(
        (ECONOMY.completionZeroSecPerQ - secPerQ)
        / (ECONOMY.completionZeroSecPerQ - ECONOMY.completionFullSecPerQ),
      ),
    );
    const earned = accuracyEP + reactionEP + completionEP;

    if (firstClear && st >= 1 && st <= TOTAL_STAGES) {
      this.data.clearedStages.push(st);
      this.data.clearedStages.sort((a, b) => a - b);
    }
    const stars = accuracy >= 0.9 ? 3 : accuracy >= 0.75 ? 2 : 1;
    this.data.stageStars[st] = Math.max(this.data.stageStars[st] || 0, stars);
    this.data.energy += earned;
    this.save();

    // 车库物品已取消关卡门槛限制，仅凭 EP 解锁
    const newlyAvailable = [];
    return {
      firstClear, earned, stars, newlyAvailable,
      epBreakdown: { accuracyEP, reactionEP, completionEP },
      avgReactionMs, elapsedMs,
    };
  }

  markKnownWord(wordEn) {
    if (typeof wordEn !== 'string') return false;
    const key = wordEn.trim().toLowerCase();
    if (!key || this.data.knownWords.includes(key)) return false;
    this.data.knownWords.push(key);
    this.save();
    return true;
  }

  recordResult({ vocab = 0, hp = 100, score = 0, questions = 0 } = {}) {
    this.data.bestVocab = Math.max(this.data.bestVocab, Math.round(vocab));
    this.data.bestHP = Math.max(this.data.bestHP, Math.round(hp));
    this.data.bestScore = Math.max(this.data.bestScore, Math.round(score));
    this.data.totalQuestions += questions;
    this.save();
  }

  /* -------------------------- 双轨解锁与装车 -------------------------- */

  hasCar(id) { return this.data.unlockedCars.includes(id); }
  /** 每车涂装/尾焰状态（不存在则回默认，不写存档） */
  carCustomOf(carId) {
    return this.data.carCustom?.[carId] || defaultCarCustom();
  }
  _ensureCarCustom(carId) {
    if (!this.data.carCustom) this.data.carCustom = {};
    if (!this.data.carCustom[carId]) this.data.carCustom[carId] = defaultCarCustom();
    return this.data.carCustom[carId];
  }
  hasPart(cat, id, carId) {
    if (cat === 'paint') return isCustomPaint(id) || this.carCustomOf(carId || this.data.equipped.car).paints.includes(id);
    if (cat === 'flame') return this.carCustomOf(carId || this.data.equipped.car).flames.includes(id);
    return (this.data.unlockedParts[cat] || []).includes(id);
  }
  hasItem(cat, id, carId) { return cat === 'car' ? this.hasCar(id) : this.hasPart(cat, id, carId); }

  /** 检查解锁状态（paint/flame 按 carId 的专属目录，默认当前座驾） */
  inspectItem(cat, id, carId) {
    const meta = getItemMeta(cat, id, carId || this.data.equipped.car);
    if (!meta) return { owned: false, stageMet: false, energyMet: false, canUnlock: false, meta: null };
    const owned = this.hasItem(cat, id, carId);
    const energyMet = this.data.energy >= meta.cost;
    return { owned, stageMet: true, energyMet, canUnlock: !owned && energyMet, meta };
  }

  /** 消耗 EP 解锁并自动装备（paint/flame 装到 carId，默认当前座驾） */
  purchaseItem(cat, id, carId) {
    const targetCar = carId || this.data.equipped.car;
    const status = this.inspectItem(cat, id, targetCar);
    if (!status.meta) return { ok: false, reason: 'invalid' };
    if (status.owned) return { ok: false, reason: 'already', meta: status.meta };
    if (!status.energyMet) return { ok: false, reason: 'energy', meta: status.meta };
    this.data.energy -= status.meta.cost;
    if (cat === 'car') { this.data.unlockedCars.push(id); this._equipCar(id); }
    else if (cat === 'paint') { const c = this._ensureCarCustom(targetCar); c.paints.push(id); c.paint = id; this._syncEquippedCustom(); }
    else if (cat === 'flame') { const c = this._ensureCarCustom(targetCar); c.flames.push(id); c.flame = id; this._syncEquippedCustom(); }
    else { this.data.unlockedParts[cat].push(id); this.data.equipped[cat] = id; }
    this.save();
    return { ok: true, meta: status.meta };
  }

  unlockCar(id) {
    if (this.hasCar(id)) return false;
    this.data.unlockedCars.push(id);
    this.save();
    return true;
  }

  unlockPart(cat, id, carId) {
    if (this.hasPart(cat, id, carId)) return false;
    if (cat === 'paint') this._ensureCarCustom(carId || this.data.equipped.car).paints.push(id);
    else if (cat === 'flame') this._ensureCarCustom(carId || this.data.equipped.car).flames.push(id);
    else if (PARTS[cat]) this.data.unlockedParts[cat].push(id);
    else return false;
    this.save();
    return true;
  }

  _syncEquippedCustom() {
    const c = this.carCustomOf(this.data.equipped.car);
    this.data.equipped.paint = c.paint;
    this.data.equipped.flame = c.flame;
  }
  _equipCar(id) {
    this.data.equipped.car = id;
    this._syncEquippedCustom();
  }

  equip(cat, id, carId) {
    if (cat === 'car') {
      if (!this.hasCar(id)) return false;
      this._equipCar(id);
    } else if (cat === 'paint' || cat === 'flame') {
      const targetCar = carId || this.data.equipped.car;
      if (!this.hasPart(cat, id, targetCar)) return false;
      this._ensureCarCustom(targetCar)[cat] = id;
      this._syncEquippedCustom();
    } else {
      if (!this.hasItem(cat, id)) return false;
      this.data.equipped[cat] = id;
    }
    this.save();
    return true;
  }

  get equipped() { return this.data.equipped; }

  /* -------------------------- 错题复习池 -------------------------- */

  addWrong(wordId, dueAt, missCount = 1) {
    const found = this.data.wrongPool.find((w) => w.id === wordId);
    if (found) {
      found.dueAt = dueAt;
      found.misses = (found.misses || 0) + 1;
    } else {
      this.data.wrongPool.push({ id: wordId, dueAt, misses: missCount });
    }
    this.save();
  }

  dueReviews(atIndex) {
    return this.data.wrongPool.filter((w) => w.dueAt <= atIndex);
  }

  resolveReview(wordId) {
    this.data.wrongPool = this.data.wrongPool.filter((w) => w.id !== wordId);
    this.save();
  }

  get wrongCount() { return this.data.wrongPool.length; }

  /* -------------------------- 设置 -------------------------- */

  setSetting(key, value) {
    this.data.settings[key] = typeof value === 'boolean' ? value : value;
    this.save();
    return this.data.settings[key];
  }

  get settings() { return this.data.settings; }

  reset({ keepSettings = true, silent = false } = {}) {
    const prevSettings = keepSettings ? { ...this.data.settings } : null;
    this.data = DEFAULT_PROFILE();
    if (prevSettings) this.data.settings = { ...this.data.settings, ...prevSettings };
    this.save({ touch: true, silent, reason: 'reset' });
  }
}
