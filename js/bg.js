/**
 * bg.js — 横版 2.5D 街机侧视竞速动态背景（Side-View 2.5D Parallax Arcade Stage）
 * 与朝右飞驰的正侧面赛车（+X 方向）视角完全统一：所有景物、路面、路肩、灯柱与速度线均按多级视差从右向左（-X）高速飞掠。
 *
 * 视差层级（由远及近，从右向左滚动速度递进）：
 *   Layer 0 (0.04x)：深空星穹 + 赛博落日能量核心光球 + 节拍脉冲光环
 *   Layer 1 (0.14x)：远景赛博山脉 / 合成波山形网格剪影
 *   Layer 2 (0.34x)：中景赛博大都会摩天楼群天际线 + 霓虹窗阵与广告牌 + 动态光轨残影 (Gear 3+)
 *   Layer 3 (0.68x)：近景高架桥跨线拱门 / 发光路灯柱 + Gear 6~9 超音速霓虹光速隧道拱廊
 *   Layer 4 (1.00x)：底部 2.5D 横版透视沥青赛道 + 远近双侧红白/霓虹防撞护栏 + 路面标线 + 彩虹能量反射光带 (Gear 6+)
 *   Layer 5 (1.35x)：前景横向破风速度线与流光残影
 *
 * 档位氛围递进（Gear 1~9）：
 *   Gear 1~2：夜晚赛博都市公路 + 细腻横向速度线
 *   Gear 3~5：路面两侧护栏亮起霓虹流光，背景出现动态光轨残影
 *   Gear 6~9 / OVERDRIVE：全屏进入超音速霓虹光速隧道氛围，路面出现彩虹能量反射光带，保留节拍脉冲光环与 Reach 聚光灯听牌压暗效果
 */

import { clamp, lerp, rand, randInt } from './core.js';

export class Background {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.gear = 1;
    this.E = 0.08;
    this.speedKmh = 110;
    this.boostPulse = 0;   // 氮气喷射/脉冲瞬时增速系数
    this.scroll = 0;       // 累计横向主里程（像素基准）
    this.time = 0;
    this.reach = 0;        // 0~1 Reach 听牌聚光灯平滑插值
    this.reachTarget = 0;
    this.pulses = [];
    this.finishFlash = 0;

    // 星空层
    this.stars = Array.from({ length: 56 }, () => ({
      x: rand(0, 1),
      y: rand(0.03, 0.54),
      s: rand(0.8, 2.2),
      twinkle: rand(0, Math.PI * 2),
      speed: rand(0.02, 0.06),
    }));

    // 远景赛博山脉顶点（周期循环）
    this.mountainPeaks = [
      0.22, 0.48, 0.31, 0.68, 0.42, 0.85, 0.52, 0.36,
      0.74, 0.28, 0.62, 0.92, 0.44, 0.58, 0.25, 0.64,
    ];

    // 中景赛博摩天楼天际线（预生成固定周期模板，保证无缝循环）
    this.citySpan = 1800;
    this.buildings = [];
    let bx = 0;
    while (bx < this.citySpan) {
      const bw = randInt(46, 108);
      const bh = randInt(65, 220);
      const spire = Math.random() > 0.62 ? randInt(18, 46) : 0;
      const hueType = randInt(0, 3);
      const winRows = Math.floor(bh / 18);
      const winCols = Math.max(2, Math.floor(bw / 16));
      const lightBands = Math.random() > 0.45;
      this.buildings.push({
        x: bx,
        w: bw - 4,
        h: bh,
        spire,
        hueType,
        winRows,
        winCols,
        lightBands,
      });
      bx += bw;
    }

    // 动态背景光轨残影（Gear 3+ 启用）
    this.lightTrails = Array.from({ length: 32 }, () => ({
      x: rand(0, 1),
      y: rand(0.18, 0.72),
      len: rand(0.08, 0.24),
      thick: rand(1.2, 3.6),
      speed: rand(0.55, 1.15),
      colorIdx: randInt(0, 4),
    }));

    // 全屏横向速度线（Gear 1~2 细腻，Gear 3~9 密集狂飙）
    this.speedLines = Array.from({ length: 90 }, () => ({
      x: rand(0, 1),
      y: rand(0.06, 0.96),
      len: rand(0.05, 0.22),
      speed: rand(0.75, 1.55),
      thick: rand(0.9, 2.8),
      hue: randInt(0, 4),
    }));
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
  setE(E) { this.E = clamp(E, 0, 1.2); }
  setSpeed(kmh) { this.speedKmh = kmh; }
  setReach(on) { this.reachTarget = on ? 1 : 0; }

