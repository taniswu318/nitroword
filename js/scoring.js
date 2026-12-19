/**
 * scoring.js — 兴奋度 E、多巴胺马力值 HP、Combo 5500ms 时间窗、CAT 词汇量评估
 * 与 SPEC.md 第 4 节公式一一对应。
 */

import { clamp } from './core.js';

/** Tier 1~14 对应真实词库累计词量（每档 1,000 词，总词库 14,000 词） */
export const TIER_VOCAB = [
  1000, 2000, 3000, 4000,
  5000, 6000, 7000, 8000,
  9000, 10000, 11000, 12000,
  13000, 14000,
];
export const MAX_TIER = TIER_VOCAB.length;
export const WORDS_PER_TIER = 1000;
export const MAX_VOCAB = MAX_TIER * WORDS_PER_TIER;

const TIER_DIFF = Array.from({ length: MAX_TIER }, (_, i) => -2.6 + i * 0.4);
const IRT_A = 1.35;
const IRT_C = 0.25;
const GRID_N = 129;
const GRID_MIN = -4.6;
const GRID_STEP = 0.075;
const THETA_GRID = Array.from({ length: GRID_N }, (_, i) => GRID_MIN + i * GRID_STEP);

export const COMBO_WINDOW_MS = 5500;
export const HP_BASE = 2.0; // 100 HP
export const HP_CAP = 9.08; // ≈ 1.2 亿 HP
export const HP_STEP = 0.16;

/* ------------------------------------------------------------------ */
/* 兴奋度 E                                                            */
/* ------------------------------------------------------------------ */

/** 锦标赛：E = 0.08 + 0.92 * (i/(N-1))^1.25 */
export function championshipE(index, total = 15) {
  const p = total <= 1 ? 1 : clamp(index / (total - 1), 0, 1);
  return 0.08 + 0.92 * Math.pow(p, 1.25);
}

/** 加时赛：每完成 k 题，E = 1.0 + min(0.5, floor(k/2)*0.1) */
export function overdriveE(k) {
  return 1.0 + Math.min(0.5, Math.floor(k / 2) * 0.1);
}

/**
 * 无尽赛：每 10 题完成一次 0.2 → 1.2 的波浪高潮，底线随赛段抬高。
 * @param {number} lap 已完成赛段数
 * @param {number} qInLap 当前赛段内第几题（0~9）
 * @param {number} combo 当前连击
 */
export function endlessE(lap, qInLap, combo = 0) {
  const phase = clamp(qInLap / 10, 0, 1);
  const wave = Math.sin(phase * Math.PI); // 0 → 1 → 0
  const baseline = Math.min(0.52, 0.2 + lap * 0.07);
  const comboBoost = Math.min(0.22, combo * 0.014);
  return clamp(baseline + wave * 0.85 + comboBoost, 0.08, 1.5);
}

/** Gear = clamp(1 + floor(E * 8), 1, 9) */
export function gearFromE(E) {
  return clamp(1 + Math.floor(E * 8), 1, 9);
}

/* ------------------------------------------------------------------ */
/* 多巴胺马力值 HP                                                     */
/* ------------------------------------------------------------------ */

export class HPState {
  constructor() {
    this.L = HP_BASE;
    this.lastBand = 1;
  }

  reset() {
    this.L = HP_BASE;
    this.lastBand = 1;
  }

  /** 答对一次：ΔL = 0.16 * (1 + min(1.2, combo/15)) */
  onCorrect(combo = 0) {
    const multiplier = 1 + Math.min(1.2, combo / 15);
    this.L = Math.min(HP_CAP, this.L + HP_STEP * multiplier);
    return this.checkBandCross();
  }

  get value() {
    return Math.pow(10, this.L);
  }

  get band() {
    const v = this.value;
    if (v >= 1e8) return 8;
    if (v >= 1e7) return 7;
    if (v >= 1e6) return 6;
    if (v >= 1e5) return 5;
    if (v >= 1e4) return 4;
    return Math.max(1, Math.floor(v / 100));
  }

  /** 返回跨越到的新量级（0 表示未跨越） */
  checkBandCross() {
    const b = this.band;
    if (b !== this.lastBand) {
      const old = this.lastBand;
      this.lastBand = b;
      return b > old ? b : 0;
    }
    return 0;
  }

  display() {
    return formatHP(this.value);
  }
}

const BAND_SUFFIX = ['', '', '', '', '万', '十万', '百万', '千万', '亿'];

export function formatHP(v) {
  if (v < 1e4) return `${Math.round(v).toLocaleString('en-US')} HP`;
  let div;
  let idx;
  if (v < 1e5) { div = 1e4; idx = 4; }
  else if (v < 1e6) { div = 1e5; idx = 5; }
  else if (v < 1e7) { div = 1e6; idx = 6; }
  else if (v < 1e8) { div = 1e7; idx = 7; }
  else { div = 1e8; idx = 8; }
  return `${(v / div).toFixed(1)}${BAND_SUFFIX[idx]} HP`;
}

/* ------------------------------------------------------------------ */
/* Combo 时间窗                                                        */
/* ------------------------------------------------------------------ */

export class ComboWindow {
  constructor(duration = COMBO_WINDOW_MS) {
    this.baseDuration = duration;
    this.duration = duration;
    this.left = duration;
    this.active = false;
  }

  reset(durationMs = this.baseDuration) {
    this.duration = Math.max(1000, Number(durationMs) || this.baseDuration);
    this.left = this.duration;
    this.active = true;
  }

  cancel() {
    this.active = false;
    this.left = 0;
  }

