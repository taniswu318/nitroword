/**
 * vocab.js — 一词多义（Polysemy）词库架构、防冲突智能出题引擎与 50 关（5 大赛区 × 10 关）框架
 *
 * 词条标准接口（Word Entry Schema）：
 *   支持紧凑数组或标准对象两种录入形态，初始化时统一归一化为：
 *   {
 *     id: 'S01-01',           // 关卡唯一词条 ID
 *     en: 'spring',           // 英文拼写
 *     ipa: '/sprɪŋ/',         // 默认国际音标
 *     stage: 1,               // 所属关卡 (1~50)
 *     zone: 1,                // 所属主题赛区 (1~5)
 *     tier: 1,                // 词汇难度阶梯 (1~10，供无尽测速台 CAT 使用)
 *     polysemy: true,         // 是否为一词多义词条 (senses.length > 1)
 *     senses: [               // 独立词性与释义数组（支持异读音标 ipa 覆盖，如 tear / close / present）
 *       { pos: 'n.', zh: '春天', emoji: '🌸', ipa?: '/.../' },
 *       { pos: 'n.', zh: '弹簧', emoji: '🌀' },
 *       { pos: 'n.', zh: '泉水', emoji: '⛲' },
 *     ],
 *     pos, zh, emoji,         // 兼容字段（指向 senses[0]）
 *   }
 */

import { shuffle, pick, clamp, randInt } from './core.js';
import { ZONE2_STAGES } from './vocab-z2.js';
import { ZONE3_STAGES } from './vocab-z3.js';
import { ZONE4_STAGES } from './vocab-z4.js';
import { ZONE5_STAGES } from './vocab-z5.js';
import { ZONE6_STAGES } from './vocab-z6.js';
import { ZONE7_STAGES } from './vocab-z7.js';
import { ZONE8_STAGES } from './vocab-z8.js';

/* ------------------------------------------------------------------ */
/* 8 大主题赛区 × 每区 10 关 = 80 关全局规划                           */
/* ------------------------------------------------------------------ */

export const TOTAL_STAGES = 80;

export const ZONES = [
  { id: 1, name: '新手起步区', sub: '霓虹街头 · Rookie Street',   stages: [1, 10],  tierRange: [1, 4],  color: '#35d6ff' },
  { id: 2, name: '峡谷漂移区', sub: '疾风山道 · Canyon Drift',    stages: [11, 20], tierRange: [3, 5],  color: '#7cff3f' },
  { id: 3, name: '湾岸高速区', sub: '午夜流光 · Wangan Midnight', stages: [21, 30], tierRange: [5, 7],  color: '#ff7a18' },
  { id: 4, name: '赛博都市区', sub: '电光天际 · Cyber Metro',     stages: [31, 40], tierRange: [7, 9],  color: '#ff2bd6' },
  { id: 5, name: '传奇殿堂区', sub: '勒芒巅峰 · Apex Legends',    stages: [41, 50], tierRange: [9, 10], color: '#ffd54a' },
  { id: 6, name: '短语狂飙区', sub: '高频搭配 · Turbo Phrases',   stages: [51, 60], tierRange: [4, 8],  color: '#2dd4bf', kind: 'phrase' },
  { id: 7, name: '习语漂移区', sub: '地道习语 · Idiom Drift',     stages: [61, 70], tierRange: [5, 9],  color: '#fb923c', kind: 'idiom' },
  { id: 8, name: '街头俚语区', sub: '潮流口语 · Street Slang',    stages: [71, 80], tierRange: [6, 10], color: '#c084fc', kind: 'slang' },
];