  /** 答对 / 氮气爆发触发节拍光环与瞬时视差冲刺 */
  pulse() {
    this.pulses.push({ r: 0, a: 0.9 });
    this.boostPulse = Math.min(1.35, this.boostPulse + 0.85);
  }

  flashFinish() {
    this.finishFlash = 1;
    this.boostPulse = 1.25;
  }

  update(dt) {
    this.time += dt;
    this.boostPulse = Math.max(0, this.boostPulse - dt * 1.45);

    // 实时速度表 KM/H 与兴奋度 E、档位 Gear 严格联动：从右向左像素滚动速度
    const kmh = 60 + this.gear * 42 + this.E * 90;
    this.speedKmh = kmh;
    const basePxPerSec = (kmh * 2.85) * (1 + this.E * 0.45 + this.boostPulse * 0.78);
    this.pxPerSec = basePxPerSec;
    this.scroll += basePxPerSec * dt;

    this.reach = lerp(this.reach, this.reachTarget, 1 - Math.exp(-7 * dt));
    this.finishFlash = Math.max(0, this.finishFlash - dt * 1.4);

    // Gear 6+ 自动随底鼓节拍产生脉冲光环
    if (this.gear >= 6) {
      const bpm = this.gear >= 9 ? 136 : 128;
      const beatPeriod = 60 / bpm;
      if (Math.floor(this.time / beatPeriod) !== Math.floor((this.time - dt) / beatPeriod)) {
        if (this.pulses.length < 4) this.pulses.push({ r: 0, a: 0.5 });
      }
    }

    for (const p of this.pulses) {
      p.r += dt * (0.85 + this.gear * 0.07);
      p.a -= dt * 0.8;
    }
    this.pulses = this.pulses.filter((p) => p.a > 0);
  }

  draw() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    if (!w || !h) return;

    const g = this.gear;
    // 横版 2.5D 赛道几何基准线（避开中央题目提示文字，并留出底部状态栏安全区）
    const horizonY = h * 0.675; // 远景天际与护栏上沿分界线
    const roadTopY = h * 0.725; // 沥青路面远端上沿（红白/霓虹路肩）
    const roadBotY = h * 0.946; // 沥青路面近端下沿（红白/霓虹路肩）

    // ---- 1. 夜空与能量天幕 ----
    this._drawSky(ctx, w, h, horizonY, g);

    // ---- 2. Gear 6~9 / OVERDRIVE 超音速霓虹光速隧道天幕背景 ----
    if (g >= 6) {
      this._drawHyperspaceTunnelSky(ctx, w, h, horizonY, g);
    }

    // ---- 3. 远景赛博山脉剪影（Parallax 0.14x，从右向左） ----
    this._drawMountains(ctx, w, h, horizonY, g);

    // ---- 4. 中景赛博都市摩天楼天际线（Parallax 0.34x，从右向左） ----
    this._drawCitySkyline(ctx, w, h, horizonY, g);

    // ---- 5. Gear 3+ 背景动态霓虹光轨残影（Parallax 0.55x~0.85x，从右向左） ----
    if (g >= 3) {
      this._drawLightTrails(ctx, w, h, horizonY, roadTopY, g);
    }

    // ---- 6. 近景高速发光路灯柱 & 超音速隧道流光拱门（Parallax 0.72x，从右向左） ----
    this._drawLightPolesAndArches(ctx, w, h, horizonY, roadTopY, g);

    // ---- 7. 横跨屏幕底部的 2.5D 侧视透视赛道、标线、彩虹反射带与红白/霓虹防撞护栏 ----
    this._drawHorizontalRoad(ctx, w, h, horizonY, roadTopY, roadBotY, g);

    // ---- 8. 全屏从右向左破风速度线（Gear 1~2 细腻，Gear 3+ 凌厉，Gear 6+ 超音速） ----
    this._drawHorizontalSpeedLines(ctx, w, h, g);

    // ---- 9. 节拍脉冲光环与音爆激波（以赛车偏前侧为推进视觉中心） ----
    this._drawPulses(ctx, w, h, roadTopY, g);

    // ---- 10. 冲线黑白格子旗横掠闪光 ----
    if (this.finishFlash > 0) {
      this._drawFinishChecker(ctx, w, h, roadTopY, roadBotY);
    }