  /** @returns {boolean} 是否在本帧刚好超时 */
  update(dtMs) {
    if (!this.active) return false;
    this.left -= dtMs;
    if (this.left <= 0) {
      this.left = 0;
      this.active = false;
      return true;
    }
    return false;
  }

  get ratio() {
    return clamp(this.left / this.duration, 0, 1);
  }
}

/* ------------------------------------------------------------------ */
/* 严谨 CAT 动态词汇量评估（121 点贝叶斯 IRT 3PL + 25% 盲猜率纠偏）     */
/* ------------------------------------------------------------------ */

function logisticKnow(theta, b) {
  return 1 / (1 + Math.exp(-IRT_A * (theta - b)));
}

function vocabAtTheta(theta) {
  let sum = 0;
  for (let i = 0; i < MAX_TIER; i++) {
    sum += WORDS_PER_TIER * logisticKnow(theta, TIER_DIFF[i]);
  }
  return clamp(Math.round(sum), 0, MAX_VOCAB);
}

export class CAT {
  constructor() {
    this.reset();
  }

  reset() {
    this.tier = 1;
    this.answered = 0;
    this.correct = 0;
    this.dontKnowCount = 0;

    const mu0 = -3.0;
    const sigma0 = 1.35;
    this.post = new Float64Array(GRID_N);
    let sum = 0;
    for (let i = 0; i < GRID_N; i++) {
      const z = (THETA_GRID[i] - mu0) / sigma0;
      const w = Math.exp(-0.5 * z * z);
      this.post[i] = w;
      sum += w;
    }
    for (let i = 0; i < GRID_N; i++) this.post[i] /= sum;
    this.mu = mu0;
    this.sigma = sigma0;
  }

  /**
   * 贝叶斯 3PL 后验更新（扣除 4 选 1 的 25% 盲猜下限；dontKnow 不计盲猜红利）
   * @param {boolean} firstTryCorrect
   * @param {{tier?: number, dontKnow?: boolean}} opts
   * @returns {{tier:number, changed:number}}
   */
  record(firstTryCorrect, opts = {}) {
    const before = this.tier;
    const itemTier = clamp(Math.round(opts.tier || this.tier), 1, MAX_TIER);
    const dontKnow = !!opts.dontKnow;
    const b = TIER_DIFF[itemTier - 1];

    this.answered++;
    if (dontKnow) this.dontKnowCount++;
    else if (firstTryCorrect) this.correct++;

    let sum = 0;
    for (let i = 0; i < GRID_N; i++) {
      const pKnow = logisticKnow(THETA_GRID[i], b);
      let like;
      if (dontKnow) like = 1 - pKnow;
      else if (firstTryCorrect) like = IRT_C + (1 - IRT_C) * pKnow;
      else like = (1 - IRT_C) * (1 - pKnow);
      const val = this.post[i] * Math.max(1e-9, like);
      this.post[i] = val;
      sum += val;
    }

    let mu = 0;
    for (let i = 0; i < GRID_N; i++) {
      this.post[i] /= sum;
      mu += THETA_GRID[i] * this.post[i];
    }
    let variance = 0;
    for (let i = 0; i < GRID_N; i++) {
      const d = THETA_GRID[i] - mu;
      variance += d * d * this.post[i];
    }
    this.mu = mu;
    this.sigma = Math.sqrt(variance);

    // 选择信息量峰值附近难度（b_target ≈ mu + 0.15），单题步进限制在 [-2, +1] 且答错/不认识不升档
    const targetB = this.mu + 0.15;
    let nextTier = 1;
    let bestDist = Infinity;
    for (let t = 1; t <= MAX_TIER; t++) {
      const dist = Math.abs(TIER_DIFF[t - 1] - targetB);
      if (dist < bestDist) {
        bestDist = dist;
        nextTier = t;
      }
    }
    const maxStep = firstTryCorrect && !dontKnow ? 1 : 0;
    nextTier = clamp(nextTier, before - 2, before + maxStep);
    this.tier = clamp(nextTier, 1, MAX_TIER);

    return { tier: this.tier, changed: this.tier - before };
  }

  /** 基于后验保守能力点（mu - 0.65*sigma）对 14 频段真实掌握概率积分，0 起步并随答题平滑收敛 */
  estimate() {
    if (this.answered === 0 || this.correct === 0) return 0;
    const thetaHat = this.mu - 0.65 * this.sigma;
    const ramp = Math.min(1, this.answered / 5);
    return Math.round(vocabAtTheta(thetaHat) * ramp);
  }

  get confidence() {
    return clamp(Math.round((1 - Math.min(1, this.sigma / 1.35)) * 100), 5, 99);
  }

  get errorMargin() {
    const low = vocabAtTheta(this.mu - this.sigma);
    const high = vocabAtTheta(this.mu + this.sigma);
    return Math.max(50, Math.round((high - low) / 100) * 50);
  }

  get accuracy() {
    return this.answered ? this.correct / this.answered : 0;
  }
}

/* ------------------------------------------------------------------ */
/* 锦标赛计分                                                          */
/* ------------------------------------------------------------------ */

export const BASE_SCORE = 100;
export const OVERDRIVE_MS = 30000;
export const UNLOCK_THRESHOLD = 0.8;

/** 加时赛第 k 题（0 起始）得分：10 + 5*k */
export function overdriveScore(k) {
  return 10 + 5 * k;
}

export function canUnlockOverdrive(firstTryCorrect, total) {
  return firstTryCorrect / total >= UNLOCK_THRESHOLD;
}