const STAGE_TITLES = {
  // Zone 1: 新手起步区（第 1～10 关，120 词）
  1: '点火发车', 2: '街角弯道', 3: '涡轮初醒', 4: '霓虹直道', 5: '氮气冲刺',
  6: '雨夜追击', 7: '高架飞跃', 8: '隧道音爆', 9: '极限贴弯', 10: '新秀争霸赛',
  // Zone 2: 峡谷漂移区（第 11～20 关，130 词）
  11: '入山发卡弯', 12: '落叶急坠', 13: '迷雾盲弯', 14: '悬崖护栏', 15: '半山计时点',
  16: '排水渠过弯', 17: '双车追走', 18: '红线断油', 19: '山顶瞭望', 20: '峡谷魔王战',
  // Zone 3: 湾岸高速区（第 21～30 关，130 词）
  21: '跨海大桥', 22: '收费站弹射', 23: '三百公里', 24: '尾流牵引', 25: '海风横切',
  26: '港区货柜', 27: '海底长隧', 28: '双涡轮全开', 29: '破晓海岸', 30: '湾岸最高速',
  // Zone 4: 赛博都市区（第 31～40 关，130 词）
  31: '全息街区', 32: '磁浮高架', 33: '霓虹雨幕', 34: '立体环岛', 35: '激光测速',
  36: '数据洪流', 37: '重力反转', 38: '等离子狂飙', 39: '天际摩天楼', 40: '赛博总决赛',
  // Zone 5: 传奇殿堂区（第 41～50 关，130 词）
  41: '蒙扎高速环', 42: '斯帕艾尔罗格', 43: '银石高速弯', 44: '铃鹿立体交', 45: '摩纳哥隧道',
  46: '纽北绿色地狱', 47: '勒芒慕尚直道', 48: '黄昏耐力战', 49: '破纪录排位', 50: '传奇暴龙王座',
  // Zone 6: 短语狂飙区（第 51～60 关，150 条高频短语，含多义短语）
  51: '短语起飞线', 52: '街区快闪弯', 53: '双义变速箱', 54: '涡轮增压道', 55: '连续漂移坡',
  56: '极速超车区', 57: '氮气突破口', 58: '全油门直道', 59: '风暴耐力环', 60: '短语大师赛',
  // Zone 7: 习语漂移区（第 61～70 关，150 条经典习语）
  61: '小菜一碟弯', 62: '一石二鸟坡', 63: '破冰加速带', 64: '云端飞跃桥', 65: '双赢立交环',
  66: '风雨无阻道', 67: '千钧一发弯', 68: '一帆风顺湾', 69: '破框奇想谷', 70: '油门踩到底',
  // Zone 8: 街头俚语区（第 71～80 关，140 条美式口语 & 游戏俚语）
  71: '街头热身赛', 72: '大神级操作', 73: '史上最强道', 74: '燃爆霓虹夜', 75: '校园彩蛋街',
  76: '极速速通局', 77: '油门焊死弯', 78: '电讯暗语站', 79: '黑马逆袭坡', 80: '甩麦封神榜',
};

/* ------------------------------------------------------------------ */
/* 第 1～10 关精选词库（120 词，含 32 个高频一词多义词条）             */
/* 录入简写：                                                          */
/*   单义词：['panda', '/ˈpændə/', 'n.', '熊猫', '🐼']                 */
/*   多义词：['spring', '/sprɪŋ/', [['n.','春天','🌸'], ['n.','弹簧','🌀'], ['n.','泉水','⛲']]] */
/*   异读多义词支持第四项音标覆盖：['n.', '眼泪', '💧', '/tɪr/']       */
/* ------------------------------------------------------------------ */