    // ---- 11. Reach 听牌时刻：四周渐进压暗 + 双束金色舞台聚光灯锁定中央单词卡 ----
    if (this.reach > 0.01) {
      this._drawReach(ctx, w * 0.5, horizonY, w, h);
    }
  }

  /* -------------------------------------------------------------- */
  /* 1. 赛博夜空、星辰与右侧地平线能量太阳                            */
  /* -------------------------------------------------------------- */

  _drawSky(ctx, w, h, horizonY, g) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (g >= 8) {
      const hueShift = (this.time * 75) % 360;
      sky.addColorStop(0, `hsl(${hueShift}, 68%, 10%)`);
      sky.addColorStop(0.45, `hsl(${(hueShift + 52) % 360}, 78%, 19%)`);
      sky.addColorStop(0.72, '#140628');
      sky.addColorStop(1, '#04020a');
    } else if (g >= 6) {
      sky.addColorStop(0, '#140524');
      sky.addColorStop(0.45, '#3b0b4e');
      sky.addColorStop(0.72, '#16092c');
      sky.addColorStop(1, '#04020c');
    } else if (g >= 3) {
      sky.addColorStop(0, '#041329');
      sky.addColorStop(0.45, '#0d3359');
      sky.addColorStop(0.72, '#08152e');
      sky.addColorStop(1, '#03060f');
    } else {
      sky.addColorStop(0, '#040f1d');
      sky.addColorStop(0.45, '#0c233a');
      sky.addColorStop(0.72, '#071220');
      sky.addColorStop(1, '#03070e');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 极远星空（缓慢从右向左飘移）
    ctx.save();
    for (const s of this.stars) {
      const sx = ((s.x * w - this.scroll * s.speed) % w + w) % w;
      const sy = s.y * horizonY;
      const alpha = 0.25 + 0.45 * Math.sin(this.time * 2.4 + s.twinkle);
      ctx.fillStyle = `rgba(220, 242, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, s.s, s.s);
    }
    ctx.restore();

    // 车头前方（偏右侧 68% 处）赛博能量落日 / 霓虹地平线核心辉光
    const sunX = w * 0.66;
    const sunY = horizonY * 0.78;
    const sunR = Math.min(w, h) * (0.22 + this.E * 0.08);
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR * 2.1);
    if (g >= 8) {
      sunGrad.addColorStop(0, 'rgba(255,255,255,0.72)');
      sunGrad.addColorStop(0.28, 'rgba(255,213,74,0.48)');
      sunGrad.addColorStop(0.62, 'rgba(255,43,214,0.28)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (g >= 6) {
      sunGrad.addColorStop(0, 'rgba(255,180,74,0.48)');
      sunGrad.addColorStop(0.45, 'rgba(255,43,214,0.28)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (g >= 3) {
      sunGrad.addColorStop(0, 'rgba(53,214,255,0.34)');
      sunGrad.addColorStop(0.5, 'rgba(155,77,255,0.16)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      sunGrad.addColorStop(0, 'rgba(53,214,255,0.22)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, horizonY + 30);
  }

  /* -------------------------------------------------------------- */
  /* 2. Gear 6~9 超音速霓虹光速隧道氛围（横向流光穹顶与彩虹能量束）     */
  /* -------------------------------------------------------------- */

  _drawHyperspaceTunnelSky(ctx, w, h, horizonY, g) {
    ctx.save();
    const isOverdrive = g >= 8 || this.E >= 0.92;
    const bandCount = isOverdrive ? 10 : 6;

    // 横贯全屏的霓虹光速隧道流光带（从右向左极速相位流动）
    for (let i = 0; i < bandCount; i++) {
      const ratio = i / bandCount;
      const yBase = horizonY * (0.08 + ratio * 0.86);
      const wave = Math.sin(this.time * 5 + i * 1.1) * 8;
      const y = yBase + wave;
      const bandH = (isOverdrive ? 16 : 10) + (1 - ratio) * 14;
      const hue = isOverdrive
        ? (i * 36 - this.time * 260) % 360
        : (i % 2 === 0 ? 192 : 312);

      const grad = ctx.createLinearGradient(0, y - bandH, 0, y + bandH);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, isOverdrive
        ? `hsla(${(hue + 360) % 360}, 95%, 62%, 0.19)`
        : `hsla(${hue}, 95%, 60%, 0.13)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.fillRect(0, y - bandH, w, bandH * 2);
    }

    // 隧道顶部与中景倾斜掠过的等离子光肋（从右向左飞掠）
    const ribSpacing = 170;
    const ribScroll = (this.scroll * 0.95) % ribSpacing;
    ctx.lineWidth = isOverdrive ? 2.6 : 1.8;
    for (let x = w + ribSpacing - ribScroll; x > -ribSpacing; x -= ribSpacing) {
      const hue = ((x * 0.4 + this.time * 220) % 360 + 360) % 360;
      ctx.strokeStyle = isOverdrive
        ? `hsla(${hue}, 95%, 65%, 0.28)`
        : 'rgba(53, 214, 255, 0.2)';
      ctx.beginPath();
      // 向左倾斜的流线拱肋，强化向右突进的速度感
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x - 65, horizonY * 0.45, x - 115, horizonY);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 3. 远景赛博山脉剪影（Parallax 0.14x）                           */
  /* -------------------------------------------------------------- */

  _drawMountains(ctx, w, h, horizonY, g) {
    const segW = 140;
    const n = this.mountainPeaks.length;
    const totalW = segW * n;
    const shift = (this.scroll * 0.14) % totalW;
    const maxPeakH = Math.min(130, horizonY * 0.34);

    ctx.save();
    const mGrad = ctx.createLinearGradient(0, horizonY - maxPeakH, 0, horizonY);
    if (g >= 6) {
      mGrad.addColorStop(0, '#2a0944');
      mGrad.addColorStop(1, '#0c041a');
    } else {
      mGrad.addColorStop(0, '#0d2238');
      mGrad.addColorStop(1, '#06101e');
    }
    ctx.fillStyle = mGrad;

    ctx.beginPath();
    ctx.moveTo(-segW, horizonY);
    const startIdx = Math.floor(shift / segW);
    const offsetPx = -(shift % segW);
    const steps = Math.ceil(w / segW) + 3;

    for (let i = 0; i <= steps; i++) {
      const idx = (startIdx + i) % n;
      const px = offsetPx + i * segW;
      const py = horizonY - this.mountainPeaks[idx] * maxPeakH;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w + segW, horizonY);
    ctx.closePath();
    ctx.fill();

    // 山脊霓虹轮廓线
    ctx.strokeStyle = g >= 8
      ? `hsla(${(this.time * 180) % 360}, 95%, 65%, 0.55)`
      : g >= 6
        ? 'rgba(255, 43, 214, 0.45)'
        : g >= 3
          ? 'rgba(53, 214, 255, 0.32)'
          : 'rgba(53, 214, 255, 0.16)';
    ctx.lineWidth = g >= 6 ? 2 : 1.3;
    ctx.stroke();
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 4. 中景赛博都市天际线（Parallax 0.34x，从右向左）                */
  /* -------------------------------------------------------------- */

  _drawCitySkyline(ctx, w, h, horizonY, g) {
    const span = this.citySpan;
    const shift = (this.scroll * 0.34) % span;
    const scaleY = clamp(horizonY / 420, 0.55, 1.15);

    ctx.save();
    for (let pass = -1; pass <= Math.ceil(w / span) + 1; pass++) {
      const baseX = pass * span - shift;
      for (const b of this.buildings) {
        const x = baseX + b.x;
        if (x + b.w < -20 || x > w + 20) continue;
        const bh = b.h * scaleY;
        const y = horizonY - bh;

        // 楼体剪影
        ctx.fillStyle = g >= 6 ? '#0c071c' : '#071120';
        ctx.fillRect(x, y, b.w, bh);

        // 楼顶边缘霓虹勾线
        const rimColors = [
          'rgba(53,214,255,0.45)',
          'rgba(255,43,214,0.45)',
          'rgba(255,122,24,0.42)',
          'rgba(255,213,74,0.42)',
        ];
        ctx.strokeStyle = g >= 3 ? rimColors[b.hueType] : 'rgba(53,214,255,0.18)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 0.5, y + 0.5, b.w - 1, bh - 1);

        // 摩天楼尖塔天线与航空信标灯
        if (b.spire > 0) {
          const sx = x + b.w * 0.5;
          const sh = b.spire * scaleY;
          ctx.strokeStyle = 'rgba(140,190,230,0.35)';
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx, y - sh);
          ctx.stroke();

          ctx.fillStyle = g >= 5 ? '#ff2bd6' : '#35d6ff';
          ctx.beginPath();
          ctx.arc(sx, y - sh, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // 赛博霓虹水平灯带或矩阵窗格
        if (b.lightBands && g >= 3) {
          const bandColor = b.hueType % 2 === 0
            ? 'rgba(53, 214, 255, 0.55)'
            : 'rgba(255, 43, 214, 0.55)';
          ctx.fillStyle = bandColor;
          for (let r = 12; r < bh - 10; r += 22) {
            ctx.fillRect(x + 5, y + r, b.w - 10, 2.5);
          }
        } else {
          const winColor = b.hueType === 0
            ? 'rgba(53, 214, 255, 0.28)'
            : b.hueType === 1
              ? 'rgba(255, 213, 74, 0.24)'
              : 'rgba(255, 43, 214, 0.25)';
          ctx.fillStyle = winColor;
          const stepY = Math.max(10, bh / Math.max(3, b.winRows));
          const stepX = Math.max(10, (b.w - 10) / Math.max(2, b.winCols));
          for (let wy = y + 8; wy < horizonY - 10; wy += stepY) {
            for (let wx = x + 6; wx < x + b.w - 8; wx += stepX) {
              if (((wx + wy) | 0) % 3 !== 0) {
                ctx.fillRect(wx, wy, 4, 5);
              }
            }
          }
        }
      }
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 5. Gear 3+ 背景动态光轨残影（Light Trails，从右向左拉出长尾）     */
  /* -------------------------------------------------------------- */

  _drawLightTrails(ctx, w, h, horizonY, roadTopY, g) {
    const palette = [
      [53, 214, 255],
      [255, 43, 214],
      [255, 122, 24],
      [255, 213, 74],
      [124, 255, 63],
    ];
    const count = g >= 7 ? 32 : g >= 5 ? 22 : 14;
    const speedFactor = 0.55 + g * 0.12 + this.E * 0.35;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const tr = this.lightTrails[i];
      const travel = this.scroll * 0.65 * tr.speed * speedFactor;
      const len = tr.len * w * (0.85 + g * 0.12);
      const span = w + len * 1.5;
      const headX = ((tr.x * span - travel) % span + span) % span - len * 0.25;
      const y = lerp(horizonY * 0.28, roadTopY - 6, tr.y);

      let rgb = palette[tr.colorIdx % palette.length];
      if (g >= 8) {
        const hue = (i * 28 + this.time * 240) % 360;
        ctx.strokeStyle = `hsla(${hue}, 95%, 65%, 0.58)`;
      } else {
        const grad = ctx.createLinearGradient(headX, y, headX + len, y);
        grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.85)`);
        grad.addColorStop(0.35, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.42)`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        ctx.strokeStyle = grad;
      }

      ctx.lineWidth = tr.thick * (g >= 6 ? 1.45 : 1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX, y);
      ctx.lineTo(headX + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 6. 近景发光路灯柱 & Gear 6+ 超音速隧道流光门廊（Parallax 0.78x）  */
  /* -------------------------------------------------------------- */

  _drawLightPolesAndArches(ctx, w, h, horizonY, roadTopY, g) {
    const spacing = 230;
    const shift = (this.scroll * 0.78) % spacing;
    const poleTopY = horizonY - Math.min(135, h * 0.22);

    ctx.save();
    for (let x = w + spacing - shift; x > -spacing; x -= spacing) {
      // 1. 赛博悬臂高架路灯柱
      ctx.strokeStyle = g >= 6 ? '#2d1646' : '#16283f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, roadTopY);
      ctx.lineTo(x, poleTopY);
      // 悬臂向赛道内侧延伸
      ctx.lineTo(x - 32, poleTopY - 8);
      ctx.stroke();

      // 灯头高光与光晕（高速下向左后方拉出残影）
      const lampX = x - 32;
      const lampY = poleTopY - 8;
      const trailW = 28 + g * 11 + this.boostPulse * 35;
      const lampColor = g >= 8
        ? `hsla(${(x + this.time * 240) % 360}, 95%, 68%, 0.85)`
        : g >= 5
          ? 'rgba(255, 43, 214, 0.85)'
          : 'rgba(53, 214, 255, 0.82)';

      // 灯头向右拖尾（由于灯柱向左飞掠，视觉残影留在右侧）
      const streak = ctx.createLinearGradient(lampX, lampY, lampX + trailW, lampY);
      streak.addColorStop(0, '#ffffff');
      streak.addColorStop(0.25, lampColor);
      streak.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = streak;
      ctx.fillRect(lampX, lampY - 3, trailW, 6);

      // 向下投射到路面的锥形光束
      const cone = ctx.createLinearGradient(lampX, lampY, lampX, roadTopY + 25);
      cone.addColorStop(0, g >= 5 ? 'rgba(255,43,214,0.16)' : 'rgba(53,214,255,0.13)');
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lampX - 4, lampY);
      ctx.lineTo(lampX + 10, lampY);
      ctx.lineTo(lampX + 52, roadTopY + 24);
      ctx.lineTo(lampX - 42, roadTopY + 24);
      ctx.closePath();
      ctx.fill();

      // 2. Gear 6~9 超音速霓虹隧道拱环门廊
      if (g >= 6) {
        const archHue = ((x * 0.5 + this.time * 220) % 360 + 360) % 360;
        ctx.strokeStyle = g >= 8
          ? `hsla(${archHue}, 95%, 64%, 0.65)`
          : 'rgba(255, 43, 214, 0.48)';
        ctx.lineWidth = g >= 8 ? 4.5 : 3;
        ctx.beginPath();
        ctx.moveTo(x + 14, roadTopY);
        ctx.lineTo(x - 16, poleTopY - 26);
        ctx.lineTo(x - 88, poleTopY - 26);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 7. 横跨底部的 2.5D 街机侧视透视赛道 + 路肩红白防撞栏 + 彩虹光带    */
  /* -------------------------------------------------------------- */

  _drawHorizontalRoad(ctx, w, h, horizonY, roadTopY, roadBotY, g) {
    const roadH = roadBotY - roadTopY;

    // ---- 7.1 远侧护栏立面（horizonY ~ roadTopY） ----
    const wallH = roadTopY - horizonY;
    const wallGrad = ctx.createLinearGradient(0, horizonY, 0, roadTopY);
    wallGrad.addColorStop(0, '#0f172a');
    wallGrad.addColorStop(1, '#060a14');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, horizonY, w, wallH);

    // 远侧防撞护栏交替色块（从右向左高速飞掠，Parallax 0.92x）
    const backCurbW = 54;
    const backShift = (this.scroll * 0.92) % (backCurbW * 2);
    for (let x = -backCurbW * 2 - backShift; x < w + backCurbW; x += backCurbW) {
      const idx = Math.round((x + backShift) / backCurbW);
      const isEven = Math.abs(idx) % 2 === 0;
      if (g >= 8) {
        const hue = ((idx * 32 + this.time * 240) % 360 + 360) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 60%, 0.85)`;
      } else if (g >= 3) {
        ctx.fillStyle = isEven
          ? (g >= 6 ? 'rgba(255, 43, 214, 0.88)' : 'rgba(53, 214, 255, 0.85)')
          : 'rgba(240, 248, 255, 0.85)';
      } else {
        // Gear 1~2 经典红白/橙白赛道路肩防撞栏
        ctx.fillStyle = isEven ? '#e11d48' : '#f1f5f9';
      }

      // 平行四边形斜切块，强化 2.5D 横向透视感
      ctx.beginPath();
      ctx.moveTo(x + 8, roadTopY - 11);
      ctx.lineTo(x + backCurbW + 8, roadTopY - 11);
      ctx.lineTo(x + backCurbW, roadTopY);
      ctx.lineTo(x, roadTopY);
      ctx.closePath();
      ctx.fill();
    }

    // 护栏顶部连续霓虹流光导轨（Gear 3+ 亮起霓虹流光）
    ctx.save();
    if (g >= 3) {
      ctx.strokeStyle = g >= 8
        ? `hsla(${(this.time * 260) % 360}, 100%, 70%, 0.95)`
        : g >= 6
          ? '#ff2bd6'
          : '#35d6ff';
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3.2;
    } else {
      ctx.strokeStyle = 'rgba(255, 122, 24, 0.65)';
      ctx.lineWidth = 2;
    }
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    ctx.lineTo(w, horizonY + 2);
    ctx.stroke();
    ctx.restore();

    // ---- 7.2 沥青赛道主路面（roadTopY ~ roadBotY） ----
    const asphalt = ctx.createLinearGradient(0, roadTopY, 0, roadBotY);
    asphalt.addColorStop(0, '#131c2e');
    asphalt.addColorStop(0.38, '#0c1322');
    asphalt.addColorStop(0.85, '#070b15');
    asphalt.addColorStop(1, '#04060c');
    ctx.fillStyle = asphalt;
    ctx.fillRect(0, roadTopY, w, roadH);

    // ---- 7.3 Gear 6~9 / OVERDRIVE 路面彩虹能量反射光带 ----
    if (g >= 6) {
      this._drawRoadRainbowReflection(ctx, w, roadTopY, roadBotY, roadH, g);
    } else if (g >= 3) {
      // Gear 3~5 路面两侧霓虹护栏漫反射流光
      const edgeGlow = ctx.createLinearGradient(0, roadTopY, 0, roadTopY + roadH * 0.45);
      edgeGlow.addColorStop(0, 'rgba(53, 214, 255, 0.22)');
      edgeGlow.addColorStop(1, 'rgba(53, 214, 255, 0)');
      ctx.fillStyle = edgeGlow;
      ctx.fillRect(0, roadTopY, w, roadH * 0.45);
    }

    // ---- 7.4 2.5D 路面横向纵向透视纹理与斜切网格线（从右向左飞掠） ----
    // 水平车道深浅质感线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (const r of [0.22, 0.5, 0.78]) {
      const ly = roadTopY + roadH * r;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(w, ly);
      ctx.stroke();
    }

    // 2.5D 透视横截面斜线（上端偏右、下端偏左，随 scroll 从右向左高速掠过）
    const gridStep = 140;
    const gridShift = this.scroll % gridStep;
    const slant = 95; // 近端比远端更靠左，形成 2.5D 侧俯视地面透视
    ctx.strokeStyle = g >= 6
      ? 'rgba(255, 90, 220, 0.14)'
      : g >= 3
        ? 'rgba(53, 214, 255, 0.11)'
        : 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = -gridStep - gridShift; x < w + gridStep + slant; x += gridStep) {
      ctx.moveTo(x + slant, roadTopY);
      ctx.lineTo(x, roadBotY);
    }
    ctx.stroke();

    // ---- 7.5 双车道高速分道虚线（按近大远小视差从右向左飞掠） ----
    const lanes = [
      { ratio: 0.34, dash: 72, gap: 58, thick: 2.6, speedMul: 0.96 },
      { ratio: 0.68, dash: 96, gap: 74, thick: 4.0, speedMul: 1.08 },
    ];
    for (const lane of lanes) {
      const ly = roadTopY + roadH * lane.ratio;
      const period = lane.dash + lane.gap;
      const shift = (this.scroll * lane.speedMul) % period;

      ctx.save();
      if (g >= 8) {
        const hue = ((ly + this.time * 240) % 360 + 360) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 68%, 0.85)`;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 10;
      } else if (g >= 5) {
        ctx.fillStyle = 'rgba(224, 250, 255, 0.78)';
        ctx.shadowColor = '#35d6ff';
        ctx.shadowBlur = 8;
      } else {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.58)';
      }

      for (let x = -period - shift; x < w + period; x += period) {
        // 虚线带轻微平行四边形透视斜切
        ctx.beginPath();
        ctx.moveTo(x + 6, ly - lane.thick * 0.5);
        ctx.lineTo(x + lane.dash + 6, ly - lane.thick * 0.5);
        ctx.lineTo(x + lane.dash, ly + lane.thick * 0.5);
        ctx.lineTo(x, ly + lane.thick * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // ---- 7.6 近侧前景红白/霓虹路肩防撞带 + 底部仪表护边（roadBotY ~ h，Parallax 1.18x） ----
    const curbH = Math.min(14, (h - roadBotY) * 0.36);
    const foreCurbW = 76;
    const foreShift = (this.scroll * 1.18) % (foreCurbW * 2);

    // 底部深色护栏底座（承托底部 KM/H 速度表与状态栏文字，确保高对比度清晰可读）
    ctx.fillStyle = '#040710';
    ctx.fillRect(0, roadBotY, w, h - roadBotY);

    for (let x = -foreCurbW * 2 - foreShift; x < w + foreCurbW; x += foreCurbW) {
      const idx = Math.round((x + foreShift) / foreCurbW);
      const isEven = Math.abs(idx) % 2 === 0;
      if (g >= 8) {
        const hue = ((idx * 36 + this.time * 260) % 360 + 360) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 58%, 0.9)`;
      } else if (g >= 3) {
        ctx.fillStyle = isEven
          ? (g >= 6 ? 'rgba(255, 43, 214, 0.9)' : 'rgba(255, 122, 24, 0.9)')
          : 'rgba(248, 250, 252, 0.88)';
      } else {
        ctx.fillStyle = isEven ? '#e11d48' : '#e2e8f0';
      }

      ctx.beginPath();
      ctx.moveTo(x + 10, roadBotY);
      ctx.lineTo(x + foreCurbW + 10, roadBotY);
      ctx.lineTo(x + foreCurbW, roadBotY + curbH);
      ctx.lineTo(x, roadBotY + curbH);
      ctx.closePath();
      ctx.fill();
    }

    // 近侧路肩上沿与下沿发光边线
    ctx.save();
    ctx.strokeStyle = g >= 6 ? '#ffd54a' : g >= 3 ? '#35d6ff' : 'rgba(255,255,255,0.45)';
    if (g >= 3) {
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 10;
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, roadBotY);
    ctx.lineTo(w, roadBotY);
    ctx.stroke();
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* Gear 6~9 / OVERDRIVE 路面彩虹能量反射光带                        */
  /* -------------------------------------------------------------- */

  _drawRoadRainbowReflection(ctx, w, roadTopY, roadBotY, roadH, g) {
    ctx.save();
    const strips = g >= 8 ? 5 : 3;
    for (let i = 0; i < strips; i++) {
      const r = (i + 0.5) / strips;
      const y = roadTopY + roadH * r;
      const bandH = roadH / strips;
      const hue = ((i * 65 - this.time * 240) % 360 + 360) % 360;

      const grad = ctx.createLinearGradient(0, y - bandH * 0.6, 0, y + bandH * 0.6);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, `hsla(${hue}, 95%, 60%, ${g >= 8 ? 0.28 : 0.17})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y - bandH * 0.6, w, bandH * 1.2);
    }

    // 高速掠过路面的横向彩虹能量脉冲条
    const pulseSpan = 320;
    const shift = (this.scroll * 1.35) % pulseSpan;
    for (let x = -pulseSpan - shift; x < w + pulseSpan; x += pulseSpan) {
      const hue = ((x * 0.4 + this.time * 300) % 360 + 360) % 360;
      const pGrad = ctx.createLinearGradient(x, 0, x + 160, 0);
      pGrad.addColorStop(0, `hsla(${hue}, 100%, 68%, 0.42)`);
      pGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(x, roadTopY + 4, 160, roadH - 8);
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 8. 全屏横向速度线（从右向左飞掠，Gear 1~2 细腻，Gear 3~9 狂飙）  */
  /* -------------------------------------------------------------- */

  _drawHorizontalSpeedLines(ctx, w, h, g) {
    const count = g >= 8 ? 85 : g >= 6 ? 60 : g >= 3 ? 38 : 18;
    const baseColors = [
      [53, 214, 255],
      [255, 255, 255],
      [255, 122, 24],
      [255, 43, 214],
      [124, 255, 63],
    ];

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const line = this.speedLines[i];
      // Gear 1~2 速度线主要分布在路面与车身高度附近，保持夜晚公路的清爽与细腻
      const yRatio = g <= 2 ? lerp(0.55, 0.95, line.y) : line.y;
      const y = yRatio * h;
      const len = line.len * w * (g <= 2 ? 0.55 : 0.85 + g * 0.11 + this.boostPulse * 0.35);
      const span = w + len * 1.6;
      const travel = this.scroll * 1.25 * line.speed;
      const x = ((line.x * span - travel) % span + span) % span - len * 0.3;

      const alpha = g <= 2
        ? 0.16 + (i % 3) * 0.06
        : clamp(0.24 + g * 0.06 + this.boostPulse * 0.2, 0.2, 0.85);

      if (g >= 8) {
        const hue = (i * 22 + this.time * 320) % 360;
        const grad = ctx.createLinearGradient(x, y, x + len, y);
        grad.addColorStop(0, `hsla(${hue}, 100%, 72%, ${alpha})`);
        grad.addColorStop(1, `hsla(${hue}, 100%, 72%, 0)`);
        ctx.strokeStyle = grad;
      } else {
        const rgb = baseColors[line.hue % baseColors.length];
        const grad = ctx.createLinearGradient(x, y, x + len, y);
        grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(2)})`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        ctx.strokeStyle = grad;
      }

      ctx.lineWidth = g <= 2 ? 1.1 : line.thick * (g >= 6 ? 1.35 : 1);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 9. 节拍脉冲光环与侧向音爆环（Sonic Boom Mach Rings）            */
  /* -------------------------------------------------------------- */

  _drawPulses(ctx, w, h, roadTopY, g) {
    if (!this.pulses.length && g < 9) return;
    ctx.save();
    // 赛车在底部中央朝右疾驰，音爆波环从车头侧向全屏扩散
    const originX = w * 0.56;
    const originY = Math.min(h - 95, roadTopY + (h - roadTopY) * 0.35);

    for (const p of this.pulses) {
      const hue = g >= 8 ? (this.time * 260 + p.r * 180) % 360 : 46;
      ctx.strokeStyle = g >= 8
        ? `hsla(${hue}, 95%, 65%, ${p.a * 0.85})`
        : g >= 6
          ? `rgba(255, 43, 214, ${p.a * 0.72})`
          : `rgba(255, 213, 74, ${p.a * 0.75})`;
      ctx.lineWidth = 3.5 * p.a + 1.2;
      ctx.beginPath();
      // 侧向椭圆马赫激波环
      ctx.ellipse(
        originX,
        originY,
        w * (0.06 + p.r * 0.75),
        h * (0.1 + p.r * 0.85),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 10. 冲线黑白格子旗闪光                                          */
  /* -------------------------------------------------------------- */

  _drawFinishChecker(ctx, w, h, roadTopY, roadBotY) {
    ctx.save();
    ctx.globalAlpha = this.finishFlash * 0.55;
    const cell = 32;
    const shift = (this.scroll * 1.1) % (cell * 2);
    for (let x = -cell * 2 - shift; x < w + cell; x += cell) {
      for (let y = roadTopY; y < roadBotY; y += cell) {
        const col = Math.floor((x + shift) / cell);
        const row = Math.floor((y - roadTopY) / cell);
        if ((col + row) % 2 === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, cell, Math.min(cell, roadBotY - y));
        }
      }
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 11. Reach 听牌时刻：背景压暗 + 双金色聚光灯锁定中央单词卡片       */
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

    // 3. 锁定单词卡片的旋转黄金准星环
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
