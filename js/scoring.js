/**
 * scoring.js — 兴奋度 E、多巴胺马力值 HP、Combo 5500ms 时间窗、CAT 词汇量评估
 * 与 SPEC.md 第 4 节公式一一对应。
 */

import { clamp } from './core.js';

/** Tier 1~16 对应词量级（Tier 3 ≈ 1400，Tier 16 最高可达 20,000 词） */
export const TIER_VOCAB = [
  500, 900, 1400, 2000,
  2800, 3600, 4600, 5800,
  7200, 8800, 10500, 12500,
  14500, 16500, 18500, 20000,
];
export const MAX_TIER = TIER_VOCAB.length;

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
    this.duration = duration;
    this.left = duration;
    this.active = false;
  }

  reset() {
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
/* CAT 动态词汇量评估（EMA + 稳定最高 Tier）                            */
/* ------------------------------------------------------------------ */

export class CAT {
  constructor() {
    this.reset();
  }

  reset() {
    this.tier = 3;          // 初始 Tier 3（约 1200 词）
    this.stableTier = 3;
    this.streak = 0;
    this.ema = TIER_VOCAB[2];
    this.answered = 0;
    this.correct = 0;
  }

  /**
   * 自适应升降档：连续首次答对 2 题升 1 档；答错降 1 档。
   * @returns {{tier:number, changed:number}} changed: +1 / -1 / 0
   */
  record(firstTryCorrect) {
    const before = this.tier;
    this.answered++;
    if (firstTryCorrect) {
      this.correct++;
      this.streak++;
      if (this.streak >= 2 && this.tier < MAX_TIER) {
        this.tier++;
        this.stableTier = Math.max(this.stableTier, this.tier);
        this.streak = 0;
      }
    } else {
      this.streak = 0;
      if (this.tier > 1) this.tier--;
    }
    this.ema = this.ema * 0.78 + TIER_VOCAB[this.tier - 1] * 0.22;
    return { tier: this.tier, changed: this.tier - before };
  }

  /** 实时预估词汇量：EMA 与稳定最高 Tier 加权 */
  estimate() {
    return Math.round(this.ema * 0.62 + TIER_VOCAB[this.stableTier - 1] * 0.38);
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