export const RAW_STAGES = {
  1: [
    ['spring', '/sprɪŋ/', [['n.', '春天', '🌸'], ['n.', '弹簧', '🌀'], ['n.', '泉水', '⛲']]],
    ['park', '/pɑːrk/', [['n.', '公园', '🛝'], ['v.', '停车', '🅿️']]],
    ['orange', '/ˈɔːrɪndʒ/', [['n.', '橙子', '🍊'], ['adj.', '橙色的', '🟠']]],
    ['panda', '/ˈpændə/', 'n.', '熊猫', '🐼'],
    ['tiger', '/ˈtaɪɡər/', 'n.', '老虎', '🐯'],
    ['dolphin', '/ˈdɑːlfɪn/', 'n.', '海豚', '🐬'],
    ['bread', '/bred/', 'n.', '面包', '🍞'],
    ['juice', '/dʒuːs/', 'n.', '果汁', '🧃'],
    ['salad', '/ˈsæləd/', 'n.', '沙拉', '🥗'],
    ['chair', '/tʃer/', 'n.', '椅子', '💺'],
    ['lamp', '/læmp/', 'n.', '台灯', '💡'],
    ['cloud', '/klaʊd/', 'n.', '云朵', '☁️'],
  ],
  2: [
    ['watch', '/wɑːtʃ/', [['n.', '手表', '⌚'], ['v.', '观看；注视', '👀']]],
    ['light', '/laɪt/', [['n.', '灯光；光线', '💡'], ['adj.', '轻的；浅色的', '🪶'], ['v.', '点燃；照亮', '🕯️']]],
    ['duck', '/dʌk/', [['n.', '鸭子', '🦆'], ['v.', '低头闪避', '🙇']]],
    ['monkey', '/ˈmʌŋki/', 'n.', '猴子', '🐒'],
    ['rabbit', '/ˈræbɪt/', 'n.', '兔子', '🐰'],
    ['giraffe', '/dʒəˈræf/', 'n.', '长颈鹿', '🦒'],
    ['noodles', '/ˈnuːdlz/', 'n.', '面条', '🍜'],
    ['sandwich', '/ˈsænwɪtʃ/', 'n.', '三明治', '🥪'],
    ['fridge', '/frɪdʒ/', 'n.', '冰箱', '🧊'],
    ['shirt', '/ʃɜːrt/', 'n.', '衬衫', '👔'],
    ['forest', '/ˈfɔːrɪst/', 'n.', '森林', '🌲'],
    ['bridge', '/brɪdʒ/', 'n.', '桥梁', '🌉'],
  ],
  3: [
    ['tear', '/tɪr/', [['n.', '眼泪', '💧', '/tɪr/'], ['v.', '撕扯；撕裂', '📄', '/ter/']]],
    ['book', '/bʊk/', [['n.', '书本', '📖'], ['v.', '预订（车票、房间）', '🎫']]],
    ['bear', '/ber/', [['n.', '熊', '🐻'], ['v.', '承受；忍受', '🏋️']]],
    ['elephant', '/ˈelɪfənt/', 'n.', '大象', '🐘'],
    ['penguin', '/ˈpeŋɡwɪn/', 'n.', '企鹅', '🐧'],
    ['soup', '/suːp/', 'n.', '浓汤', '🍲'],
    ['vegetable', '/ˈvedʒtəbl/', 'n.', '蔬菜', '🥬'],
    ['coat', '/koʊt/', 'n.', '外套；大衣', '🧥'],
    ['scarf', '/skɑːrf/', 'n.', '围巾', '🧣'],
    ['river', '/ˈrɪvər/', 'n.', '河流', '🛶'],
    ['island', '/ˈaɪlənd/', 'n.', '岛屿', '🏝️'],
    ['guitar', '/ɡɪˈtɑːr/', 'n.', '吉他', '🎸'],
  ],
  4: [
    ['train', '/treɪn/', [['n.', '火车；列车', '🚂'], ['v.', '训练；培养', '🏃']]],
    ['match', '/mætʃ/', [['n.', '比赛；竞赛', '🏆'], ['n.', '火柴', '🔥'], ['v.', '相配；匹配', '🧩']]],
    ['fly', '/flaɪ/', [['v.', '飞翔；驾驶飞机', '✈️'], ['n.', '苍蝇', '🪰']]],
    ['horse', '/hɔːrs/', 'n.', '骏马', '🐴'],
    ['zebra', '/ˈziːbrə/', 'n.', '斑马', '🦓'],
    ['cheese', '/tʃiːz/', 'n.', '奶酪', '🧀'],
    ['breakfast', '/ˈbrekfəst/', 'n.', '早餐', '🍳'],
    ['mirror', '/ˈmɪrər/', 'n.', '镜子', '🪞'],
    ['pocket', '/ˈpɑːkɪt/', 'n.', '衣袋；口袋', '👖'],
    ['mountain', '/ˈmaʊntn/', 'n.', '高山', '⛰️'],
    ['beach', '/biːtʃ/', 'n.', '海滩', '🏖️'],
    ['piano', '/piˈænoʊ/', 'n.', '钢琴', '🎹'],
  ],
  5: [
    ['bank', '/bæŋk/', [['n.', '银行', '🏦'], ['n.', '河岸；堤岸', '🏞️']]],
    ['ring', '/rɪŋ/', [['n.', '戒指；指环', '💍'], ['v.', '响铃；打电话', '🔔']]],
    ['wave', '/weɪv/', [['n.', '海浪；波浪', '🌊'], ['v.', '挥手致意', '👋']]],
    ['eagle', '/ˈiːɡl/', 'n.', '雄鹰', '🦅'],
    ['whale', '/weɪl/', 'n.', '鲸鱼', '🐋'],
    ['pancake', '/ˈpænkeɪk/', 'n.', '薄煎饼', '🥞'],
    ['strawberry', '/ˈstrɔːberi/', 'n.', '草莓', '🍓'],
    ['umbrella', '/ʌmˈbrelə/', 'n.', '雨伞', '☂️'],
    ['helmet', '/ˈhelmɪt/', 'n.', '头盔', '⛑️'],
    ['valley', '/ˈvæli/', 'n.', '山谷', '🌄'],
    ['desert', '/ˈdezərt/', 'n.', '沙漠', '🏜️'],
    ['violin', '/ˌvaɪəˈlɪn/', 'n.', '小提琴', '🎻'],
  ],
  6: [
    ['letter', '/ˈletər/', [['n.', '信件', '✉️'], ['n.', '字母', '🔤']]],
    ['kind', '/kaɪnd/', [['adj.', '善良的；友好的', '💛'], ['n.', '种类；类型', '🗂️']]],
    ['plant', '/plænt/', [['n.', '植物', '🪴'], ['v.', '种植；栽种', '🌱'], ['n.', '工厂；车间', '🏭']]],
    ['shark', '/ʃɑːrk/', 'n.', '鲨鱼', '🦈'],
    ['butterfly', '/ˈbʌtərflaɪ/', 'n.', '蝴蝶', '🦋'],
    ['biscuit', '/ˈbɪskɪt/', 'n.', '饼干', '🍪'],
    ['honey', '/ˈhʌni/', 'n.', '蜂蜜', '🍯'],
    ['blanket', '/ˈblæŋkɪt/', 'n.', '毛毯', '🛏️'],
    ['scissors', '/ˈsɪzərz/', 'n.', '剪刀', '✂️'],
    ['ocean', '/ˈoʊʃn/', 'n.', '大洋；海洋', '🌏'],
    ['castle', '/ˈkæsl/', 'n.', '城堡', '🏰'],
    ['drum', '/drʌm/', 'n.', '鼓', '🥁'],
  ],
  7: [
    ['present', '/ˈpreznt/', [['n.', '礼物；赠品', '🎁', '/ˈpreznt/'], ['adj.', '出席的；当前的', '🙋', '/ˈpreznt/'], ['v.', '展示；颁发', '🎤', '/prɪˈzent/']]],
    ['rock', '/rɑːk/', [['n.', '岩石；巨石', '🪨'], ['v.', '轻轻摇晃', '🛶'], ['n.', '摇滚乐', '🎸']]],
    ['fan', '/fæn/', [['n.', '风扇；扇子', '🪭'], ['n.', '狂热迷；粉丝', '🤩']]],
    ['wolf', '/wʊlf/', 'n.', '狼', '🐺'],
    ['camel', '/ˈkæml/', 'n.', '骆驼', '🐪'],
    ['yogurt', '/ˈjoʊɡərt/', 'n.', '酸奶', '🥛'],
    ['sausage', '/ˈsɔːsɪdʒ/', 'n.', '香肠', '🌭'],
    ['curtain', '/ˈkɜːrtn/', 'n.', '窗帘', '🪟'],
    ['wallet', '/ˈwɑːlɪt/', 'n.', '钱包', '👛'],
    ['harbor', '/ˈhɑːrbər/', 'n.', '海港；港口', '⚓'],
    ['palace', '/ˈpæləs/', 'n.', '宫殿', '🏛️'],
    ['museum', '/mjuˈziːəm/', 'n.', '博物馆', '🏺'],
  ],
  8: [
    ['tie', '/taɪ/', [['n.', '领带', '👔'], ['v.', '系牢；打结', '🪢'], ['n.', '平局；不分胜负', '⚖️']]],
    ['bat', '/bæt/', [['n.', '蝙蝠', '🦇'], ['n.', '球拍；球棒', '🏏']]],
    ['close', '/kloʊz/', [['v.', '关闭；合上', '🚪', '/kloʊz/'], ['adj.', '亲密的；接近的', '🤝', '/kloʊs/']]],
    ['fox', '/fɑːks/', 'n.', '狐狸', '🦊'],
    ['squirrel', '/ˈskwɜːrəl/', 'n.', '松鼠', '🐿️'],
    ['lemon', '/ˈlemən/', 'n.', '柠檬', '🍋'],
    ['pepper', '/ˈpepər/', 'n.', '辣椒；胡椒', '🌶️'],
    ['pillow', '/ˈpɪloʊ/', 'n.', '枕头', '🛌'],
    ['calendar', '/ˈkælɪndər/', 'n.', '日历', '📅'],
    ['planet', '/ˈplænɪt/', 'n.', '行星', '🪐'],
    ['rocket', '/ˈrɑːkɪt/', 'n.', '火箭', '🚀'],
    ['stadium', '/ˈsteɪdiəm/', 'n.', '体育场', '🏟️'],
  ],
  9: [
    ['change', '/tʃeɪndʒ/', [['v.', '改变；更换', '🔄'], ['n.', '零钱；找零', '🪙']]],
    ['point', '/pɔɪnt/', [['n.', '得分；要点', '🎯'], ['v.', '指向；瞄准', '👉']]],
    ['sweet', '/swiːt/', [['adj.', '甜的；悦耳的', '🍰'], ['n.', '糖果', '🍬']]],
    ['play', '/pleɪ/', [['v.', '玩耍；演奏', '🎮'], ['n.', '戏剧；话剧', '🎭']]],
    ['koala', '/koʊˈɑːlə/', 'n.', '考拉；树袋熊', '🐨'],
    ['octopus', '/ˈɑːktəpəs/', 'n.', '章鱼', '🐙'],
    ['carrot', '/ˈkærət/', 'n.', '胡萝卜', '🥕'],
    ['onion', '/ˈʌnjən/', 'n.', '洋葱', '🧅'],
    ['backpack', '/ˈbækpæk/', 'n.', '双肩背包', '🎒'],
    ['lantern', '/ˈlæntərn/', 'n.', '灯笼；提灯', '🏮'],
    ['compass', '/ˈkʌmpəs/', 'n.', '指南针', '🧭'],
    ['library', '/ˈlaɪbreri/', 'n.', '图书馆', '📚'],
  ],
  10: [
    ['run', '/rʌn/', [['v.', '奔跑；冲刺', '🏃'], ['v.', '经营；运转', '⚙️']]],
    ['cool', '/kuːl/', [['adj.', '凉爽的', '🌬️'], ['adj.', '酷的；沉着冷静的', '😎']]],
    ['bark', '/bɑːrk/', [['v.', '犬吠；咆哮', '🐕'], ['n.', '树皮', '🪵']]],
    ['lift', '/lɪft/', [['v.', '举起；抬高', '🏋️'], ['n.', '电梯；搭便车', '🛗']]],
    ['falcon', '/ˈfælkən/', 'n.', '猎鹰；游隼', '🦅'],
    ['cheetah', '/ˈtʃiːtə/', 'n.', '猎豹', '🐆'],
    ['trophy', '/ˈtroʊfi/', 'n.', '奖杯', '🏆'],
    ['engine', '/ˈendʒɪn/', 'n.', '引擎；发动机', '🏎️'],
    ['circuit', '/ˈsɜːrkɪt/', 'n.', '环形赛道；电路', '🛣️'],
    ['signal', '/ˈsɪɡnəl/', 'n.', '信号；暗号', '🚦'],
    ['courage', '/ˈkɜːrɪdʒ/', 'n.', '勇气；胆量', '🦁'],
    ['victory', '/ˈvɪktəri/', 'n.', '胜利', '🏁'],
  ],
};

