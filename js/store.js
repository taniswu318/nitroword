/**
 * store.js — localStorage 本地存档、解锁进度与错题复习池
 */

const KEY = 'nitroword.v1.profile';

export const CARS = [
  { id: 'hw-twinflame', name: '双擎烈焰', en: 'Twin Flame', shape: 'muscle', palette: ['#ff7a18', '#1b6fff'], desc: '经典风火轮橙蓝涂装 · 外露镀铬双机械增压器' },
  { id: 'hw-boneshaker', name: '骷髅咆哮', en: 'Bone Shaker GT', shape: 'muscle', palette: ['#d8d8dc', '#e63946'], desc: '美式狂野肌肉车 · 侧排气管 · 火焰拉花' },
  { id: 'gt-porsche', name: '911 GT3 RS', en: 'GT3 RS', shape: 'hyper', palette: ['#e01b24', '#f2f2f2'], desc: '卫红 / 迈阿密蓝 · 巨型鹅颈碳纤维尾翼' },
  { id: 'jdm-gtr', name: 'Skyline GT-R R34', en: 'GT-R R34', shape: 'muscle', palette: ['#5b2a86', '#39c5f3'], desc: '午夜紫 / 海湾蓝 · 霓虹底盘灯 · 大星形轮毂' },
  { id: 'gt-hyper', name: '勒芒幻影', en: 'Le Mans Hypercar', shape: 'hyper', palette: ['#1b2b5a', '#24d6c4'], desc: '流线型座舱 · 鲨鱼鳍导流板' },
  { id: 'hw-cyber', name: '赛博激光', en: 'Cyber Blade', shape: 'wedge', palette: ['#10131f', '#ff2bd6'], desc: '未来楔形概念超跑 · 贯穿式霓虹灯带' },
  { id: 'f1-apex', name: '传奇方程式', en: 'Apex GP', shape: 'f1', palette: ['#e10600', '#ffd400'], desc: '开放式车轮 · 空气动力学鼻锥' },
  { id: 'hw-dragon', name: '黄金暴龙', en: 'Golden Rex', shape: 'hyper', palette: ['#ffd54a', '#b8860b'], desc: '终极隐藏款 · 全金电镀涂装 · 龙翼尾翼' },
];

export const PARTS = {
  paint: [
    { id: 'flame-orange', name: '烈焰橙', color: '#ff7a18' },
    { id: 'gulf-blue', name: '海湾竞速蓝', color: '#1b6fff' },
    { id: 'neon-green', name: '赛道荧光绿', color: '#7cff3f' },
    { id: 'black-gold', name: '暗夜黑金', color: '#c8a23a' },
    { id: 'midnight-purple', name: '午夜赛博紫', color: '#9b4dff' },
    { id: 'rainbow', name: '彩虹幻彩', color: 'rainbow' },
  ],
  spoiler: [
    { id: 'stock', name: '原厂尾翼' },
    { id: 'gt-wing', name: 'GT 鹅颈大尾翼' },
    { id: 'rocket-wing', name: '风火轮双层火箭翼' },
    { id: 'cyber-blade', name: '赛博光刃尾翼' },
  ],
  wheels: [
    { id: 'five-spoke', name: '五辐竞速轮' },
    { id: 'bbs-gold', name: 'BBS 金色网状轮' },
    { id: 'flame-blade', name: '火焰刀锋轮' },
    { id: 'neon-disc', name: '霓虹发光封闭轮' },
  ],
  flame: [
    { id: 'blue', name: '高压蓝火', color: '#38bdf8' },
    { id: 'violet', name: '紫罗兰等离子火', color: '#b14cff' },
    { id: 'gold', name: '黄金烈焰', color: '#ffc42e' },
    { id: 'rainbow', name: '彩虹音爆火', color: 'rainbow' },
  ],
};

