/**
 * bg.js — 动态赛道背景层：Gear 1~9 随兴奋度 E 递进的街机视觉舞台
 * Gear 1~2：起步巡航（星夜都市天际线 + 透视竞速沥青赛道 + 经典红白路肩）
 * Gear 3~4：涡轮介入（动态向后飞掠的放射速度线 Speed Lines）
 * Gear 5~6：氮气加速（立体多边形霓虹流光隧道 + 赛道能量网格）
 * Gear 7~8：红线狂暴（BPM 底鼓节拍脉冲环 + 紫金高能天际与远景光柱）
 * Gear 9 / OVERDRIVE：超音速冲线（全屏彩虹音爆流光 Sonic Boom + 极速光锥）
 * Reach 听牌时刻：四周渐进压暗 + 双束金色舞台聚光灯锁定中央单词卡 + 地面黄金光环
 */

import { clamp, lerp, rand, randInt } from './core.js';

export class Background {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 0;
    this.h = 0;
    this.gear = 1;
    this.E = 0.08;
    this.offset = 0;
    this.time = 0;
    this.reach = 0;       // 0~1 聚光灯平滑插值强度
    this.reachTarget = 0;
    this.pulses = [];
    this.speedLines = [];
    this.finishFlash = 0;

    for (let i = 0; i < 84; i++) {
      this.speedLines.push({
        a: rand(0, Math.PI * 2),
        r: rand(0.04, 1),
        len: rand(0.06, 0.26),
        speed: rand(0.45, 1.25),
        hue: randInt(0, 4),
      });
    }
  }

  resize(w, h, dpr = 1) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setGear(gear) { this.gear = clamp(gear, 1, 9); }
  setE(E) { this.E = E; }
  setReach(on) { this.reachTarget = on ? 1 : 0; }
  pulse() { this.pulses.push({ r: 0, a: 0.85 }); }
  flashFinish() { this.finishFlash = 1; }

  update(dt) {
    this.time += dt;
    const speed = 0.28 + this.gear * 0.14 + this.E * 0.65;
    this.offset = (this.offset + dt * speed) % 1;
    this.reach = lerp(this.reach, this.reachTarget, 1 - Math.exp(-7 * dt));
    this.finishFlash = Math.max(0, this.finishFlash - dt * 1.4);

    // Gear 7+ 自动随音乐底鼓节拍产生微弱地平线脉冲
    if (this.gear >= 7) {
      const bpm = this.gear >= 9 ? 134 : 128;
      const beatPeriod = 60 / bpm;
      if (Math.floor(this.time / beatPeriod) !== Math.floor((this.time - dt) / beatPeriod)) {
        if (this.pulses.length < 4) this.pulses.push({ r: 0, a: 0.45 });
      }
    }

    for (const p of this.pulses) {
      p.r += dt * (0.85 + this.gear * 0.06);
      p.a -= dt * 0.82;
    }
    this.pulses = this.pulses.filter((p) => p.a > 0);
  }

  draw() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    if (!w || !h) return;
    const cx = w * 0.5;
    const hy = h * 0.41;
    const g = this.gear;

    // ---- 1. 天空与赛道远景天幕 ----
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (g >= 9) {
      // Gear 9 超音速彩虹幻彩天幕
      const hueShift = (this.time * 90) % 360;
      sky.addColorStop(0, `hsl(${hueShift}, 72%, 12%)`);
      sky.addColorStop(0.41, `hsl(${(hueShift + 55) % 360}, 82%, 22%)`);
      sky.addColorStop(0.75, '#120724');
      sky.addColorStop(1, '#04020a');
    } else if (g >= 7) {
      sky.addColorStop(0, '#1a0526');
      sky.addColorStop(0.41, '#4c0d52');
      sky.addColorStop(0.75, '#17092c');
      sky.addColorStop(1, '#04020c');
    } else if (g >= 5) {
      sky.addColorStop(0, '#051833');
      sky.addColorStop(0.41, '#103e68');
      sky.addColorStop(0.75, '#091430');
      sky.addColorStop(1, '#03060f');
    } else {
      sky.addColorStop(0, '#051220');
      sky.addColorStop(0.41, '#102c44');
      sky.addColorStop(0.75, '#071424');
      sky.addColorStop(1, '#03070e');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 地平线落日 / 能量核心光球
    const sunR = Math.min(w, h) * (0.16 + this.E * 0.06);
    const sunGrad = ctx.createRadialGradient(cx, hy, 2, cx, hy, sunR * 2.4);
    if (g >= 9) {
      sunGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
      sunGrad.addColorStop(0.3, 'rgba(255,213,74,0.55)');
      sunGrad.addColorStop(0.65, 'rgba(255,43,214,0.28)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (g >= 7) {
      sunGrad.addColorStop(0, 'rgba(255,213,74,0.55)');
      sunGrad.addColorStop(0.45, 'rgba(255,43,214,0.32)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      sunGrad.addColorStop(0, `rgba(53,214,255,${0.32 + this.E * 0.18})`);
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // ---- 2. Gear 9 全屏彩虹音爆光环与极速流光带 (Rainbow Sonic Boom) ----
    if (g >= 9 || this.E >= 0.96) {
      this._drawRainbowSonicBoom(ctx, cx, hy, w, h);
    }

    // ---- 3. 霓虹流光隧道（Gear 5+）----
    if (g >= 5) {
      this._drawTunnel(ctx, cx, hy, w, h);
    }

    // ---- 4. 透视赛道沥青路面 + 路肩 (Curbs) ----
    const roadTopW = w * 0.042;
    const roadBotW = w * 0.98;
    const road = ctx.createLinearGradient(0, hy, 0, h);
    road.addColorStop(0, '#111827');
    road.addColorStop(0.5, '#0b101d');
    road.addColorStop(1, '#04060c');
    ctx.fillStyle = road;
    ctx.beginPath();
    ctx.moveTo(cx - roadTopW, hy);
    ctx.lineTo(cx + roadTopW, hy);
    ctx.lineTo(cx + roadBotW, h);
    ctx.lineTo(cx - roadBotW, h);
    ctx.closePath();
    ctx.fill();

    // 赛道两侧透视交替红白/霓虹路肩 (Rumble Strips)
    const segs = 14;
    for (let i = 0; i < segs; i++) {
      const p1 = ((i + this.offset * 2) % segs) / segs;
      const p2 = Math.min(1, p1 + 1 / segs);
      if (p2 <= p1) continue;
      const k1 = Math.pow(p1, 2.15);
      const k2 = Math.pow(p2, 2.15);
      const y1 = hy + k1 * (h - hy);
      const y2 = hy + k2 * (h - hy);
      const x1 = lerp(roadTopW, roadBotW, k1);
      const x2 = lerp(roadTopW, roadBotW, k2);
      const curbW1 = Math.max(2, k1 * 26);
      const curbW2 = Math.max(2.5, k2 * 26);

      const isEven = i % 2 === 0;
      if (g >= 9) {
        const hue = (i * 36 + this.time * 240) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 60%, ${0.4 + k1 * 0.5})`;
      } else if (g >= 5) {
        ctx.fillStyle = isEven
          ? (g >= 7 ? 'rgba(255,43,214,0.82)' : 'rgba(53,214,255,0.82)')
          : 'rgba(240,248,255,0.75)';
      } else {
        ctx.fillStyle = isEven ? 'rgba(255,122,24,0.78)' : 'rgba(240,248,255,0.68)';
      }

      // 左路肩
      ctx.beginPath();
      ctx.moveTo(cx - x1, y1);
      ctx.lineTo(cx - x1 - curbW1, y1);
      ctx.lineTo(cx - x2 - curbW2, y2);
      ctx.lineTo(cx - x2, y2);
      ctx.closePath();
      ctx.fill();

      // 右路肩
      ctx.beginPath();
      ctx.moveTo(cx + x1, y1);
      ctx.lineTo(cx + x1 + curbW1, y1);
      ctx.lineTo(cx + x2 + curbW2, y2);
      ctx.lineTo(cx + x2, y2);
      ctx.closePath();
      ctx.fill();
    }

    // 车道中心与双侧透视分道虚线
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const p = ((i + this.offset) % 14) / 14;
      const k1 = Math.pow(p, 2.1);
      const k2 = Math.pow(Math.min(1, p + 0.038), 2.1);
      const y1 = hy + k1 * (h - hy);
      const y2 = hy + k2 * (h - hy);

      ctx.strokeStyle = g >= 9
        ? `hsla(${(p * 360 + this.time * 220) % 360}, 95%, 68%, ${0.35 + k1 * 0.55})`
        : `rgba(255,255,255,${0.2 + k1 * 0.35})`;
      ctx.lineWidth = 1.5 + k1 * 3.5;

      // 中线
      ctx.beginPath();
      ctx.moveTo(cx, y1);
      ctx.lineTo(cx, y2);
      ctx.stroke();

      // 左右辅线
      const lx1 = lerp(roadTopW * 0.45, roadBotW * 0.42, k1);
      const lx2 = lerp(roadTopW * 0.45, roadBotW * 0.42, k2);
      ctx.beginPath();
      ctx.moveTo(cx - lx1, y1);
      ctx.lineTo(cx - lx2, y2);
      ctx.moveTo(cx + lx1, y1);
      ctx.lineTo(cx + lx2, y2);
      ctx.stroke();
    }

    // 横向透视速度网格线
    for (let i = 0; i < 12; i++) {
      const p = ((i + this.offset) % 12) / 12;
      const k = Math.pow(p, 2.25);
      const y = hy + k * (h - hy);
      const spread = lerp(roadTopW, roadBotW, k);
      ctx.strokeStyle = g >= 7
        ? `rgba(255,90,210,${0.04 + k * 0.12})`
        : `rgba(120,210,255,${0.03 + k * 0.09})`;
      ctx.lineWidth = 1 + k * 2;
      ctx.beginPath();
      ctx.moveTo(cx - spread, y);
      ctx.lineTo(cx + spread, y);
      ctx.stroke();
    }

    // ---- 5. 速度线（Gear 3+ 动态向后飞掠）----
    if (g >= 3) {
      this._drawSpeedLines(ctx, cx, hy, w, h);
    }

    // ---- 6. 节拍脉冲环与音爆波（Gear 7+ 及答对触发）----
    ctx.save();
    for (const p of this.pulses) {
      const hue = g >= 9 ? (this.time * 260 + p.r * 180) % 360 : 46;
      ctx.strokeStyle = g >= 9
        ? `hsla(${hue}, 95%, 65%, ${p.a * 0.85})`
        : `rgba(255,213,74,${p.a * 0.75})`;
      ctx.lineWidth = 3.5 * p.a + 1;
      ctx.beginPath();
      ctx.ellipse(cx, hy + h * 0.16, w * (0.08 + p.r * 1.05), h * (0.04 + p.r * 0.52), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // ---- 7. 冲线格子旗闪光 ----
    if (this.finishFlash > 0) {
      ctx.save();
      ctx.globalAlpha = this.finishFlash * 0.52;
      const cell = 34;
      for (let x = 0; x < w; x += cell) {
        for (let y = hy; y < h; y += cell) {
          if (((x / cell | 0) + (y / cell | 0)) % 2 === 0) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, cell, cell);
          }
        }
      }
      ctx.restore();
    }

    // ---- 8. Reach 听牌时刻金色舞台聚光灯 ----
    if (this.reach > 0.01) {
      this._drawReach(ctx, cx, hy, w, h);
    }
  }

  /* -------------------------------------------------------------- */
  /* Gear 5~8 霓虹流光隧道                                           */
  /* -------------------------------------------------------------- */

  _drawTunnel(ctx, cx, hy, w, h) {
    const rings = 10;
    ctx.save();
    for (let i = 0; i < rings; i++) {
      const p = ((i + this.offset * 1.65) % rings) / rings;
      const k = Math.pow(p, 1.75);
      const rx = (0.05 + k * 1.45) * w;
      const ry = rx * 0.54;
      const alpha = (1 - p) * (this.gear >= 7 ? 0.34 : 0.24);

      if (this.gear >= 9) {
        const hue = (i * 36 + this.time * 220) % 360;
        ctx.strokeStyle = `hsla(${hue}, 95%, 64%, ${alpha * 1.35})`;
      } else if (this.gear >= 7) {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(255,43,214,${alpha})`
          : `rgba(255,213,74,${alpha})`;
      } else {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(53,214,255,${alpha})`
          : `rgba(155,77,255,${alpha})`;
      }

      ctx.lineWidth = 1.8 + (1 - p) * 5.2;
      ctx.beginPath();
      // 拱形赛博隧道门廊
      ctx.ellipse(cx, hy + h * 0.08, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* Gear 3~9 向后飞掠的速度线                                       */
  /* -------------------------------------------------------------- */

  _drawSpeedLines(ctx, cx, hy, w, h) {
    const count = this.gear >= 9 ? 80 : this.gear >= 7 ? 56 : this.gear >= 5 ? 36 : 22;
    const baseColors = [
      'rgba(53,214,255,',
      'rgba(255,255,255,',
      'rgba(255,122,24,',
      'rgba(255,43,214,',
      'rgba(124,255,63,',
    ];

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const line = this.speedLines[i];
      const p = (line.r + this.offset * line.speed * (1.1 + this.gear * 0.16)) % 1;
      const dist = Math.pow(p, 1.55);
      if (dist < 0.08) continue;

      const angle = line.a;
      const sx = cx + Math.cos(angle) * dist * w * 1.15;
      const sy = hy + Math.sin(angle) * dist * h * 1.05;
      const l = line.len * dist * w * (0.9 + this.gear * 0.08);
      const alpha = clamp(0.12 + dist * 0.55, 0, 0.85);

      if (this.gear >= 9) {
        const hue = (i * 22 + this.time * 300) % 360;
        ctx.strokeStyle = `hsla(${hue}, 95%, 68%, ${alpha})`;
      } else {
        ctx.strokeStyle = `${baseColors[line.hue % baseColors.length]}${alpha.toFixed(2)})`;
      }

      ctx.lineWidth = 1.2 + dist * (this.gear >= 7 ? 3.4 : 2.4);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(angle) * l, sy + Math.sin(angle) * l * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* Gear 9 / OVERDRIVE 全屏彩虹音爆流光 (Full-Screen Rainbow Boom)  */
  /* -------------------------------------------------------------- */

  _drawRainbowSonicBoom(ctx, cx, hy, w, h) {
    ctx.save();
    // 1. 16 道旋转彩虹音爆光楔
    const wedges = 16;
    const maxR = Math.hypot(w, h);
    for (let i = 0; i < wedges; i++) {
      const a1 = (i / wedges) * Math.PI * 2 + this.time * 0.85;
      const a2 = a1 + (Math.PI / wedges) * 0.75;
      const hue = (i * (360 / wedges) + this.time * 220) % 360;
      const grad = ctx.createRadialGradient(cx, hy, w * 0.05, cx, hy, maxR * 0.85);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.45, `hsla(${hue}, 95%, 60%, 0.11)`);
      grad.addColorStop(1, `hsla(${(hue + 40) % 360}, 95%, 55%, 0.24)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, hy);
      ctx.arc(cx, hy, maxR, a1, a2);
      ctx.closePath();
      ctx.fill();
    }

    // 2. 周期性向外扩散的彩虹音爆马赫环
    for (let k = 0; k < 3; k++) {
      const p = ((this.time * 1.15 + k / 3) % 1);
      const r = Math.pow(p, 1.4) * Math.max(w, h) * 0.75;
      const hue = (p * 360 + this.time * 180) % 360;
      ctx.strokeStyle = `hsla(${hue}, 100%, 70%, ${(1 - p) * 0.5})`;
      ctx.lineWidth = 3 + (1 - p) * 6;
      ctx.beginPath();
      ctx.arc(cx, hy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* Reach 听牌时刻（第 5/10/15 题）：背景压暗 + 双金色聚光灯锁定卡片 */
  /* -------------------------------------------------------------- */

  _drawReach(ctx, cx, hy, w, h) {
    const a = this.reach;
    const targetY = h * 0.34; // 单词主卡片中心高度
    ctx.save();

    // 1. 全屏四周深邃压暗，仅留中央黄金视觉焦点窗口
    const dark = ctx.createRadialGradient(cx, targetY, w * 0.09, cx, targetY, w * 0.78);
    dark.addColorStop(0, `rgba(0, 0, 0, ${0.1 * a})`);
    dark.addColorStop(0.55, `rgba(3, 5, 12, ${0.68 * a})`);
    dark.addColorStop(1, `rgba(2, 4, 10, ${0.88 * a})`);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);

    // 2. 左右双束交叉金色舞台探照聚光锥锁定单词卡片
    const sway = Math.sin(this.time * 3.2) * w * 0.025;
    for (const side of [-1, 1]) {
      const originX = cx + side * w * 0.34;
      const beam = ctx.createLinearGradient(originX, 0, cx, targetY + h * 0.22);
      beam.addColorStop(0, `rgba(255, 225, 110, ${0.28 * a})`);
      beam.addColorStop(0.65, `rgba(255, 213, 74, ${0.16 * a})`);
      beam.addColorStop(1, 'rgba(255, 213, 74, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(originX - w * 0.03, 0);
      ctx.lineTo(originX + w * 0.03, 0);
      ctx.lineTo(cx + w * 0.24 + sway * side, targetY + h * 0.22);
      ctx.lineTo(cx - w * 0.24 + sway * side, targetY + h * 0.22);
      ctx.closePath();
      ctx.fill();
    }

    // 3. 锁定单词卡片的旋转黄金准星环与赛车蓄力地面光圈
    ctx.translate(cx, targetY);
    ctx.rotate(this.time * 0.9);
    ctx.strokeStyle = `rgba(255, 213, 74, ${0.42 * a})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w * 0.32, 230), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }
}
