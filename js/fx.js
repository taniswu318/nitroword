/**
 * fx.js — Canvas 2D 双层多巴胺合成特效引擎
 * 1. 日常每一题：卡片磁吸碰撞闪光 & 挤压能量环 → 发光 3D 氮气罐 (NOS) 沿贝塞尔弧线带尾迹射入赛车引擎 → 排气管爆燃 + 舞台屏幕微震 (Impact Shake)。
 * 2. 节点 / 冲线 / 空投：双侧庆典彩带 (Streamers)、漫天多环烟花 (Fireworks)、风火轮彩纸 (Confetti)、金币/闪电/星星雨、传奇零件高能锻造法阵 (Forge)。
 */

import { rand, randInt, lerp, bezier2, clamp, Ease } from './core.js';

const COLORS = ['#ff7a18', '#ffd400', '#38bdf8', '#ff2bd6', '#7cff3f', '#ffffff'];

export class FX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.parts = [];
    this.cans = [];
    this.w = 0;
    this.h = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.stageEl = canvas?.parentElement || null;
  }

  resize(w, h, dpr = 1) {
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear() {
    this.parts.length = 0;
    this.cans.length = 0;
    this.shakeTime = 0;
    if (this.stageEl) this.stageEl.style.transform = '';
  }

  /* -------------------------------------------------------------- */
  /* 画面震动 (Impact Shake)                                         */
  /* -------------------------------------------------------------- */

  shake(mag = 7, dur = 0.24) {
    if (document.body.classList.contains('no-motion')) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  /* -------------------------------------------------------------- */
  /* 粒子推入器（上限保护）                                          */
  /* -------------------------------------------------------------- */

  _push(p) {
    this.parts.push({
      x: 0, y: 0, vx: 0, vy: 0, life: 1, maxLife: 1, size: 5,
      color: '#fff', rot: 0, vr: 0, gravity: 0, wind: 0, kind: 'spark', drag: 0.98,
      ...p,
    });
    if (this.parts.length > 1100) this.parts.splice(0, this.parts.length - 1100);
  }

  /* -------------------------------------------------------------- */
  /* 发射器矩阵（与赛车朝右行驶对齐：尾焰/胎烟/火花/彩带受迎面气流向左后方 -X 飘散） */
  /* -------------------------------------------------------------- */

  sparkBurst(x, y, color = '#38bdf8', count = 16, power = 1) {
    // 核心碰撞挤压高光闪爆
    this._push({ x, y, size: 26 * power, color, life: 0.22, maxLife: 0.22, kind: 'squash-flash' });
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(95, 310) * power;
      this._push({
        x, y,
        vx: Math.cos(a) * sp - rand(45, 130) * power,
        vy: Math.sin(a) * sp,
        life: rand(0.32, 0.78),
        maxLife: 0.78,
        size: rand(2.2, 5.8),
        color: i % 4 === 0 ? '#ffffff' : color,
        gravity: 200,
        wind: -260,
        kind: 'spark',
      });
    }
  }

  /** 庆典纸屑 + 流光彩带丝带（向左侧车尾方向喷射并随高速气流向后飘散） */
  confetti(x, y, count = 36) {
    for (let i = 0; i < count; i++) {
      // 喷射仰角偏向左上方（-168° ~ -62°），形成朝车尾方向飞扬的庆典流光
      const a = rand(-Math.PI * 0.94, -Math.PI * 0.34);
      const sp = rand(180, 460);
      const isRibbon = i % 4 === 0;
      this._push({
        x, y,
        vx: Math.cos(a) * sp - rand(70, 180),
        vy: Math.sin(a) * sp - rand(40, 140),
        life: rand(0.95, 1.9),
        maxLife: 1.9,
        size: isRibbon ? rand(14, 24) : rand(6, 11),
        color: COLORS[randInt(0, COLORS.length - 1)],
        rot: rand(0, 6.28),
        vr: rand(-10, 10),
        gravity: isRibbon ? 290 : 390,
        wind: -320,
        drag: 0.975,
        kind: isRibbon ? 'streamer' : 'confetti',
        history: isRibbon ? [{ x, y }] : null,
      });
    }
  }

  /** 迎面风洞庆典彩带（从前方及车尾随气流向左侧高速飞掠，Gear 5+ 专属） */
  sideStreamers(count = 14) {
    if (!this.w || !this.h) return;
    for (let side of [0, 1]) {
      // 0: 右侧前方高架迎面掠入；1: 赛车尾翼/排气管位置向左后方喷出
      const sx = side === 0 ? this.w - 16 : this.w * 0.34;
      const sy = side === 0 ? this.h * rand(0.42, 0.76) : this.h - rand(58, 105);
      for (let i = 0; i < count / 2; i++) {
        this._push({
          x: sx,
          y: sy,
          vx: -rand(260, 520),
          vy: rand(-290, -110),
          life: rand(0.9, 1.5),
          maxLife: 1.5,
          size: rand(14, 22),
          color: COLORS[randInt(0, COLORS.length - 1)],
          rot: rand(0, 6.28),
          vr: rand(-8, 8),
          gravity: 310,
          wind: -340,
          drag: 0.97,
          kind: 'streamer',
          history: [{ x: sx, y: sy }],
        });
      }
    }
  }

  /** 星星 + 金币 + 闪电粒子飞溅（Gear 7+ 红线狂暴，随车速向左后方飘移） */
  starRain(x, y, count = 20) {
    for (let i = 0; i < count; i++) {
      const roll = i % 3;
      const kind = roll === 0 ? 'star' : roll === 1 ? 'bolt' : 'coin';
      this._push({
        x: x + rand(-120, 160),
        y: y + rand(-80, 40),
        vx: rand(-220, -45),
        vy: rand(-190, 95),
        life: rand(0.75, 1.45),
        maxLife: 1.45,
        size: kind === 'coin' ? rand(8, 12) : rand(7, 14),
        color: kind === 'bolt' ? '#35d6ff' : kind === 'coin' ? '#ffd54a' : COLORS[randInt(0, COLORS.length - 1)],
        rot: rand(0, 6.28),
        vr: rand(-6, 6),
        gravity: 220,
        wind: -240,
        kind,
      });
    }
  }

  coinRain(x, y, count = 18) {
    for (let i = 0; i < count; i++) {
      this._push({
        x: x + rand(-w2(this.w), w2(this.w)),
        y: y + rand(-80, 20),
        vx: rand(-150, -35),
        vy: rand(110, 270),
        life: rand(0.85, 1.65),
        maxLife: 1.65,
        size: rand(8, 14),
        color: '#ffd54a',
        rot: rand(0, 6.28),
        vr: rand(-7, 7),
        gravity: 340,
        wind: -180,
        kind: 'coin',
      });
    }
  }

  /** 排气管氮气爆燃尾焰 + 高温胎烟（统一向左侧车尾 -X 方向高速喷射并随气流向后翻滚飘散） */
  smoke(x, y, count = 6, color = 'rgba(210,235,255,0.52)') {
    for (let i = 0; i < count; i++) {
      this._push({
        x: x + rand(-10, 6),
        y: y + rand(-6, 6),
        vx: -rand(165, 360),
        vy: rand(-48, 22),
        life: rand(0.45, 0.92),
        maxLife: 0.92,
        size: rand(11, 25),
        color,
        gravity: -28,
        wind: -320,
        kind: 'smoke',
      });
    }
  }

  /** 排气管氮气喷射火焰与火星束（命中引擎时从左侧排气管向后猛烈喷出） */
  exhaustBlast(x, y, color = '#38bdf8', count = 22) {
    this.smoke(x - 10, y + 4, 11, 'rgba(215, 240, 255, 0.55)');
    for (let i = 0; i < count; i++) {
      const sp = rand(240, 560);
      const a = Math.PI + rand(-0.32, 0.28); // 朝正左方（180°）扇形喷射
      this._push({
        x: x + rand(-8, 4),
        y: y + rand(-6, 6),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.28, 0.62),
        maxLife: 0.62,
        size: rand(3.2, 7.5),
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? color : '#ffd54a',
        gravity: 40,
        wind: -380,
        drag: 0.95,
        kind: 'spark',
      });
    }
  }

  /** 答错打滑：轮胎黑烟 + 橙红摩擦火星（统一向左侧车尾方向飞溅） */
  skid(x, y) {
    this.smoke(x, y + 10, 9, 'rgba(180,190,210,0.46)');
    for (let i = 0; i < 18; i++) {
      this._push({
        x: x + rand(-24, 24),
        y: y + rand(-8, 12),
        vx: -rand(130, 390),
        vy: rand(-175, 40),
        life: rand(0.32, 0.68),
        maxLife: 0.68,
        size: rand(3, 7),
        color: i % 2 ? '#ff7a18' : '#ffd54a',
        gravity: 320,
        wind: -280,
        kind: 'spark',
      });
    }
  }

  shockwave(x, y, color = '#ffd400', maxR = 180) {
    this._push({ x, y, size: maxR, color, life: 0.52, maxLife: 0.52, kind: 'ring' });
  }

  floatingText(x, y, text, color = '#fff', size = 28) {
    this._push({
      x, y,
      vx: 0,
      vy: -68,
      life: 1.05,
      maxLife: 1.05,
      color,
      text,
      size,
      kind: 'text',
    });
  }

  /** 漫天双环礼花弹烟花 (Dual-Ring Chrysanthemum Fireworks) */
  fireworks(x, y, count = 3) {
    for (let n = 0; n < count; n++) {
      const fx = clamp(x + rand(-w2(this.w) * 0.85, w2(this.w) * 0.85), 50, Math.max(60, this.w - 50));
      const fy = clamp(y + rand(-80, 70), 50, Math.max(60, this.h * 0.55));
      const color = COLORS[randInt(0, COLORS.length - 1)];
      const subColor = COLORS[(randInt(0, COLORS.length - 1) + 2) % COLORS.length];

      this._push({ x: fx, y: fy, size: 26, color, life: 0.26, maxLife: 0.26, kind: 'flash' });
      this.shockwave(fx, fy, color, 110);

      // 外圈菊花流光星火
      const spokes = 34;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + rand(-0.06, 0.06);
        const sp = rand(140, 320);
        this._push({
          x: fx, y: fy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: rand(0.65, 1.35),
          maxLife: 1.35,
          size: rand(2.5, 5.5),
          color: i % 3 === 0 ? '#ffffff' : color,
          gravity: 115,
          kind: 'spark',
          drag: 0.962,
        });
      }
      // 内圈金色/副色闪星
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const sp = rand(65, 130);
        this._push({
          x: fx, y: fy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: rand(0.55, 1.0),
          maxLife: 1.0,
          size: rand(5, 8),
          color: subColor,
          rot: rand(0, 6.28),
          vr: rand(-6, 6),
          gravity: 80,
          kind: 'star',
          drag: 0.96,
        });
      }
    }
  }

  /** 传奇零件高能锻造动画：能量磁吸内聚 → 六芒星机械齿轮法阵 → 金色光柱爆裂 */
  forge(x, y, color = '#ffd400', onDone = null) {
    this.shake(8, 0.3);
    // 1. 四周能量向中心坍缩汇聚
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = rand(130, 250);
      this._push({
        x: x + Math.cos(a) * r,
        y: y + Math.sin(a) * r,
        vx: -Math.cos(a) * r * 1.85,
        vy: -Math.sin(a) * r * 1.85,
        life: 0.48,
        maxLife: 0.48,
        size: rand(3.5, 6.5),
        color: i % 2 === 0 ? color : '#ffffff',
        kind: 'spark',
        gravity: 0,
        drag: 1,
      });
    }
    // 2. 锻造核心徽章法阵
    this._push({ x, y, size: 42, color, life: 1.05, maxLife: 1.05, rot: 0, vr: 3.2, kind: 'forge', onDone });
    // 3. 伴随彩带与金色星雨
    this.confetti(x, y, 28);
    this.starRain(x, y, 14);
  }

  /**
   * 选对卡片磁吸合体后：生成一管发光的 3D 氮气罐 (NOS) 沿贝塞尔弧线射入赛车引擎
   * @param {{x,y}} from 空中合体点
   * @param {{x,y}} to   底部赛车引擎点
   * @param {function} onArrive 命中引擎回调
   * @param {string} color 主光色
   */
  spawnNosCan(from, to, onArrive = null, color = '#38bdf8', exhaustTo = null) {
    // 磁吸碰撞挤压变形能量闪光 (Squash & Stretch Impact)
    this._push({ x: from.x, y: from.y, size: 54, color, life: 0.28, maxLife: 0.28, kind: 'squash-flash' });

    const sideSign = from.x >= (this.w * 0.5 || from.x) ? 1 : -1;
    const cp = {
      x: (from.x + to.x) / 2 + sideSign * rand(50, 105),
      y: (from.y + to.y) * 0.5 - rand(10, 35),
    };
    this.cans.push({
      from,
      cp,
      to,
      exhaustTo,
      t: 0,
      dur: 0.56,
      color,
      onArrive,
      trailTimer: 0,
    });
  }

  /* -------------------------------------------------------------- */
  /* 帧更新                                                          */
  /* -------------------------------------------------------------- */

  update(dt) {
    // 舞台震动衰减
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.stageEl) {
        if (this.shakeTime > 0) {
          const k = (this.shakeTime / 0.25) * this.shakeMag;
          const dx = rand(-k, k).toFixed(1);
          const dy = rand(-k, k).toFixed(1);
          this.stageEl.style.transform = `translate(${dx}px, ${dy}px)`;
        } else {
          this.stageEl.style.transform = '';
          this.shakeMag = 0;
        }
      }
    }

    // 粒子更新（叠加迎面高速气流 wind 与重力）
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === 'forge' && p.onDone) p.onDone();
        this.parts.splice(i, 1);
        continue;
      }
      if (p.wind) p.vx += p.wind * dt;
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;

      if (p.kind === 'streamer' && p.history) {
        p.history.push({ x: p.x, y: p.y });
        if (p.history.length > 7) p.history.shift();
      }
    }

    // 氮气罐贝塞尔弧线飞行与尾迹
    for (let i = this.cans.length - 1; i >= 0; i--) {
      const c = this.cans[i];
      c.t += dt / c.dur;
      c.trailTimer += dt;

      const easedT = Ease.inOutCubic(clamp(c.t, 0, 1));
      const pos = bezier2(c.from, c.cp, c.to, easedT);

      if (c.trailTimer >= 0.016) {
        c.trailTimer = 0;
        this._push({
          x: pos.x + rand(-4, 4),
          y: pos.y + rand(-4, 4),
          vx: rand(-90, -15),
          vy: rand(-35, 35),
          life: rand(0.18, 0.36),
          maxLife: 0.36,
          size: rand(3, 6.5),
          color: Math.random() > 0.35 ? c.color : '#ffffff',
          kind: 'spark',
          gravity: 0,
          wind: -180,
        });
      }

      if (c.t >= 1) {
        // 射入赛车车顶/引擎盖中心瞬间：吸收爆闪 + 爆燃火花 + 双层等离子冲击波 + 车尾排气管向左侧猛烈喷射氮气火焰与浓烟 + 屏幕微震
        this._push({ x: c.to.x, y: c.to.y, size: 42, color: c.color, life: 0.28, maxLife: 0.28, kind: 'flash' });
        this._push({ x: c.to.x, y: c.to.y, size: 58, color: c.color, life: 0.24, maxLife: 0.24, kind: 'squash-flash' });
        this.sparkBurst(c.to.x, c.to.y, c.color, 26, 1.3);
        this.shockwave(c.to.x, c.to.y, c.color, 125);
        this.shockwave(c.to.x, c.to.y, '#ffffff', 75);
        // 优先读取 SVG 排气管精确投影锚点向左侧喷射氮气尾流
        const exX = c.exhaustTo ? c.exhaustTo.x : c.to.x - 195;
        const exY = c.exhaustTo ? c.exhaustTo.y : c.to.y + 18;
        this.exhaustBlast(exX, exY, c.color, 24);
        this.shake(6.5, 0.22);
        if (c.onArrive) c.onArrive();
        this.cans.splice(i, 1);
      }
    }
  }

  /* -------------------------------------------------------------- */
  /* 渲染绘制                                                        */
  /* -------------------------------------------------------------- */

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    for (const p of this.parts) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;

      switch (p.kind) {
        case 'spark': {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'squash-flash': {
          // 磁吸碰撞挤压变形能量星芒
          const progress = 1 - a;
          const sx = progress < 0.45 ? 1.45 : 0.85;
          const sy = progress < 0.45 ? 0.65 : 1.25;
          ctx.translate(p.x, p.y);
          ctx.scale(sx, sy);
          const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          gr.addColorStop(0, '#ffffff');
          gr.addColorStop(0.45, p.color);
          gr.addColorStop(1, 'transparent');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'confetti': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(Math.cos(p.rot * 2), 1);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
          break;
        }
        case 'streamer': {
          // 飘舞的彩色庆典丝带
          if (p.history && p.history.length > 1) {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 4.5 * a + 1.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let i = 0; i < p.history.length; i++) {
              const pt = p.history[i];
              const wave = Math.sin(p.rot + i * 0.7) * 5;
              if (i === 0) ctx.moveTo(pt.x + wave, pt.y);
              else ctx.lineTo(pt.x + wave, pt.y);
            }
            ctx.stroke();
          }
          break;
        }
        case 'star': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          drawStar(ctx, 0, 0, p.size, p.size * 0.45, 5);
          break;
        }
        case 'bolt': {
          // 高压闪电粒子
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot * 0.3);
          ctx.fillStyle = '#e0faff';
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 14;
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(s * 0.2, -s);
          ctx.lineTo(-s * 0.6, s * 0.1);
          ctx.lineTo(-s * 0.05, s * 0.1);
          ctx.lineTo(-s * 0.35, s);
          ctx.lineTo(s * 0.65, -s * 0.15);
          ctx.lineTo(s * 0.05, -s * 0.15);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'coin': {
          ctx.translate(p.x, p.y);
          ctx.scale(Math.abs(Math.cos(p.rot)) * 0.72 + 0.28, 1);
          ctx.fillStyle = '#ffd54a';
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#78350f';
          ctx.font = `900 ${Math.round(p.size)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', 0, 1);
          break;
        }
        case 'smoke': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.65 - a), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'ring': {
          const r = p.size * (1 - a) + 8;
          ctx.strokeStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 14;
          ctx.lineWidth = 3.5 * a + 1;
          ctx.globalAlpha = a * 0.85;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'flash': {
          const r = p.size * (1 + (1 - a) * 3.2);
          const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          gr.addColorStop(0, '#ffffff');
          gr.addColorStop(0.35, p.color);
          gr.addColorStop(1, 'transparent');
          ctx.globalAlpha = a;
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'forge': {
          // 传奇改装零件锻造全息法阵
          const progress = 1 - a;
          const r = 24 + progress * 85;
          ctx.translate(p.x, p.y);
          // 垂直锻造光柱
          const beam = ctx.createLinearGradient(0, -140, 0, 140);
          beam.addColorStop(0, 'transparent');
          beam.addColorStop(0.5, `rgba(255,213,74,${(a * 0.45).toFixed(2)})`);
          beam.addColorStop(1, 'transparent');
          ctx.fillStyle = beam;
          ctx.fillRect(-34 * a, -140, 68 * a, 280);

          // 旋转机械外环
          ctx.rotate(p.rot);
          ctx.strokeStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 24;
          ctx.lineWidth = 3.5 * a;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // 中心锻造八芒星徽章
          ctx.fillStyle = '#ffffff';
          drawStar(ctx, 0, 0, 28 * a + 8, 12 * a + 4, 8);
          break;
        }
        case 'text': {
          const pop = a > 0.82 ? lerp(1.35, 1, (1 - a) / 0.18) : 1;
          ctx.translate(p.x, p.y);
          ctx.scale(pop, pop);
          ctx.font = `italic 900 ${p.size}px "Arial Narrow", "PingFang SC", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 5;
          ctx.strokeStyle = 'rgba(0,0,0,0.72)';
          ctx.strokeText(p.text, 0, 0);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 16;
          ctx.fillText(p.text, 0, 0);
          break;
        }
      }
      ctx.restore();
    }

    // ---- 飞行中的发光氮气加速罐 (NOS Canister) ----
    for (const c of this.cans) {
      const t = clamp(c.t, 0, 1);
      const et = Ease.inOutCubic(t);
      const p = bezier2(c.from, c.cp, c.to, et);
      const nextP = bezier2(c.from, c.cp, c.to, clamp(et + 0.03, 0, 1));
      const angle = Math.atan2(nextP.y - p.y, nextP.x - p.x);

      // 初段磁吸挤压回弹 (Squash & Stretch)
      const squash = t < 0.2 ? 1 + Math.sin((t / 0.2) * Math.PI) * 0.28 : 1;

      ctx.save();
      // 贝塞尔能量流光轨迹线
      ctx.strokeStyle = c.color;
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(c.from.x, c.from.y);
      ctx.quadraticCurveTo(c.cp.x, c.cp.y, p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      ctx.scale(squash, 1 / Math.sqrt(squash));
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 26;

      // 尾部高压等离子喷射火舌
      const jetLen = rand(22, 42);
      const jetGrad = ctx.createLinearGradient(-20, 0, -20 - jetLen, 0);
      jetGrad.addColorStop(0, '#ffffff');
      jetGrad.addColorStop(0.4, c.color);
      jetGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(-18, -7);
      ctx.lineTo(-20 - jetLen, 0);
      ctx.lineTo(-18, 7);
      ctx.closePath();
      ctx.fill();

      // 金属瓶身主体
      const grd = ctx.createLinearGradient(0, -10, 0, 10);
      grd.addColorStop(0, '#e0faff');
      grd.addColorStop(0.35, c.color);
      grd.addColorStop(0.85, '#07223b');
      grd.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = grd;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      roundRect(ctx, -18, -9.5, 34, 19, 6);
      ctx.fill();
      ctx.stroke();

      // 镀铬瓶颈与红色减压阀门头
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(15, -4.5, 5, 9);
      ctx.fillStyle = '#ff2a2a';
      ctx.beginPath();
      ctx.arc(21, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      // NOS 贴标
      ctx.fillStyle = '#04101c';
      ctx.fillRect(-10, -5.5, 20, 11);
      ctx.fillStyle = '#ffd54a';
      ctx.font = 'italic 900 8.5px "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NOS', 0, 0.5);

      ctx.restore();
    }
  }
}

/* ------------------------------------------------------------------ */

function w2(w) { return Math.max(40, w * 0.42); }

function drawStar(ctx, x, y, outer, inner, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
