/**
 * core.js — 统一帧时钟、缓动、弹簧物理与 Motion 数学函数
 * 零依赖。所有时间单位：dt 为秒，clock 回调中的 ms 为毫秒。
 */

/* ------------------------------------------------------------------ */
/* 基础数学                                                             */
/* ------------------------------------------------------------------ */

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
export const mapRange = (v, a1, b1, a2, b2) => lerp(a2, b2, clamp(invLerp(a1, b1, v), 0, 1));
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (min, max) => min + Math.random() * (max - min);
export const randInt = (min, max) => Math.floor(rand(min, max + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 二次贝塞尔取点，用于氮气罐飞行弧线 */
export function bezier2(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/* ------------------------------------------------------------------ */
/* 缓动函数集合（Motion Prompt 常用曲线）                               */
/* ------------------------------------------------------------------ */

export const Ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  outBounce: (t) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  /** 速度感：先猛冲后缓慢收尾 */
  driftOut: (t) => 1 - Math.pow(1 - t, 2.2) * Math.cos(t * Math.PI * 0.5),
};

/* ------------------------------------------------------------------ */
/* 统一帧时钟                                                          */
/* ------------------------------------------------------------------ */

export class Clock {
  constructor() {
    this.time = 0;
    this.dt = 0;
    this.last = 0;
    this.running = false;
    this.callbacks = new Set();
    this._loop = this._loop.bind(this);
  }

  add(cb) {
    this.callbacks.add(cb);
    return () => this.callbacks.delete(cb);
  }

  remove(cb) {
    this.callbacks.delete(cb);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
  }

  _loop(now) {
    if (!this.running) return;
    // 切后台回来时防止一帧巨大跳跃
    this.dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += this.dt;
    for (const cb of this.callbacks) {
      try {
        cb(this.dt, this.time);
      } catch (err) {
        console.error('[Clock callback]', err);
      }
    }
    requestAnimationFrame(this._loop);
  }
}

/* ------------------------------------------------------------------ */
/* Tween 管理器                                                        */
/* ------------------------------------------------------------------ */

export class TweenManager {
  constructor() {
    this.items = [];
  }

  /**
   * @param {object} obj  被补间的对象
   * @param {object} props 目标数值属性
   * @param {number} duration 秒
   * @param {function} ease 缓动函数
   * @param {function} onComplete 完成回调
   * @param {number} delay 秒
   */
  to(obj, props, duration = 0.4, ease = Ease.outCubic, onComplete = null, delay = 0, onUpdate = null) {
    const from = {};
    for (const k in props) from[k] = obj[k] ?? 0;
    const tw = { obj, from, to: props, duration: Math.max(0.001, duration), ease, onComplete, delay, elapsed: 0, onUpdate };
    this.items.push(tw);
    return tw;
  }

  /** 链式延迟执行（基于帧时钟，不受 setTimeout 节流影响） */
  wait(seconds, cb) {
    return this.to({ t: 0 }, { t: 1 }, seconds, Ease.linear, cb);
  }

  cancel(obj) {
    this.items = this.items.filter((tw) => tw.obj !== obj);
  }

  clear() {
    this.items.length = 0;
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const tw = this.items[i];
      if (tw.delay > 0) {
        tw.delay -= dt;
        continue;
      }
      tw.elapsed += dt;
      const t = clamp(tw.elapsed / tw.duration, 0, 1);
      const e = tw.ease(t);
      for (const k in tw.to) tw.obj[k] = lerp(tw.from[k], tw.to[k], e);
      if (tw.onUpdate) tw.onUpdate();
      if (t >= 1) {
        this.items.splice(i, 1);
        if (tw.onComplete) tw.onComplete();
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* 弹簧物理                                                            */
/* ------------------------------------------------------------------ */

export class Spring {
  /**
   * @param {number} value 初始值
   * @param {object} opts { stiffness, damping, mass }
   */
  constructor(value = 0, opts = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.stiffness = opts.stiffness ?? 190;
    this.damping = opts.damping ?? 17;
    this.mass = opts.mass ?? 1;
  }

  setTarget(v) {
    this.target = v;
    return this;
  }

  set(v) {
    this.value = v;
    this.velocity = 0;
    this.target = v;
    return this;
  }

  impulse(v) {
    this.velocity += v;
    return this;
  }

  update(dt) {
    // 固定子步长保证不同帧率下表现一致
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (force / this.mass) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

/** 二维弹簧（卡片磁吸碰撞用） */
export class Spring2D {
  constructor(x = 0, y = 0, opts = {}) {
    this.x = new Spring(x, opts);
    this.y = new Spring(y, opts);
  }

  setTarget(x, y) {
    this.x.setTarget(x);
    this.y.setTarget(y);
  }

  set(x, y) {
    this.x.set(x);
    this.y.set(y);
  }

  impulse(x, y) {
    this.x.impulse(x);
    this.y.impulse(y);
  }

  update(dt) {
    this.x.update(dt);
    this.y.update(dt);
  }
}

/* ------------------------------------------------------------------ */
/* 杂项                                                                */
/* ------------------------------------------------------------------ */

/** 角度插值（度），走最短路径 */
export function lerpAngle(a, b, t) {
  let d = ((b - a + 180) % 360 + 360) % 360 - 180;
  return a + d * t;
}

/** 简单的 1D 值噪声，用于速度线/隧道起伏 */
export function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}

export const formatInt = (n) => Math.round(n).toLocaleString('en-US');