// 合并第 11～80 关全量主题赛区词库（单词 50 关 + 短语/习语/俚语 30 关）
Object.assign(RAW_STAGES, ZONE2_STAGES, ZONE3_STAGES, ZONE4_STAGES, ZONE5_STAGES, ZONE6_STAGES, ZONE7_STAGES, ZONE8_STAGES);
for (let st = 11; st <= TOTAL_STAGES; st++) {
  if (!RAW_STAGES[st]) RAW_STAGES[st] = [];
}

/* ------------------------------------------------------------------ */
/* 归一化构建全局词表、关卡表、Tier 索引与扁平释义池                    */
/* ------------------------------------------------------------------ */

function computeStageTier(stage) {
  if (stage <= 3) return 1;
  if (stage <= 6) return 2;
  if (stage <= 8) return 3;
  if (stage <= 10) return 4;
  if (stage <= 50) return clamp(Math.ceil(stage / 5), 1, 10);
  // Zone 6~8（短语/习语/俚语）按各区内部 1~10 关平滑映射 4~10
  const idxInZone = ((stage - 1) % 10) + 1;
  return clamp(3 + Math.ceil(idxInZone * 0.7), 4, 10);
}

function normalizeEntry(raw, stage, index) {
  const zone = Math.ceil(stage / 10);
  const tier = computeStageTier(stage);
  const id = `S${String(stage).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;

  if (!Array.isArray(raw) && raw && typeof raw === 'object') {
    const senses = (raw.senses || []).map((s) => ({
      pos: s.pos,
      zh: s.zh.trim(),
      emoji: s.emoji || '✨',
      ...(s.ipa ? { ipa: s.ipa } : {}),
    }));
    return {
      id: raw.id || id,
      en: raw.en,
      ipa: raw.ipa || '',
      stage,
      zone,
      tier: raw.tier || tier,
      polysemy: senses.length > 1,
      senses,
      pos: senses[0]?.pos || 'n.',
      zh: senses[0]?.zh || '',
      emoji: senses[0]?.emoji || '✨',
    };
  }

  // 数组形态：['spring', '/sprɪŋ/', [[pos, zh, emoji, ipa?], ...]] 或 ['panda', '/.../', 'n.', '熊猫', '🐼']
  const [en, ipa, third, fourth, fifth] = raw;
  const senses = Array.isArray(third)
    ? third.map(([pos, zh, emoji, senseIpa]) => ({
        pos,
        zh: String(zh).trim(),
        emoji: emoji || '✨',
        ...(senseIpa ? { ipa: senseIpa } : {}),
      }))
    : [{ pos: third, zh: String(fourth).trim(), emoji: fifth || '✨' }];

  return {
    id,
    en,
    ipa,
    stage,
    zone,
    tier,
    polysemy: senses.length > 1,
    senses,
    pos: senses[0].pos,
    zh: senses[0].zh,
    emoji: senses[0].emoji,
  };
}

export const MAX_TIER = 14;

const POS_EMOJI = {
  'n.': '📘',
  'v.': '⚡',
  'adj.': '✨',
  'adv.': '🧭',
  'prep.': '📍',
  'conj.': '🔗',
  'pron.': '👤',
  'num.': '🔢',
};

export const WORDS = [];
export const WORDS_BY_STAGE = {};
export const WORDS_BY_TIER = {};
export const ALL_SENSES = []; // [{ word, sense }]
export const STAGES = [];

const WORDS_BY_ID = new Map();
const WORDS_EN_SET = new Set();
const SENSES_BY_POS = Object.create(null);
const SENSES_BY_TIER_POS = Object.create(null);

for (let t = 1; t <= MAX_TIER; t++) {
  WORDS_BY_TIER[t] = [];
  SENSES_BY_TIER_POS[t] = Object.create(null);
}

function registerWord(w) {
  const key = w.en.toLowerCase();
  if (WORDS_EN_SET.has(key)) return false;
  WORDS_EN_SET.add(key);
  WORDS_BY_ID.set(w.id, w);
  WORDS.push(w);
  const isExpression = w.zone >= 6;
  const tierArr = !isExpression ? WORDS_BY_TIER[w.tier] : null;
  if (tierArr) tierArr.push(w);
  const tierPosMap = SENSES_BY_TIER_POS[w.tier];
  for (const sense of w.senses) {
    const item = { word: w, sense };
    ALL_SENSES.push(item);
    if (!SENSES_BY_POS[sense.pos]) SENSES_BY_POS[sense.pos] = [];
    SENSES_BY_POS[sense.pos].push(item);
    if (tierPosMap) {
      if (!tierPosMap[sense.pos]) tierPosMap[sense.pos] = [];
      tierPosMap[sense.pos].push(item);
    }
  }
  return true;
}

for (let st = 1; st <= TOTAL_STAGES; st++) {
  const zone = Math.ceil(st / 10);
  const tier = computeStageTier(st);
  const entries = (RAW_STAGES[st] || []).map((raw, idx) => normalizeEntry(raw, st, idx));
  WORDS_BY_STAGE[st] = entries;
  for (const w of entries) registerWord(w);
  STAGES.push({
    stage: st,
    zone,
    title: STAGE_TITLES[st] || `赛段 ${st}`,
    tier,
    wordCount: entries.length,
    polysemyCount: entries.filter((w) => w.polysemy).length,
    ready: entries.length >= 4,
  });
}

/* ------------------------------------------------------------------ */
/* 扩展词库异步分片加载（data/vocab-ext-1..4.json，总规模 14,000 词）    */
/* ------------------------------------------------------------------ */

let extLoaded = false;
let extPromise = null;
let extSeq = 0;

function hydrateExtendedTuple(row) {
  const [tierRaw, en, ipaRaw, third, fourth] = row;
  const tier = clamp(Number(tierRaw) || 1, 1, MAX_TIER);
  const formatIpa = (v) => (v ? (String(v).startsWith('/') ? String(v) : `/${v}/`) : '');
  const ipa = formatIpa(ipaRaw);
  const senses = Array.isArray(third)
    ? third.map(([pos, zh, senseIpa]) => ({
        pos,
        zh: String(zh).trim(),
        emoji: POS_EMOJI[pos] || '✨',
        ...(senseIpa ? { ipa: formatIpa(senseIpa) } : {}),
      }))
    : [{
        pos: third,
        zh: String(fourth).trim(),
        emoji: POS_EMOJI[third] || '✨',
      }];

  return {
    id: `E${String(++extSeq).padStart(5, '0')}`,
    en,
    ipa,
    stage: 0,
    zone: 0,
    tier,
    rank: extSeq, // 分片内按 Tier+词频排序的全局序号，供关卡词池滑动窗口用
    polysemy: senses.length > 1,
    senses,
    pos: senses[0].pos,
    zh: senses[0].zh,
    emoji: senses[0].emoji,
  };
}

export function registerExtendedShards(shardArrays) {
  let added = 0;
  for (const rows of shardArrays) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const w = hydrateExtendedTuple(row);
      if (registerWord(w)) added++;
    }
  }
  extLoaded = true;
  return added;
}

export function isExtendedVocabLoaded() {
  return extLoaded;
}

export function getTotalWordCount() {
  return WORDS.length;
}

export function loadExtendedVocab() {
  if (extLoaded) return Promise.resolve(WORDS.length);
  if (extPromise) return extPromise;
  const urls = [1, 2, 3, 4].map((i) => `./data/vocab-ext-${i}.json?v=2`);
  extPromise = Promise.all(
    urls.map((url) =>
      fetch(url).then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        return res.json();
      }),
    ),
  )
    .then((shards) => {
      registerExtendedShards(shards);
      return WORDS.length;
    })
    .catch((err) => {
      console.warn('[Vocab] 扩展词库加载失败，回退至核心词库：', err);
      extPromise = null;
      return WORDS.length;
    });
  return extPromise;
}

/* 兼容旧接口常量映射 */
export const LEVEL_NAMES = Object.fromEntries(
  STAGES.map((s) => [s.stage, `第 ${s.stage} 关 · ${s.title}`]),
);

/* ------------------------------------------------------------------ */
/* 查询接口                                                            */
/* ------------------------------------------------------------------ */

export function getZoneMeta(zoneId) {
  return ZONES.find((z) => z.id === Number(zoneId)) || ZONES[0];
}

export function getStageMeta(stage) {
  return STAGES[clamp(Number(stage) || 1, 1, TOTAL_STAGES) - 1];
}

export function isStageReady(stage) {
  const meta = getStageMeta(stage);
  return !!(meta && meta.ready);
}

export function getWordsByStage(stage) {
  return WORDS_BY_STAGE[clamp(Number(stage) || 1, 1, TOTAL_STAGES)] || [];
}

/** 兼容旧版调用名 */
export const getWordsByLevel = getWordsByStage;

/* ------------------------------------------------------------------ */
/* 关卡词池扩容（1~50 关覆盖 5000+ 词，难度平滑递进）                  */
/* 每关 = 本关精选核心词（锚点）+ 扩展词库滑动窗口随机抽取。          */
/* 窗口按词频序号滑动：第 1 关只出最常用约 800 词（Tier 1），         */
/* 随关卡推进窗口后移，第 50 关窗口落在 Tier 5；1~50 关窗口并集      */
/* = 核心 640 词 + 扩展 Tier 1~5 过滤后约 4580 词 ≈ 5220 词。        */
/* 功能词（代词/介词/连词）不进关卡池，避免 be/of 这类题。            */
/* 51~80 关短语/习语/俚语区保持原精选词池不变。                       */
/* ------------------------------------------------------------------ */

const STAGE_POOL_MAX_TIER = 5;
const STAGE_POOL_WINDOW = 800;
const STAGE_CORE_DRAW = 5;
let stagePoolExtCache = null;

function stagePoolExtWords() {
  if (!extLoaded) return [];
  if (stagePoolExtCache) return stagePoolExtCache;
  stagePoolExtCache = WORDS
    .filter((w) => w.zone === 0 && w.tier <= STAGE_POOL_MAX_TIER
      && !['pron.', 'prep.', 'conj.'].includes(w.senses[0]?.pos))
    .sort((a, b) => (a.tier - b.tier) || ((a.rank || 0) - (b.rank || 0)));
  return stagePoolExtCache;
}

/** 某关的完整候选词池（核心词 + 滑动窗口扩展词）；51~80 关为原精选池。 */
export function getStageWordPool(stage) {
  const st = clamp(Number(stage) || 1, 1, TOTAL_STAGES);
  const core = getWordsByStage(st);
  if (st > 50) return core;
  const ext = stagePoolExtWords();
  if (!ext.length) return core;
  const start = Math.round(((st - 1) / 49) * Math.max(0, ext.length - STAGE_POOL_WINDOW));
  return [...core, ...ext.slice(start, start + STAGE_POOL_WINDOW)];
}

/** 1~50 关词池并集大小（扩展词库加载后有效）。 */
export function getStagePoolCoverage() {
  const seen = new Set();
  for (let st = 1; st <= 50; st++) {
    for (const w of getStageWordPool(st)) seen.add(w.en.toLowerCase());
  }
  return seen.size;
}

/**
 * 从关卡词池随机抽 count 题：核心精选词约 1/3 作锚点，其余从滑动窗口抽；
 * 优先抽未认识的词（knownSet 为小写英文集合），重刷不断遇到新词，
 * 池内未认识词不足时才回填已认识词。扩展词库未加载时回退核心池。
 */
export function drawStageWords(stage, count = 15, knownSet = null) {
  const st = clamp(Number(stage) || 1, 1, TOTAL_STAGES);
  const core = getWordsByStage(st);
  const preferUnknown = (arr) => {
    const mixed = shuffle(arr);
    if (!knownSet || !knownSet.size) return mixed;
    return [
      ...mixed.filter((w) => !knownSet.has(w.en.toLowerCase())),
      ...mixed.filter((w) => knownSet.has(w.en.toLowerCase())),
    ];
  };
  if (st > 50 || !stagePoolExtWords().length) {
    return preferUnknown(core).slice(0, Math.min(count, core.length));
  }
  const pool = getStageWordPool(st);
  const extWindow = pool.slice(core.length);
  const coreDraw = preferUnknown(core).slice(0, Math.min(STAGE_CORE_DRAW, count));
  const extDraw = preferUnknown(extWindow).slice(0, count - coreDraw.length);
  return shuffle([...coreDraw, ...extDraw]);
}

/** 按难度 Tier 取词池（若某 Tier 词量不足，自动平滑回退到最近邻非空 Tier） */
export function getWordsByTier(tier) {
  const target = clamp(Math.round(tier) || 1, 1, MAX_TIER);
  if (WORDS_BY_TIER[target]?.length >= 4) return WORDS_BY_TIER[target];
  for (let d = 1; d < MAX_TIER; d++) {
    if (WORDS_BY_TIER[target - d]?.length >= 4) return WORDS_BY_TIER[target - d];
    if (WORDS_BY_TIER[target + d]?.length >= 4) return WORDS_BY_TIER[target + d];
  }
  return WORDS;
}

export function getWordById(id) {
  return WORDS_BY_ID.get(id) || null;
}

/* ------------------------------------------------------------------ */
/* 防冲突多义词智能出题引擎                                            */
/* ------------------------------------------------------------------ */

function splitGlossTokens(zh) {
  return String(zh)
    .replace(/（[^）]*）|\([^)]*\)/g, '')
    .split(/[；;、/，,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitGlossParts(zh) {
  return String(zh)
    .split(/[；;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function pickSingleGloss(zh) {
  const parts = splitGlossParts(zh);
  return parts.length > 1 ? pick(parts) : (parts[0] || String(zh).trim());
}

/**
 * 为目标单词生成 4 选 1 题目：
 * 1. 多义词随机（或按 opts.senseIndex 指定）锁定其中一个释义作为唯一目标答案，题干同步暴露该释义的词性 & 音标；
 * 2. 将该单词旗下的【全部正确释义及其近义子词元】列入严格黑名单，生成 3 个干扰项时彻底剔除，杜绝选项歧义；
 * 3. 优先抽取同关卡 -> 同赛区 -> 全局词池中【相同词性】的干扰释义，强化词性辨析。
 */
export function makeQuestion(word, opts = {}) {
  const count = opts.optionCount || 4;
  const senses = word.senses && word.senses.length
    ? word.senses
    : [{ pos: word.pos, zh: word.zh, emoji: word.emoji }];

  const senseIndex = typeof opts.senseIndex === 'number'
    ? clamp(opts.senseIndex, 0, senses.length - 1)
    : randInt(0, senses.length - 1);
  const targetSense = senses[senseIndex];

  // 严格排除集合：目标词的所有正确释义全文 + 拆分核心义项词元
  const forbiddenZh = new Set(senses.map((s) => s.zh.trim()));
  const forbiddenTokens = new Set();
  for (const s of senses) {
    for (const tk of splitGlossTokens(s.zh)) forbiddenTokens.add(tk);
  }

  // 错题复现时传入上次提示过的确切释义（targetZh），必须原样用作正确选项，
  // 不能再随机抽同一义项的另一个子释义（如「观看；注视」提示观看、复现却考注视）。
  const glossParts = splitGlossParts(targetSense.zh);
  const targetDisplayZh = (typeof opts.targetZh === 'string' && glossParts.includes(opts.targetZh))
    ? opts.targetZh
    : pickSingleGloss(targetSense.zh);
  const usedZh = new Set(forbiddenZh);
  usedZh.add(targetDisplayZh);
  const targetEnLower = word.en.toLowerCase();

  const isSafeCandidate = (candWord, candSense) => {
    if (!candWord || !candSense) return false;
    if (candWord.id === word.id || candWord.en.toLowerCase() === targetEnLower) return false;
    const zh = candSense.zh.trim();
    if (usedZh.has(zh) || forbiddenZh.has(zh)) return false;
    const tokens = splitGlossTokens(zh);
    for (const tk of tokens) {
      if (forbiddenTokens.has(tk)) return false;
    }
    return true;
  };

  const pools = [];
  if (word.stage > 0) {
    const stageSenses = [];
    for (const w of getWordsByStage(word.stage)) {
      for (const s of w.senses) if (s.pos === targetSense.pos) stageSenses.push({ word: w, sense: s });
    }
    if (stageSenses.length) pools.push(stageSenses);
  }

  const sameTierSamePos = SENSES_BY_TIER_POS[word.tier]?.[targetSense.pos];
  if (sameTierSamePos?.length) pools.push(sameTierSamePos);
  if (word.stage === 0) {
    const prevTierPos = SENSES_BY_TIER_POS[word.tier - 1]?.[targetSense.pos];
    const nextTierPos = SENSES_BY_TIER_POS[word.tier + 1]?.[targetSense.pos];
    if (prevTierPos?.length) pools.push(prevTierPos);
    if (nextTierPos?.length) pools.push(nextTierPos);
  }
  const globalSamePos = SENSES_BY_POS[targetSense.pos];
  if (globalSamePos?.length) pools.push(globalSamePos);
  pools.push(ALL_SENSES);

  const distractors = [];
  const usedWordIds = new Set([word.id]);
  const needed = count - 1;

  const tryPick = (cw, cs) => {
    if (usedWordIds.has(cw.id)) return;
    if (!isSafeCandidate(cw, cs)) return;
    const candDisplayZh = shuffle(splitGlossParts(cs.zh)).find((g) => !usedZh.has(g));
    if (!candDisplayZh) return;
    usedZh.add(cs.zh.trim());
    usedZh.add(candDisplayZh);
    usedWordIds.add(cw.id);
    distractors.push({ zh: candDisplayZh, emoji: cs.emoji, pos: cs.pos, correct: false });
  };

  for (const pool of pools) {
    if (!pool || !pool.length) continue;
    if (pool.length <= 48) {
      for (const { word: cw, sense: cs } of shuffle(pool)) {
        if (distractors.length >= needed) break;
        tryPick(cw, cs);
      }
    } else {
      const probes = Math.min(pool.length, 120);
      const triedIdx = new Set();
      for (let i = 0; i < probes && distractors.length < needed; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        if (triedIdx.has(idx)) continue;
        triedIdx.add(idx);
        const { word: cw, sense: cs } = pool[idx];
        tryPick(cw, cs);
      }
      if (distractors.length < needed) {
        const start = Math.floor(Math.random() * pool.length);
        for (let off = 0; off < Math.min(pool.length, 200) && distractors.length < needed; off++) {
          const { word: cw, sense: cs } = pool[(start + off) % pool.length];
          tryPick(cw, cs);
        }
      }
    }
    if (distractors.length >= needed) break;
  }

  const options = [
    { zh: targetDisplayZh, emoji: targetSense.emoji, pos: targetSense.pos, correct: true },
    ...distractors,
  ];
  const mixed = shuffle(options);

  return {
    word,
    targetSense: {
      pos: targetSense.pos,
      zh: targetDisplayZh,
      emoji: targetSense.emoji,
      ipa: targetSense.ipa || word.ipa,
    },
    senseIndex,
    isPolysemy: senses.length > 1,
    options: mixed,
    answerIndex: mixed.findIndex((o) => o.correct),
  };
}

export function makeQuestionById(id, opts) {
  const w = getWordById(id);
  return w ? makeQuestion(w, opts) : null;
}

export function randomWord(stage = null) {
  return stage ? pick(getWordsByStage(stage)) : pick(WORDS);
}