const DEFAULT_PROFILE = () => ({
  bestVocab: 0,
  bestHP: 100,
  bestScore: 0,
  totalQuestions: 0,
  unlockedCars: ['hw-twinflame'],
  unlockedParts: {
    paint: ['flame-orange'],
    spoiler: ['stock'],
    wheels: ['five-spoke'],
    flame: ['blue'],
  },
  equipped: {
    car: 'hw-twinflame',
    paint: 'flame-orange',
    spoiler: 'stock',
    wheels: 'five-spoke',
    flame: 'blue',
  },
  wrongPool: [],      // { id, dueAt, misses }
  settings: { sound: true, voice: true, motion: true },
});

export class Store {
  constructor() {
    this.data = this.load();
  }

  load() {
    const def = DEFAULT_PROFILE();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        unlockedParts: { ...def.unlockedParts, ...(parsed.unlockedParts || {}) },
        equipped: { ...def.equipped, ...(parsed.equipped || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) },
        wrongPool: Array.isArray(parsed.wrongPool) ? parsed.wrongPool : [],
        unlockedCars: Array.isArray(parsed.unlockedCars) ? parsed.unlockedCars : def.unlockedCars,
      };
    } catch (err) {
      console.warn('[Store] 存档读取失败，已重置：', err);
      return def;
    }
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[Store] 存档写入失败：', err);
    }
  }

  /* -------------------------- 记录与成就 -------------------------- */

  recordResult({ vocab = 0, hp = 100, score = 0, questions = 0 } = {}) {
    this.data.bestVocab = Math.max(this.data.bestVocab, Math.round(vocab));
    this.data.bestHP = Math.max(this.data.bestHP, Math.round(hp));
    this.data.bestScore = Math.max(this.data.bestScore, Math.round(score));
    this.data.totalQuestions += questions;
    this.save();
  }

  /* -------------------------- 解锁与装备 -------------------------- */

  hasCar(id) { return this.data.unlockedCars.includes(id); }
  hasPart(cat, id) { return (this.data.unlockedParts[cat] || []).includes(id); }

  unlockCar(id) {
    if (this.hasCar(id)) return false;
    this.data.unlockedCars.push(id);
    this.save();
    return true;
  }

  unlockPart(cat, id) {
    if (!PARTS[cat] || this.hasPart(cat, id)) return false;
    this.data.unlockedParts[cat].push(id);
    this.save();
    return true;
  }

  equip(cat, id) {
    if (cat === 'car' ? !this.hasCar(id) : !this.hasPart(cat, id)) return false;
    this.data.equipped[cat] = id;
    this.save();
    return true;
  }

  get equipped() { return this.data.equipped; }

  /** 返回下一个尚未解锁的奖励，节点/空投统一调用 */
  grantNextUnlock(seed = 0) {
    const parts = [];
    for (const cat of ['paint', 'spoiler', 'wheels', 'flame']) {
      for (const p of PARTS[cat]) if (!this.hasPart(cat, p.id)) parts.push({ cat, id: p.id, name: p.name });
    }
    const cars = CARS.filter((c) => !this.hasCar(c.id)).map((c) => ({ cat: 'car', id: c.id, name: c.name }));
    const pool = parts.length ? parts : cars;
    if (!pool.length) return { cat: 'car', id: 'hw-dragon', name: '全部已解锁', already: true };
    const reward = pool[seed % pool.length];
    if (reward.cat === 'car') this.unlockCar(reward.id);
    else this.unlockPart(reward.cat, reward.id);
    return reward;
  }

  /* -------------------------- 错题复习池 -------------------------- */

  /** 答错入池：设定在后续 3~6 题后复现 */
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

  /** 取当前该复现的错题（不删除，由主循环决定何时清除） */
  dueReviews(atIndex) {
    return this.data.wrongPool.filter((w) => w.dueAt <= atIndex);
  }

  /** 复习答对：移出池子 */
  resolveReview(wordId) {
    this.data.wrongPool = this.data.wrongPool.filter((w) => w.id !== wordId);
    this.save();
  }

  get wrongCount() { return this.data.wrongPool.length; }

  /* -------------------------- 设置 -------------------------- */

  setSetting(key, value) {
    this.data.settings[key] = !!value;
    this.save();
    return this.data.settings[key];
  }

  get settings() { return this.data.settings; }

  reset() {
    this.data = DEFAULT_PROFILE();
    this.save();
  }
}
