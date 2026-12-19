/**
 * bg.js — 横版 2.5D 街机侧视竞速动态背景（Side-View 2.5D Parallax Arcade Stage）
 * 支持 5 大主题赛区独立场景，与朝右飞驰的正侧面赛车（+X 方向）视角完全统一：
 *   Zone 1 新手起步区（霓虹街头 · Rookie Street）  ：电光青蓝夜空 + 街头霓虹商铺/招牌/水塔 + 经典青白街灯
 *   Zone 2 峡谷漂移区（疾风山道 · Canyon Drift）   ：苍翠月夜山谷 + 双层陡峭峡谷峭壁 + 松林与急弯箭头牌 + 疾风落叶
 *   Zone 3 湾岸高速区（午夜流光 · Wangan Midnight）：午夜海港霞光 + 波光海面与港区龙门吊 + 跨海斜拉大桥 + 暖橘钠灯与高速路牌
 *   Zone 4 赛博都市区（电光天际 · Cyber Metro）    ：深紫洋红 Synthwave 落日 + 激光网格山峰 + 巨型全息摩天楼与悬浮车流
 *   Zone 5 传奇殿堂区（勒芒巅峰 · Apex Legends）   ：黑金皇家夜空与探照灯 + 巨型看台与观众闪光灯 + 维修区/计时塔/起跑龙门 + 体育场泛光灯塔
 */

import { clamp, lerp, rand, randInt } from './core.js';

const ZONE_THEMES = {
  // 1. 新手起步区 · 霓虹街头
  1: {
    skyLow: ['#041020', '#0d2844', '#081526', '#030810'],
    skyMid: ['#04162f', '#103b66', '#091833', '#030710'],
    skyHigh: ['#120829', '#321152', '#120a2c', '#04030c'],
    accent: '#35d6ff',
    accentRgb: [53, 214, 255],
    secondary: '#ff4081',
    secondaryRgb: [255, 64, 129],
    curbA: '#e11d48',
    curbB: '#f1f5f9',
    curbMidA: 'rgba(53, 214, 255, 0.88)',
    railLow: 'rgba(53, 214, 255, 0.72)',
    roadTop: '#131d30',
    roadMid: '#0c1424',
    roadBot: '#060a14',
    trails: [[53, 214, 255], [255, 64, 129], [255, 213, 74], [120, 230, 255]],
  },
  // 2. 峡谷漂移区 · 疾风山道
  2: {
    skyLow: ['#061316', '#102d28', '#0a1c19', '#040a0a'],
    skyMid: ['#071b1d', '#154236', '#0b221e', '#040b0b'],
    skyHigh: ['#0a1d26', '#1c4d3a', '#0f241f', '#04090a'],
    accent: '#7cff3f',
    accentRgb: [124, 255, 63],
    secondary: '#facc15',
    secondaryRgb: [250, 204, 21],
    curbA: '#eab308',
    curbB: '#1e293b',
    curbMidA: 'rgba(124, 255, 63, 0.88)',
    railLow: 'rgba(124, 255, 63, 0.68)',
    roadTop: '#1a2024',
    roadMid: '#12171b',
    roadBot: '#090c0f',
    trails: [[124, 255, 63], [250, 204, 21], [52, 211, 153], [255, 168, 52]],
  },
  // 3. 湾岸高速区 · 午夜流光
  3: {
    skyLow: ['#050b1c', '#132445', '#291a28', '#050712'],
    skyMid: ['#060f28', '#1a2c54', '#3d212a', '#050814'],
    skyHigh: ['#110a28', '#2e1d4c', '#4a2124', '#060612'],
    accent: '#ff7a18',
    accentRgb: [255, 122, 24],
    secondary: '#38bdf8',
    secondaryRgb: [56, 189, 248],
    curbA: '#ff7a18',
    curbB: '#f8fafc',
    curbMidA: 'rgba(255, 122, 24, 0.92)',
    railLow: 'rgba(255, 148, 48, 0.78)',
    roadTop: '#121828',
    roadMid: '#0b101d',
    roadBot: '#050810',
    trails: [[255, 122, 24], [255, 210, 100], [56, 189, 248], [255, 80, 56]],
  },
  // 4. 赛博都市区 · 电光天际
  4: {
    skyLow: ['#0b041c', '#260842', '#17062e', '#05020d'],
    skyMid: ['#120526', '#3d0a59', '#1e0838', '#05020e'],
    skyHigh: ['#1a0630', '#540d6e', '#24083e', '#060210'],
    accent: '#ff2bd6',
    accentRgb: [255, 43, 214],
    secondary: '#00e5ff',
    secondaryRgb: [0, 229, 255],
    curbA: '#ff2bd6',
    curbB: '#00e5ff',
    curbMidA: 'rgba(255, 43, 214, 0.92)',
    railLow: 'rgba(255, 43, 214, 0.8)',
    roadTop: '#18102c',
    roadMid: '#100a20',
    roadBot: '#070411',
    trails: [[255, 43, 214], [0, 229, 255], [168, 85, 247], [255, 213, 74]],
  },
  // 5. 传奇殿堂区 · 勒芒巅峰
  5: {
    skyLow: ['#0b0912', '#221826', '#1e1518', '#07050a'],
    skyMid: ['#100c18', '#2e2022', '#291c14', '#08060a'],
    skyHigh: ['#170e1c', '#422916', '#2e1d10', '#09060a'],
    accent: '#ffd54a',
    accentRgb: [255, 213, 74],
    secondary: '#ff3b5c',
    secondaryRgb: [255, 59, 92],
    curbA: '#e11d48',
    curbB: '#fef9c3',
    curbMidA: 'rgba(255, 213, 74, 0.92)',
    railLow: 'rgba(255, 213, 74, 0.78)',
    roadTop: '#1b1922',
    roadMid: '#121118',
    roadBot: '#08070c',
    trails: [[255, 213, 74], [255, 245, 200], [255, 59, 92], [255, 160, 40]],
  },
};

export class Background {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.zone = 1;
    this.gear = 1;
    this.E = 0.08;
    this.speedKmh = 110;
    this.boostPulse = 0;
    this.scroll = 0;
    this.time = 0;
    this.reach = 0;
    this.reachTarget = 0;
    this.pulses = [];
    this.finishFlash = 0;

    // 星空层
    this.stars = Array.from({ length: 58 }, () => ({
      x: rand(0, 1),
      y: rand(0.03, 0.52),
      s: rand(0.8, 2.2),
      twinkle: rand(0, Math.PI * 2),
      speed: rand(0.02, 0.06),
    }));

    // 通用远景山脉（Zone 1 / Zone 4）
    this.mountainPeaks = [
      0.22, 0.48, 0.31, 0.68, 0.42, 0.85, 0.52, 0.36,
      0.74, 0.28, 0.62, 0.92, 0.44, 0.58, 0.25, 0.64,
    ];

    // ---- Zone 1：霓虹街头低矮商铺、招牌与屋顶水塔 ----
    this.streetSpan = 1600;
    this.streetShops = [];
    let sx = 0;
    while (sx < this.streetSpan) {
      const sw = randInt(72, 136);
      const sh = randInt(56, 132);
      this.streetShops.push({
        x: sx,
        w: sw - 8,
        h: sh,
        signType: randInt(0, 3), // 0: 竖招牌, 1: 屋顶横灯箱, 2: 水塔, 3: 霓虹窗檐
        hueIdx: randInt(0, 3),
        hasAwning: Math.random() > 0.4,
      });
      sx += sw;
    }

    // ---- Zone 2：峡谷峭壁 + 山道松柏林 + 疾风落叶/萤火 ----
    this.canyonPeaksFar = [
      0.58, 0.92, 0.78, 0.42, 0.84, 0.96, 0.64, 0.48,
      0.88, 0.72, 0.38, 0.90, 0.80, 0.52, 0.86, 0.62,
    ];
    this.canyonPeaksNear = [
      0.32, 0.62, 0.54, 0.26, 0.58, 0.70, 0.42, 0.24,
      0.66, 0.48, 0.28, 0.60, 0.50, 0.34, 0.64, 0.38,
    ];
    this.pineSpan = 1200;
    this.pineTrees = [];
    for (let px = 0; px < this.pineSpan; px += randInt(28, 54)) {
      this.pineTrees.push({
        x: px,
        h: randInt(44, 110),
        w: randInt(22, 42),
        layers: randInt(3, 5),
      });
    }
    this.canyonParticles = Array.from({ length: 28 }, () => ({
      x: rand(0, 1),
      y: rand(0.16, 0.74),
      size: rand(2.2, 4.8),
      speed: rand(0.42, 0.95),
      phase: rand(0, Math.PI * 2),
      kind: Math.random() > 0.45 ? 'leaf' : 'firefly',
    }));

    // ---- Zone 3：湾岸港区远岸龙门吊与岸灯 + 海面波光 ----
    this.harborSpan = 1600;
    this.harborCranes = [];
    for (let hx = 40; hx < this.harborSpan; hx += randInt(160, 260)) {
      this.harborCranes.push({
        x: hx,
        h: randInt(58, 96),
        boom: randInt(48, 84),
        isTank: Math.random() > 0.68,
      });
    }
    this.seaGlints = Array.from({ length: 42 }, () => ({
      x: rand(0, 1),
      y: rand(0.08, 0.92),
      w: rand(16, 56),
      phase: rand(0, Math.PI * 2),
      warm: Math.random() > 0.35,
    }));

    // ---- Zone 4：超高密度赛博大都会摩天楼 + 全息屏 + 悬浮车流 ----
    this.citySpan = 1800;
    this.buildings = [];
    let bx = 0;
    while (bx < this.citySpan) {
      const bw = randInt(46, 108);
      const bh = randInt(80, 235);
      const spire = Math.random() > 0.55 ? randInt(20, 54) : 0;
      const hueType = randInt(0, 3);
      const winRows = Math.floor(bh / 16);
      const winCols = Math.max(2, Math.floor(bw / 15));
      const lightBands = Math.random() > 0.4;
      const hasHolo = Math.random() > 0.68;
      this.buildings.push({
        x: bx,
        w: bw - 4,
        h: bh,
        spire,
        hueType,
        winRows,
        winCols,
        lightBands,
        hasHolo,
      });
      bx += bw;
    }
    this.hoverTraffic = Array.from({ length: 18 }, () => ({
      x: rand(0, 1),
      y: rand(0.26, 0.78),
      speed: rand(0.28, 0.65),
      dir: Math.random() > 0.4 ? -1 : 1,
      hue: Math.random() > 0.5 ? '#00e5ff' : '#ff2bd6',
    }));

    // ---- Zone 5：勒芒/F1 传奇殿堂看台观众闪光灯 ----
    this.crowdFlashes = Array.from({ length: 46 }, () => ({
      x: rand(0, 1),
      y: rand(0.18, 0.85),
      freq: rand(2.2, 6.5),
      phase: rand(0, Math.PI * 2),
    }));

    // 动态背景光轨残影（Gear 3+ 启用）
    this.lightTrails = Array.from({ length: 32 }, () => ({
      x: rand(0, 1),
      y: rand(0.18, 0.72),
      len: rand(0.08, 0.24),
      thick: rand(1.2, 3.6),
      speed: rand(0.55, 1.15),
      colorIdx: randInt(0, 4),
    }));

    // 全屏横向速度线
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

  setZone(zone) {
    const z = Math.round(zone) || 1;
    // Zone 6(短语)->湾岸高速3, Zone 7(习语)->峡谷漂移2, Zone 8(俚语)->赛博都市4
    const map = { 6: 3, 7: 2, 8: 4 };
    this.zone = clamp(map[z] || z, 1, 5);
  }
  setGear(gear) { this.gear = clamp(gear, 1, 9); }
  setE(E) { this.E = clamp(E, 0, 1.2); }
  setSpeed(kmh) { this.speedKmh = kmh; }
  setReach(on) { this.reachTarget = on ? 1 : 0; }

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

    const kmh = 60 + this.gear * 42 + this.E * 90;
    this.speedKmh = kmh;
    const basePxPerSec = (kmh * 2.85) * (1 + this.E * 0.45 + this.boostPulse * 0.78);
    this.pxPerSec = basePxPerSec;
    this.scroll += basePxPerSec * dt;

    this.reach = lerp(this.reach, this.reachTarget, 1 - Math.exp(-7 * dt));
    this.finishFlash = Math.max(0, this.finishFlash - dt * 1.4);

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
    const z = this.zone;
    const theme = ZONE_THEMES[z] || ZONE_THEMES[1];
    const horizonY = h * 0.675;
    const roadTopY = h * 0.725;
    const roadBotY = h * 0.946;

    // 1. 赛区专属天幕 + 星空 + 天体/探照灯
    this._drawSky(ctx, w, h, horizonY, g, z, theme);

    // 2. Gear 6~9 超音速霓虹光速隧道天幕
    if (g >= 6) {
      this._drawHyperspaceTunnelSky(ctx, w, h, horizonY, g, theme);
    }

    // 3. 远景层（各赛区完全独立）
    this._drawFarLayer(ctx, w, h, horizonY, g, z, theme);

    // 4. 中景层（各赛区完全独立）
    this._drawMidLayer(ctx, w, h, horizonY, g, z, theme);

    // 5. Gear 3+ 动态霓虹光轨残影
    if (g >= 3) {
      this._drawLightTrails(ctx, w, h, horizonY, roadTopY, g, theme);
    }

    // 6. 近景赛区专属设施（路灯/山道弯牌/高速龙门/赛博拱廊/体育场泛光灯塔）
    this._drawNearStructures(ctx, w, h, horizonY, roadTopY, g, z, theme);

    // 7. 横跨底部的 2.5D 侧视透视赛道、护栏与标线
    this._drawHorizontalRoad(ctx, w, h, horizonY, roadTopY, roadBotY, g, z, theme);

    // 8. 赛区前景氛围微粒（如 Zone 2 疾风落叶与萤火）
    if (z === 2) {
      this._drawCanyonWindParticles(ctx, w, h, horizonY);
    }

    // 9. 全屏横向破风速度线
    this._drawHorizontalSpeedLines(ctx, w, h, g, theme);

    // 10. 节拍脉冲光环与音爆激波
    this._drawPulses(ctx, w, h, roadTopY, g, theme);

    // 11. 冲线黑白格子旗闪光
    if (this.finishFlash > 0) {
      this._drawFinishChecker(ctx, w, h, roadTopY, roadBotY);
    }

    // 12. Reach 听牌聚光灯
    if (this.reach > 0.01) {
      this._drawReach(ctx, w * 0.5, horizonY, w, h);
    }
  }

  /* -------------------------------------------------------------- */
  /* 1. 赛区专属天幕、星空与天象                                       */
  /* -------------------------------------------------------------- */

  _drawSky(ctx, w, h, horizonY, g, z, theme) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (g >= 8) {
      const hueShift = (this.time * 65 + z * 55) % 360;
      sky.addColorStop(0, `hsl(${hueShift}, 65%, 10%)`);
      sky.addColorStop(0.45, `hsl(${(hueShift + 48) % 360}, 74%, 18%)`);
      sky.addColorStop(0.72, theme.skyHigh[2]);
      sky.addColorStop(1, theme.skyHigh[3]);
    } else {
      const stops = g >= 6 ? theme.skyHigh : g >= 3 ? theme.skyMid : theme.skyLow;
      sky.addColorStop(0, stops[0]);
      sky.addColorStop(0.45, stops[1]);
      sky.addColorStop(0.72, stops[2]);
      sky.addColorStop(1, stops[3]);
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 星空
    ctx.save();
    for (const s of this.stars) {
      const sx = ((s.x * w - this.scroll * s.speed) % w + w) % w;
      const sy = s.y * horizonY;
      const alpha = 0.22 + 0.45 * Math.sin(this.time * 2.4 + s.twinkle);
      ctx.fillStyle = z === 5
        ? `rgba(255, 240, 195, ${alpha.toFixed(2)})`
        : `rgba(220, 242, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, s.s, s.s);
    }
    ctx.restore();

    // 各赛区标志性天体 / 天空氛围
    const sunX = w * 0.68;
    const sunY = horizonY * 0.72;
    const sunR = Math.min(w, h) * (0.2 + this.E * 0.06);

    if (z === 1) {
      // Zone 1 新手起步区：清爽青蓝城市霓虹天光
      const glow = ctx.createRadialGradient(sunX, horizonY * 0.82, 4, sunX, horizonY * 0.82, sunR * 2.1);
      glow.addColorStop(0, 'rgba(53, 214, 255, 0.28)');
      glow.addColorStop(0.5, 'rgba(53, 214, 255, 0.1)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, horizonY + 20);
    } else if (z === 2) {
      // Zone 2 峡谷漂移区：山谷清冷大圆月 + 苍翠月晕
      const moonX = w * 0.76;
      const moonY = horizonY * 0.3;
      const moonR = Math.min(w, h) * 0.068;
      const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.2);
      halo.addColorStop(0, 'rgba(220, 255, 225, 0.38)');
      halo.addColorStop(0.35, 'rgba(124, 255, 63, 0.14)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, horizonY);

      ctx.save();
      ctx.fillStyle = 'rgba(235, 255, 238, 0.88)';
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (z === 3) {
      // Zone 3 湾岸高速区：海平线琥珀橙红霞光 + 午夜残月
      const dusk = ctx.createLinearGradient(0, horizonY * 0.38, 0, horizonY);
      dusk.addColorStop(0, 'rgba(255, 122, 24, 0)');
      dusk.addColorStop(0.62, 'rgba(255, 108, 32, 0.16)');
      dusk.addColorStop(1, 'rgba(255, 160, 64, 0.34)');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, horizonY * 0.38, w, horizonY * 0.62);

      const glow = ctx.createRadialGradient(w * 0.62, horizonY * 0.82, 8, w * 0.62, horizonY * 0.82, sunR * 2.2);
      glow.addColorStop(0, 'rgba(255, 198, 108, 0.46)');
      glow.addColorStop(0.45, 'rgba(255, 100, 32, 0.2)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, horizonY + 20);
    } else if (z === 4) {
      // Zone 4 赛博都市区：Synthwave 水平切割条纹落日 + 远处直冲天际全息光柱
      const cx = w * 0.68;
      const cy = horizonY * 0.56;
      const r = Math.min(w, h) * 0.14;

      const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3.1);
      glow.addColorStop(0, 'rgba(255, 43, 214, 0.46)');
      glow.addColorStop(0.45, 'rgba(168, 85, 247, 0.22)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, horizonY);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const disk = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      disk.addColorStop(0, '#ffe066');
      disk.addColorStop(0.48, '#ff4d94');
      disk.addColorStop(1, '#a855f7');
      ctx.fillStyle = disk;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // 经典合成波水平切割缝
      ctx.fillStyle = '#190633';
      for (let i = 0; i < 6; i++) {
        const sy = cy + r * (0.08 + i * 0.155);
        const sh = 2 + i * 1.6;
        ctx.fillRect(cx - r, sy, r * 2, sh);
      }
      ctx.restore();

      // 远处缓慢飘移的全息天际光柱
      ctx.save();
      const pillarSpacing = 360;
      const pShift = (this.scroll * 0.09) % pillarSpacing;
      for (let x = w + pillarSpacing - pShift; x > -pillarSpacing; x -= pillarSpacing) {
        const pg = ctx.createLinearGradient(x, 0, x, horizonY);
        pg.addColorStop(0, 'rgba(0, 229, 255, 0)');
        pg.addColorStop(0.55, 'rgba(0, 229, 255, 0.08)');
        pg.addColorStop(1, 'rgba(255, 43, 214, 0.16)');
        ctx.fillStyle = pg;
        ctx.fillRect(x - 10, 0, 20, horizonY);
      }
      ctx.restore();
    } else if (z === 5) {
      // Zone 5 传奇殿堂区：黑金荣耀天光 + 4 道扫射体育场探照灯光束
      const aura = ctx.createRadialGradient(w * 0.5, horizonY * 0.92, 10, w * 0.5, horizonY * 0.92, Math.max(w, h) * 0.62);
      aura.addColorStop(0, 'rgba(255, 213, 74, 0.28)');
      aura.addColorStop(0.45, 'rgba(255, 140, 40, 0.12)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, horizonY + 20);

      ctx.save();
      const beams = [0.16, 0.38, 0.64, 0.86];
      for (let i = 0; i < beams.length; i++) {
        const bx = w * beams[i];
        const angle = -Math.PI / 2 + Math.sin(this.time * (0.55 + i * 0.14) + i * 1.9) * 0.44;
        const len = horizonY * 1.25;
        const spread = 0.075;
        const grad = ctx.createLinearGradient(bx, horizonY, bx + Math.cos(angle) * len, horizonY + Math.sin(angle) * len);
        grad.addColorStop(0, i % 2 === 0 ? 'rgba(255, 218, 96, 0.16)' : 'rgba(255, 250, 220, 0.13)');
        grad.addColorStop(1, 'rgba(255, 218, 96, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx, horizonY);
        ctx.lineTo(bx + Math.cos(angle - spread) * len, horizonY + Math.sin(angle - spread) * len);
        ctx.lineTo(bx + Math.cos(angle + spread) * len, horizonY + Math.sin(angle + spread) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* -------------------------------------------------------------- */
  /* 2. Gear 6~9 超音速霓虹光速隧道天幕                                */
  /* -------------------------------------------------------------- */

  _drawHyperspaceTunnelSky(ctx, w, h, horizonY, g, theme) {
    ctx.save();
    const isOverdrive = g >= 8 || this.E >= 0.92;
    const bandCount = isOverdrive ? 10 : 6;
    const [r1, g1, b1] = theme.accentRgb;
    const [r2, g2, b2] = theme.secondaryRgb;

    for (let i = 0; i < bandCount; i++) {
      const ratio = i / bandCount;
      const yBase = horizonY * (0.08 + ratio * 0.86);
      const wave = Math.sin(this.time * 5 + i * 1.1) * 8;
      const y = yBase + wave;
      const bandH = (isOverdrive ? 15 : 10) + (1 - ratio) * 13;
      const hue = (i * 36 - this.time * 260 + 360) % 360;

      const grad = ctx.createLinearGradient(0, y - bandH, 0, y + bandH);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, isOverdrive
        ? `hsla(${hue}, 95%, 62%, 0.18)`
        : i % 2 === 0
          ? `rgba(${r1}, ${g1}, ${b1}, 0.13)`
          : `rgba(${r2}, ${g2}, ${b2}, 0.13)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.fillRect(0, y - bandH, w, bandH * 2);
    }

    const ribSpacing = 175;
    const ribScroll = (this.scroll * 0.95) % ribSpacing;
    ctx.lineWidth = isOverdrive ? 2.5 : 1.7;
    for (let x = w + ribSpacing - ribScroll; x > -ribSpacing; x -= ribSpacing) {
      const hue = ((x * 0.4 + this.time * 220) % 360 + 360) % 360;
      ctx.strokeStyle = isOverdrive
        ? `hsla(${hue}, 95%, 65%, 0.26)`
        : `rgba(${r1}, ${g1}, ${b1}, 0.2)`;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x - 65, horizonY * 0.45, x - 115, horizonY);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 3. 远景层（Parallax 0.14x，按赛区定制）                           */
  /* -------------------------------------------------------------- */

  _drawFarLayer(ctx, w, h, horizonY, g, z, theme) {
    if (z === 1) {
      this._drawMountains(ctx, w, horizonY, g, this.mountainPeaks, 0.12, 0.24, '#0c2036', '#06101c', 'rgba(53, 214, 255, 0.22)');
    } else if (z === 2) {
      // 双层高耸峡谷峭壁 + 谷底飘雾
      this._drawMountains(ctx, w, horizonY, g, this.canyonPeaksFar, 0.1, 0.48, '#12312a', '#071614', 'rgba(124, 255, 63, 0.26)');
      // 峡谷流动山雾
      const mist = ctx.createLinearGradient(0, horizonY * 0.56, 0, horizonY);
      mist.addColorStop(0, 'rgba(124, 255, 63, 0)');
      mist.addColorStop(0.55, 'rgba(94, 234, 172, 0.09)');
      mist.addColorStop(1, 'rgba(12, 34, 28, 0.26)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, horizonY * 0.56, w, horizonY * 0.44);

      this._drawMountains(ctx, w, horizonY, g, this.canyonPeaksNear, 0.2, 0.34, '#0c241d', '#06110e', 'rgba(250, 204, 21, 0.22)');
    } else if (z === 3) {
      this._drawBaySeaAndHarbor(ctx, w, horizonY, g);
    } else if (z === 4) {
      // 赛博尖峰山脉 + 霓虹激光山脊线
      this._drawMountains(
        ctx, w, horizonY, g, this.mountainPeaks, 0.14, 0.36,
        '#240840', '#0a0318',
        g >= 8 ? `hsla(${(this.time * 180) % 360}, 95%, 65%, 0.58)` : 'rgba(255, 43, 214, 0.5)'
      );
    } else if (z === 5) {
      this._drawGrandstandFar(ctx, w, horizonY, g);
    }
  }

  _drawMountains(ctx, w, horizonY, g, peaks, speedMul, heightRatio, topCol, botCol, ridgeCol) {
    const segW = 135;
    const n = peaks.length;
    const totalW = segW * n;
    const shift = (this.scroll * speedMul) % totalW;
    const maxPeakH = Math.min(185, horizonY * heightRatio);

    ctx.save();
    const mGrad = ctx.createLinearGradient(0, horizonY - maxPeakH, 0, horizonY);
    mGrad.addColorStop(0, topCol);
    mGrad.addColorStop(1, botCol);
    ctx.fillStyle = mGrad;

    ctx.beginPath();
    ctx.moveTo(-segW, horizonY);
    const startIdx = Math.floor(shift / segW);
    const offsetPx = -(shift % segW);
    const steps = Math.ceil(w / segW) + 3;

    for (let i = 0; i <= steps; i++) {
      const idx = (startIdx + i) % n;
      const px = offsetPx + i * segW;
      const py = horizonY - peaks[idx] * maxPeakH;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w + segW, horizonY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ridgeCol;
    ctx.lineWidth = g >= 6 ? 2 : 1.4;
    ctx.stroke();
    ctx.restore();
  }

  /** Zone 3 远景：午夜波光海面 + 远岸港区龙门吊剪影 */
  _drawBaySeaAndHarbor(ctx, w, horizonY, g) {
    const seaTopY = horizonY * 0.72;
    const seaH = horizonY - seaTopY;

    ctx.save();
    // 远岸港区龙门吊与储油罐剪影（在海面远端）
    const span = this.harborSpan;
    const shift = (this.scroll * 0.12) % span;
    for (let pass = -1; pass <= Math.ceil(w / span) + 1; pass++) {
      const baseX = pass * span - shift;
      for (const c of this.harborCranes) {
        const x = baseX + c.x;
        if (x < -120 || x > w + 120) continue;
        if (c.isTank) {
          ctx.fillStyle = '#0c162b';
          ctx.fillRect(x, seaTopY - c.h * 0.42, 54, c.h * 0.42);
          ctx.fillStyle = 'rgba(255, 160, 70, 0.55)';
          ctx.fillRect(x + 6, seaTopY - c.h * 0.32, 42, 2);
        } else {
          // 港口集装箱龙门吊轮廓
          ctx.strokeStyle = '#182744';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x, seaTopY);
          ctx.lineTo(x + 8, seaTopY - c.h);
          ctx.lineTo(x + 28, seaTopY - c.h);
          ctx.lineTo(x + 36, seaTopY);
          // 吊臂
          ctx.moveTo(x - 16, seaTopY - c.h * 0.78);
          ctx.lineTo(x + c.boom, seaTopY - c.h * 0.92);
          // 拉索
          ctx.moveTo(x + 18, seaTopY - c.h);
          ctx.lineTo(x + c.boom, seaTopY - c.h * 0.92);
          ctx.stroke();
          // 塔顶红橙警示灯
          ctx.fillStyle = '#ff6b35';
          ctx.beginPath();
          ctx.arc(x + 18, seaTopY - c.h, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 远岸灯火地平线
    ctx.strokeStyle = 'rgba(255, 168, 76, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, seaTopY);
    ctx.lineTo(w, seaTopY);
    ctx.stroke();

    // 午夜海面渐变
    const seaGrad = ctx.createLinearGradient(0, seaTopY, 0, horizonY);
    seaGrad.addColorStop(0, '#0c1c3a');
    seaGrad.addColorStop(0.5, '#071329');
    seaGrad.addColorStop(1, '#040a18');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaTopY, w, seaH);

    // 闪烁的海面橘金/冷蓝倒影波纹
    for (const gl of this.seaGlints) {
      const gx = ((gl.x * w - this.scroll * (0.14 + gl.y * 0.16)) % w + w) % w;
      const gy = seaTopY + gl.y * seaH;
      const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 3.4 + gl.phase));
      ctx.fillStyle = gl.warm
        ? `rgba(255, 152, 56, ${(pulse * 0.42).toFixed(2)})`
        : `rgba(56, 189, 248, ${(pulse * 0.28).toFixed(2)})`;
      ctx.fillRect(gx, gy, gl.w * (0.6 + gl.y * 0.6), 2);
    }
    ctx.restore();
  }

  /** Zone 5 远景：传奇赛道巨型弧形看台 + 观众席闪光灯 */
  _drawGrandstandFar(ctx, w, horizonY, g) {
    const standSpan = 560;
    const shift = (this.scroll * 0.16) % standSpan;
    const standH = Math.min(148, horizonY * 0.34);

    ctx.save();
    for (let x = -standSpan - shift; x < w + standSpan; x += standSpan) {
      const sw = standSpan - 44;
      const topY = horizonY - standH;
      // 看台主体阶梯剪影
      const sg = ctx.createLinearGradient(0, topY, 0, horizonY);
      sg.addColorStop(0, '#1d1826');
      sg.addColorStop(1, '#0c0a12');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(x + 12, horizonY);
      ctx.lineTo(x + 28, topY + 26);
      ctx.lineTo(x + sw - 28, topY + 26);
      ctx.lineTo(x + sw - 12, horizonY);
      ctx.closePath();
      ctx.fill();

      // 弧形赛场顶棚 + 金色灯带
      ctx.strokeStyle = 'rgba(255, 213, 74, 0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 10, topY + 22);
      ctx.quadraticCurveTo(x + sw * 0.5, topY - 12, x + sw - 10, topY + 22);
      ctx.stroke();

      // 观众席水平灯带
      ctx.fillStyle = 'rgba(255, 213, 74, 0.12)';
      for (let r = 1; r <= 4; r++) {
        const ry = topY + 28 + (standH - 34) * (r / 5);
        ctx.fillRect(x + 28, ry, sw - 56, 2);
      }
    }

    // 观众席此起彼伏的相机闪光灯
    for (const fl of this.crowdFlashes) {
      const val = Math.sin(this.time * fl.freq + fl.phase);
      if (val < 0.78) continue;
      const fx = ((fl.x * w - this.scroll * 0.16) % w + w) % w;
      const fy = horizonY - standH * 0.78 + fl.y * (standH * 0.68);
      const a = (val - 0.78) / 0.22;
      ctx.fillStyle = `rgba(255, 252, 230, ${(a * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.5 + a * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 4. 中景层（Parallax 0.34x，按赛区定制）                           */
  /* -------------------------------------------------------------- */

  _drawMidLayer(ctx, w, h, horizonY, g, z, theme) {
    if (z === 1) {
      this._drawNeonStreetMid(ctx, w, horizonY, g, theme);
    } else if (z === 2) {
      this._drawCanyonForestMid(ctx, w, horizonY, g);
    } else if (z === 3) {
      this._drawWanganBridgeMid(ctx, w, horizonY, g, theme);
    } else if (z === 4) {
      this._drawCyberSkylineMid(ctx, w, horizonY, g, theme);
    } else if (z === 5) {
      this._drawApexCircuitMid(ctx, w, horizonY, g, theme);
    }
  }

  /** 高档位（6档+）中景建筑霓虹节拍呼吸色板：青色、洋红、琥珀金与当前路面主色调呼应 */
  _highGearNeonColor(idx, g, theme) {
    if (g >= 8) {
      const hue = ((this.time * 95 + idx * 52) % 360 + 360) % 360;
      return `hsl(${hue}, 96%, 64%)`;
    }
    const palette = ['#00e5ff', '#ff2bd6', '#ffb703', theme?.accent || '#35d6ff'];
    return palette[Math.abs(idx) % palette.length];
  }

  /** Zone 1 中景：霓虹街头商铺、屋顶水塔、竖向霓虹灯牌 */
  _drawNeonStreetMid(ctx, w, horizonY, g, theme) {
    const span = this.streetSpan;
    const shift = (this.scroll * 0.34) % span;
    const scaleY = clamp(horizonY / 420, 0.6, 1.12);
    const signColors = ['#35d6ff', '#ff4081', '#ffd54a', '#38ff7a'];
    const highNeon = g >= 6;
    const bpm = g >= 9 ? 136 : 128;
    const beatWave = 0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2);

    ctx.save();
    for (let pass = -1; pass <= Math.ceil(w / span) + 1; pass++) {
      const baseX = pass * span - shift;
      for (let si = 0; si < this.streetShops.length; si++) {
        const s = this.streetShops[si];
        const x = baseX + s.x;
        if (x + s.w < -40 || x > w + 40) continue;
        const sh = s.h * scaleY;
        const y = horizonY - sh;
        const col = signColors[s.hueIdx % signColors.length];
        const roofCol = highNeon ? this._highGearNeonColor(si + s.hueIdx, g, theme) : null;
        const pulseA = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2 + si * 0.9));

        // 街边建筑剪影
        ctx.fillStyle = '#081526';
        ctx.fillRect(x, y, s.w, sh);
        ctx.strokeStyle = highNeon ? 'rgba(53, 214, 255, 0.36)' : 'rgba(53, 214, 255, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 0.5, y + 0.5, s.w - 1, sh - 1);

        // 6档+ 同步点亮楼顶霓虹轮廓线并随节拍呼吸闪烁
        if (highNeon) {
          ctx.save();
          ctx.strokeStyle = roofCol;
          ctx.shadowColor = roofCol;
          ctx.shadowBlur = 10 + beatWave * 6;
          ctx.globalAlpha = pulseA;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x + 1, y + 10);
          ctx.lineTo(x + 1, y + 1);
          ctx.lineTo(x + s.w - 1, y + 1);
          ctx.lineTo(x + s.w - 1, y + 10);
          ctx.stroke();
          ctx.restore();
        }

        // 底层店面暖光橱窗与霓虹遮阳檐
        ctx.fillStyle = 'rgba(255, 224, 130, 0.2)';
        ctx.fillRect(x + 8, horizonY - 24, s.w - 16, 16);
        if (s.hasAwning) {
          ctx.fillStyle = col;
          ctx.globalAlpha = highNeon ? (0.72 + beatWave * 0.22) : 0.68;
          ctx.fillRect(x + 4, horizonY - 29, s.w - 8, 4);
          ctx.globalAlpha = 1;
        }

        // 二层小窗格（6档+ 部分窗户切换青/洋红/琥珀金呼吸霓虹灯）
        let wIdx = 0;
        for (let wy = y + 12; wy < horizonY - 38; wy += 16) {
          for (let wx = x + 10; wx < x + s.w - 14; wx += 18) {
            wIdx++;
            if (highNeon && (wIdx + si) % 3 === 0) {
              ctx.save();
              ctx.fillStyle = this._highGearNeonColor(wIdx + si, g, theme);
              ctx.globalAlpha = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(this.time * 4.2 + wIdx * 1.3 + si));
              ctx.fillRect(wx, wy, 8, 8);
              ctx.restore();
            } else {
              ctx.fillStyle = 'rgba(130, 218, 255, 0.24)';
              ctx.fillRect(wx, wy, 8, 8);
            }
          }
        }

        // 特色街头标志：竖向霓虹灯牌 / 屋顶灯箱 / 水塔
        if (s.signType === 0) {
          ctx.fillStyle = 'rgba(8, 20, 38, 0.9)';
          ctx.fillRect(x + s.w - 14, y + 8, 12, Math.min(54, sh - 20));
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(x + s.w - 14, y + 8, 12, Math.min(54, sh - 20));
          ctx.fillStyle = col;
          for (let dy = y + 14; dy < y + Math.min(56, sh - 16); dy += 9) {
            ctx.fillRect(x + s.w - 11, dy, 6, 4);
          }
        } else if (s.signType === 1) {
          // 屋顶霓虹广告灯箱
          ctx.fillStyle = 'rgba(10, 22, 42, 0.9)';
          ctx.fillRect(x + 12, y - 20, s.w - 24, 16);
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 12, y - 20, s.w - 24, 16);
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.72;
          ctx.fillRect(x + 18, y - 14, s.w - 36, 4);
          ctx.globalAlpha = 1;
        } else if (s.signType === 2) {
          // 屋顶水塔剪影
          const tx = x + s.w * 0.5;
          ctx.strokeStyle = 'rgba(120, 175, 210, 0.4)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx - 8, y);
          ctx.lineTo(tx - 6, y - 12);
          ctx.moveTo(tx + 8, y);
          ctx.lineTo(tx + 6, y - 12);
          ctx.stroke();
          ctx.fillStyle = '#0f253d';
          ctx.fillRect(tx - 10, y - 28, 20, 16);
        }
      }
    }
    ctx.restore();
  }

  /** Zone 2 中景：峡谷山林松柏剪影 + 急弯反光箭头警示牌 */
  _drawCanyonForestMid(ctx, w, horizonY, g) {
    const span = this.pineSpan;
    const shift = (this.scroll * 0.36) % span;
    const scaleY = clamp(horizonY / 420, 0.65, 1.15);

    ctx.save();
    for (let pass = -1; pass <= Math.ceil(w / span) + 1; pass++) {
      const baseX = pass * span - shift;
      for (const t of this.pineTrees) {
        const x = baseX + t.x;
        if (x + t.w < -20 || x - t.w > w + 20) continue;
        const th = t.h * scaleY;
        const tw = t.w * scaleY;

        // 松柏层叠树冠剪影
        ctx.fillStyle = '#071a14';
        for (let l = 0; l < t.layers; l++) {
          const frac = l / t.layers;
          const topY = horizonY - th * (1 - frac * 0.55);
          const botY = horizonY - th * (0.45 - frac * 0.42);
          const halfW = tw * (0.35 + frac * 0.65);
          ctx.beginPath();
          ctx.moveTo(x, topY);
          ctx.lineTo(x + halfW, botY);
          ctx.lineTo(x - halfW, botY);
          ctx.closePath();
          ctx.fill();
        }
        // 树干
        ctx.fillRect(x - 2.5, horizonY - th * 0.2, 5, th * 0.2);
      }
    }

    // 山道急弯黄黑反光箭头警示牌（>>>）
    const signSpacing = 340;
    const sShift = (this.scroll * 0.54) % signSpacing;
    for (let x = w + signSpacing - sShift; x > -signSpacing; x -= signSpacing) {
      const sy = horizonY - 34;
      // 支柱
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 12, sy + 20, 4, 16);
      ctx.fillRect(x + 52, sy + 20, 4, 16);
      // 牌面
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x, sy, 68, 22);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, sy, 68, 22);
      // 三个向右漂移箭头 >>>
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      for (let k = 0; k < 3; k++) {
        const ax = x + 12 + k * 18;
        ctx.beginPath();
        ctx.moveTo(ax, sy + 5);
        ctx.lineTo(ax + 8, sy + 11);
        ctx.lineTo(ax, sy + 17);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Zone 3 中景：湾岸跨海斜拉大桥主塔与放射状钢索 */
  _drawWanganBridgeMid(ctx, w, horizonY, g, theme) {
    const towerSpacing = 620;
    const shift = (this.scroll * 0.34) % towerSpacing;
    const towerH = Math.min(250, horizonY * 0.62);
    const highNeon = g >= 6;
    const bpm = g >= 9 ? 136 : 128;
    const beatWave = 0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2);

    ctx.save();
    let tIdx = 0;
    for (let x = w + towerSpacing - shift; x > -towerSpacing; x -= towerSpacing) {
      tIdx++;
      const topY = horizonY - towerH;

      // 放射状斜拉钢索（向左右延伸至桥面）
      ctx.strokeStyle = highNeon
        ? this._highGearNeonColor(tIdx, g, theme)
        : g >= 5 ? 'rgba(255, 168, 76, 0.38)' : 'rgba(180, 210, 245, 0.25)';
      ctx.globalAlpha = highNeon ? (0.34 + beatWave * 0.24) : 1;
      ctx.lineWidth = highNeon ? 1.5 : 1.25;
      for (let i = 1; i <= 7; i++) {
        const anchorY = topY + 18 + i * (towerH * 0.085);
        const reach = 42 + i * 36;
        ctx.beginPath();
        ctx.moveTo(x - 10, anchorY);
        ctx.lineTo(x - reach, horizonY);
        ctx.moveTo(x + 10, anchorY);
        ctx.lineTo(x + reach, horizonY);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 宏伟 A/H 字形跨海大桥主塔
      ctx.fillStyle = '#0d1930';
      ctx.strokeStyle = highNeon ? this._highGearNeonColor(tIdx + 1, g, theme) : 'rgba(255, 148, 56, 0.55)';
      ctx.lineWidth = 2;
      // 左右双塔柱
      ctx.fillRect(x - 16, topY, 9, towerH);
      ctx.fillRect(x + 7, topY, 9, towerH);
      ctx.strokeRect(x - 16, topY, 9, towerH);
      ctx.strokeRect(x + 7, topY, 9, towerH);
      // 横梁
      ctx.fillRect(x - 16, topY + 16, 32, 8);
      ctx.fillRect(x - 18, topY + towerH * 0.45, 36, 9);

      // 塔顶红色航空障碍闪烁灯
      const blink = 0.55 + 0.45 * Math.sin(this.time * 4.5 + x * 0.02);
      ctx.fillStyle = `rgba(255, 72, 48, ${blink.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x - 11.5, topY - 4, 3.2, 0, Math.PI * 2);
      ctx.arc(x + 11.5, topY - 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Zone 4 中景：超高密度赛博都市摩天楼 + 全息大屏 + 悬浮车流 */
  _drawCyberSkylineMid(ctx, w, horizonY, g, theme) {
    const span = this.citySpan;
    const shift = (this.scroll * 0.34) % span;
    const scaleY = clamp(horizonY / 420, 0.58, 1.15);
    const highNeon = g >= 6;
    const bpm = g >= 9 ? 136 : 128;
    const beatWave = 0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2);

    ctx.save();
    for (let pass = -1; pass <= Math.ceil(w / span) + 1; pass++) {
      const baseX = pass * span - shift;
      for (let bi = 0; bi < this.buildings.length; bi++) {
        const b = this.buildings[bi];
        const x = baseX + b.x;
        if (x + b.w < -20 || x > w + 20) continue;
        const bh = b.h * scaleY;
        const y = horizonY - bh;

        ctx.fillStyle = '#0d061f';
        ctx.fillRect(x, y, b.w, bh);

        const rimColors = [
          'rgba(0, 229, 255, 0.58)',
          'rgba(255, 43, 214, 0.6)',
          'rgba(168, 85, 247, 0.55)',
          'rgba(255, 213, 74, 0.48)',
        ];
        ctx.strokeStyle = rimColors[b.hueType];
        ctx.lineWidth = 1.3;
        ctx.strokeRect(x + 0.5, y + 0.5, b.w - 1, bh - 1);

        // 6档+ 强化楼顶轮廓线霓虹辉光并随节拍呼吸闪烁
        if (highNeon) {
          const roofCol = this._highGearNeonColor(bi + b.hueType, g, theme);
          const pulseA = 0.58 + 0.38 * (0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2 + bi * 0.75));
          ctx.save();
          ctx.strokeStyle = roofCol;
          ctx.shadowColor = roofCol;
          ctx.shadowBlur = 12 + beatWave * 6;
          ctx.globalAlpha = pulseA;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x + 1, y + 14);
          ctx.lineTo(x + 1, y + 1);
          ctx.lineTo(x + b.w - 1, y + 1);
          ctx.lineTo(x + b.w - 1, y + 14);
          ctx.stroke();
          ctx.restore();
        }

        // 摩天楼天线与信标
        if (b.spire > 0) {
          const sx = x + b.w * 0.5;
          const sh = b.spire * scaleY;
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx, y - sh);
          ctx.stroke();

          ctx.fillStyle = b.hueType % 2 === 0 ? '#ff2bd6' : '#00e5ff';
          ctx.beginPath();
          ctx.arc(sx, y - sh, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // 赛博霓虹灯带 / 窗格（6档+ 随节拍呼吸闪烁）
        if (b.lightBands) {
          const bandCol = highNeon
            ? this._highGearNeonColor(bi + b.hueType, g, theme)
            : (b.hueType % 2 === 0 ? 'rgba(0, 229, 255, 0.58)' : 'rgba(255, 43, 214, 0.58)');
          ctx.fillStyle = bandCol;
          ctx.globalAlpha = highNeon ? (0.48 + 0.38 * beatWave) : 1;
          for (let r = 12; r < bh - 10; r += 20) {
            ctx.fillRect(x + 5, y + r, b.w - 10, 2.5);
          }
          ctx.globalAlpha = 1;
        } else {
          const stepY = Math.max(10, bh / Math.max(3, b.winRows));
          const stepX = Math.max(10, (b.w - 10) / Math.max(2, b.winCols));
          let wIdx = 0;
          for (let wy = y + 8; wy < horizonY - 10; wy += stepY) {
            for (let wx = x + 6; wx < x + b.w - 8; wx += stepX) {
              wIdx++;
              if (((wx + wy) | 0) % 3 === 0) continue;
              if (highNeon && (wIdx + bi) % 3 === 0) {
                ctx.fillStyle = this._highGearNeonColor(wIdx + bi, g, theme);
                ctx.globalAlpha = 0.42 + 0.46 * (0.5 + 0.5 * Math.sin(this.time * 4.6 + wIdx + bi));
                ctx.fillRect(wx, wy, 4, 5);
                ctx.globalAlpha = 1;
              } else {
                ctx.fillStyle = b.hueType === 0
                  ? 'rgba(0, 229, 255, 0.3)'
                  : b.hueType === 1
                    ? 'rgba(255, 43, 214, 0.3)'
                    : 'rgba(255, 213, 74, 0.25)';
                ctx.fillRect(wx, wy, 4, 5);
              }
            }
          }
        }

        // 悬浮全息广告屏
        if (b.hasHolo && b.w >= 58) {
          const hx = x + 8;
          const hy = y + 18;
          const hw = b.w - 16;
          const hh = 26;
          const holoCol = b.hueType % 2 === 0 ? 'rgba(0, 229, 255, 0.24)' : 'rgba(255, 43, 214, 0.24)';
          ctx.fillStyle = holoCol;
          ctx.fillRect(hx, hy, hw, hh);
          ctx.strokeStyle = b.hueType % 2 === 0 ? '#00e5ff' : '#ff2bd6';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(hx, hy, hw, hh);
        }
      }
    }

    // 穿梭于高楼间的悬浮车流光点
    for (const c of this.hoverTraffic) {
      const travel = this.time * 120 * c.speed * c.dir - this.scroll * 0.25;
      const cx = ((c.x * w + travel) % w + w) % w;
      const cy = horizonY * c.y;
      ctx.fillStyle = c.hue;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(cx, cy, 14, 2.2);
    }
    ctx.restore();
  }

  /** Zone 5 中景：勒芒维修区大楼、金色计时塔与跨赛道龙门架 */
  _drawApexCircuitMid(ctx, w, horizonY, g, theme) {
    const complexSpan = 680;
    const shift = (this.scroll * 0.34) % complexSpan;
    const scaleY = clamp(horizonY / 420, 0.65, 1.15);
    const highNeon = g >= 6;
    const bpm = g >= 9 ? 136 : 128;
    const beatWave = 0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2);

    ctx.save();
    let cIdx = 0;
    for (let x = w + complexSpan - shift; x > -complexSpan; x -= complexSpan) {
      cIdx++;
      // 1. 维修区 Pit Building（宽大现代玻璃车房）
      const pitW = 280;
      const pitH = 74 * scaleY;
      const pitY = horizonY - pitH;
      ctx.fillStyle = '#14111c';
      ctx.fillRect(x, pitY, pitW, pitH);
      ctx.strokeStyle = 'rgba(255, 213, 74, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, pitY, pitW, pitH);

      if (highNeon) {
        const roofCol = this._highGearNeonColor(cIdx, g, theme);
        ctx.save();
        ctx.strokeStyle = roofCol;
        ctx.shadowColor = roofCol;
        ctx.shadowBlur = 12 + beatWave * 6;
        ctx.globalAlpha = 0.58 + beatWave * 0.36;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x, pitY + 1);
        ctx.lineTo(x + pitW, pitY + 1);
        ctx.stroke();
        ctx.restore();
      }

      // 车房上方红色与金色冠军饰带
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(x + 2, pitY + 4, pitW - 4, 5);
      ctx.fillStyle = '#ffd54a';
      ctx.fillRect(x + 2, pitY + 11, pitW - 4, 2.5);

      // 一排明亮的 Paddock 车房卷帘门灯箱
      for (let gx = x + 14; gx < x + pitW - 28; gx += 38) {
        ctx.fillStyle = 'rgba(255, 240, 195, 0.22)';
        ctx.fillRect(gx, horizonY - 26, 26, 20);
        ctx.fillStyle = 'rgba(255, 213, 74, 0.65)';
        ctx.fillRect(gx, horizonY - 28, 26, 2);
      }

      // 2. 赛道标志性计时塔（Timing Tower）
      const tx = x + pitW + 34;
      const tw = 42;
      const th = 165 * scaleY;
      const ty = horizonY - th;
      ctx.fillStyle = '#110e19';
      ctx.fillRect(tx, ty, tw, th);
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(tx, ty, tw, th);

      // 计时塔 LED 排名灯条
      for (let r = 0; r < 7; r++) {
        const ry = ty + 14 + r * 18;
        ctx.fillStyle = r === 0 ? '#ffd54a' : r === 1 ? '#e2e8f0' : 'rgba(255, 213, 74, 0.45)';
        ctx.fillRect(tx + 7, ry, tw - 14, 6);
      }

      // 3. 赛道荣耀起跑/计圈龙门拱桥
      const gx = x + pitW + 170;
      const gh = 112 * scaleY;
      const gy = horizonY - gh;
      ctx.fillStyle = '#191522';
      ctx.fillRect(gx, gy, 12, gh);
      ctx.fillRect(gx + 130, gy, 12, gh);
      ctx.fillRect(gx - 8, gy, 158, 24);
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(gx - 8, gy, 158, 24);
      // 龙门上的五盏 F1 起跑红灯/绿灯
      for (let l = 0; l < 5; l++) {
        ctx.fillStyle = g >= 5 ? '#38ff7a' : '#ff3b5c';
        ctx.beginPath();
        ctx.arc(gx + 26 + l * 22, gy + 12, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* 5. Gear 3+ 动态霓虹光轨残影                                       */
  /* -------------------------------------------------------------- */

  _drawLightTrails(ctx, w, h, horizonY, roadTopY, g, theme) {
    const palette = theme.trails;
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

      const rgb = palette[tr.colorIdx % palette.length];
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
  /* 6. 近景赛区专属设施（Parallax 0.78x）                             */
  /* -------------------------------------------------------------- */

  _drawNearStructures(ctx, w, h, horizonY, roadTopY, g, z, theme) {
    const spacing = z === 5 ? 290 : z === 3 ? 250 : 230;
    const shift = (this.scroll * 0.78) % spacing;
    const poleTopY = horizonY - Math.min(140, h * 0.22);
    const [ar, ag, ab] = theme.accentRgb;

    ctx.save();
    for (let x = w + spacing - shift; x > -spacing; x -= spacing) {
      if (z === 2) {
        // Zone 2 峡谷山道：低矮反光引导柱 + 山道警示灯，保留宽阔山景视野
        const postTop = roadTopY - 46;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x - 3, postTop, 6, 46);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x - 4, postTop + 6, 8, 12);
        // 顶部翠绿/琥珀反光猫眼拖尾
        const trailW = 20 + g * 8 + this.boostPulse * 24;
        const streak = ctx.createLinearGradient(x, postTop + 4, x + trailW, postTop + 4);
        streak.addColorStop(0, '#ffffff');
        streak.addColorStop(0.3, 'rgba(124, 255, 63, 0.85)');
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(x, postTop + 2, trailW, 4);
      } else if (z === 3) {
        // Zone 3 湾岸高速：高耸暖橘钠灯柱 + 隔柱蓝色高速路牌
        ctx.strokeStyle = '#1f2e47';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, roadTopY);
        ctx.lineTo(x, poleTopY - 8);
        ctx.lineTo(x - 34, poleTopY - 14);
        ctx.stroke();

        const lampX = x - 34;
        const lampY = poleTopY - 14;
        const trailW = 34 + g * 12 + this.boostPulse * 35;
        const streak = ctx.createLinearGradient(lampX, lampY, lampX + trailW, lampY);
        streak.addColorStop(0, '#fff7e6');
        streak.addColorStop(0.28, 'rgba(255, 148, 42, 0.92)');
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(lampX, lampY - 3, trailW, 6);

        const cone = ctx.createLinearGradient(lampX, lampY, lampX, roadTopY + 28);
        cone.addColorStop(0, 'rgba(255, 148, 42, 0.2)');
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lampX - 5, lampY);
        ctx.lineTo(lampX + 10, lampY);
        ctx.lineTo(lampX + 58, roadTopY + 26);
        ctx.lineTo(lampX - 46, roadTopY + 26);
        ctx.closePath();
        ctx.fill();
      } else if (z === 5) {
        // Zone 5 传奇殿堂：F1/勒芒级高杆体育场泛光灯塔（多灯珠阵列）
        const towerTop = poleTopY - 26;
        ctx.strokeStyle = '#2d2638';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, roadTopY);
        ctx.lineTo(x - 6, towerTop);
        ctx.stroke();

        // 顶部宽大灯盘阵列
        ctx.fillStyle = '#1b1624';
        ctx.fillRect(x - 28, towerTop - 10, 44, 14);
        ctx.strokeStyle = '#ffd54a';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x - 28, towerTop - 10, 44, 14);
        // 6 颗高亮泛光灯珠
        ctx.fillStyle = '#fffbeb';
        for (let d = 0; d < 6; d++) {
          ctx.fillRect(x - 24 + d * 6.5, towerTop - 6, 4, 6);
        }
        // 强劲体育场光锥
        const cone = ctx.createLinearGradient(x - 6, towerTop, x - 6, roadTopY + 34);
        cone.addColorStop(0, 'rgba(255, 232, 150, 0.22)');
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(x - 26, towerTop + 4);
        ctx.lineTo(x + 14, towerTop + 4);
        ctx.lineTo(x + 76, roadTopY + 34);
        ctx.lineTo(x - 78, roadTopY + 34);
        ctx.closePath();
        ctx.fill();
      } else {
        // Zone 1（霓虹街头） & Zone 4（赛博都市）：悬臂霓虹路灯柱
        ctx.strokeStyle = z === 4 ? '#2b1246' : '#16283f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, roadTopY);
        ctx.lineTo(x, poleTopY);
        ctx.lineTo(x - 32, poleTopY - 8);
        ctx.stroke();

        const lampX = x - 32;
        const lampY = poleTopY - 8;
        const trailW = 28 + g * 11 + this.boostPulse * 35;
        const lampColor = g >= 8
          ? `hsla(${(x + this.time * 240) % 360}, 95%, 68%, 0.85)`
          : `rgba(${ar}, ${ag}, ${ab}, 0.85)`;

        const streak = ctx.createLinearGradient(lampX, lampY, lampX + trailW, lampY);
        streak.addColorStop(0, '#ffffff');
        streak.addColorStop(0.25, lampColor);
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(lampX, lampY - 3, trailW, 6);

        const cone = ctx.createLinearGradient(lampX, lampY, lampX, roadTopY + 25);
        cone.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.15)`);
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lampX - 4, lampY);
        ctx.lineTo(lampX + 10, lampY);
        ctx.lineTo(lampX + 52, roadTopY + 24);
        ctx.lineTo(lampX - 42, roadTopY + 24);
        ctx.closePath();
        ctx.fill();
      }

      // Gear 6~9 超音速霓虹隧道拱环门廊
      if (g >= 6) {
        const archHue = ((x * 0.5 + this.time * 220) % 360 + 360) % 360;
        ctx.strokeStyle = g >= 8
          ? `hsla(${archHue}, 95%, 64%, 0.65)`
          : `rgba(${ar}, ${ag}, ${ab}, 0.48)`;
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
  /* 7. 横跨底部的 2.5D 侧视透视赛道 + 赛区定制路肩与护栏              */
  /* -------------------------------------------------------------- */

  _drawHorizontalRoad(ctx, w, h, horizonY, roadTopY, roadBotY, g, z, theme) {
    const roadH = roadBotY - roadTopY;
    const [ar, ag, ab] = theme.accentRgb;

    // 7.1 远侧护栏立面
    const wallH = roadTopY - horizonY;
    const wallGrad = ctx.createLinearGradient(0, horizonY, 0, roadTopY);
    wallGrad.addColorStop(0, theme.roadTop);
    wallGrad.addColorStop(1, '#050810');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, horizonY, w, wallH);

    // 远侧防撞路肩交替色块
    const backCurbW = 54;
    const backShift = (this.scroll * 0.92) % (backCurbW * 2);
    for (let x = -backCurbW * 2 - backShift; x < w + backCurbW; x += backCurbW) {
      const idx = Math.round((x + backShift) / backCurbW);
      const isEven = Math.abs(idx) % 2 === 0;
      if (g >= 8) {
        const hue = ((idx * 32 + this.time * 240) % 360 + 360) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 60%, 0.85)`;
      } else if (g >= 3) {
        ctx.fillStyle = isEven ? theme.curbMidA : 'rgba(240, 248, 255, 0.85)';
      } else {
        ctx.fillStyle = isEven ? theme.curbA : theme.curbB;
      }

      ctx.beginPath();
      ctx.moveTo(x + 8, roadTopY - 11);
      ctx.lineTo(x + backCurbW + 8, roadTopY - 11);
      ctx.lineTo(x + backCurbW, roadTopY);
      ctx.lineTo(x, roadTopY);
      ctx.closePath();
      ctx.fill();
    }

    // 护栏顶部连续流光导轨
    ctx.save();
    if (g >= 3) {
      ctx.strokeStyle = g >= 8
        ? `hsla(${(this.time * 260) % 360}, 100%, 70%, 0.95)`
        : theme.accent;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3.2;
    } else {
      ctx.strokeStyle = theme.railLow;
      ctx.lineWidth = 2.2;
    }
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    ctx.lineTo(w, horizonY + 2);
    ctx.stroke();
    ctx.restore();

    // 7.2 沥青主路面
    const asphalt = ctx.createLinearGradient(0, roadTopY, 0, roadBotY);
    asphalt.addColorStop(0, theme.roadTop);
    asphalt.addColorStop(0.4, theme.roadMid);
    asphalt.addColorStop(0.88, theme.roadBot);
    asphalt.addColorStop(1, '#04060c');
    ctx.fillStyle = asphalt;
    ctx.fillRect(0, roadTopY, w, roadH);

    // 7.3 路面光带反射
    if (g >= 6) {
      this._drawRoadRainbowReflection(ctx, w, roadTopY, roadBotY, roadH, g);
    } else if (g >= 3) {
      const edgeGlow = ctx.createLinearGradient(0, roadTopY, 0, roadTopY + roadH * 0.45);
      edgeGlow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.22)`);
      edgeGlow.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      ctx.fillStyle = edgeGlow;
      ctx.fillRect(0, roadTopY, w, roadH * 0.45);
    }

    // 7.4 路面透视纹理与斜切网格
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (const r of [0.22, 0.5, 0.78]) {
      const ly = roadTopY + roadH * r;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(w, ly);
      ctx.stroke();
    }

    const gridStep = 140;
    const gridShift = this.scroll % gridStep;
    const slant = 95;
    ctx.strokeStyle = g >= 3
      ? `rgba(${ar}, ${ag}, ${ab}, ${g >= 6 ? 0.15 : 0.11})`
      : 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = -gridStep - gridShift; x < w + gridStep + slant; x += gridStep) {
      ctx.moveTo(x + slant, roadTopY);
      ctx.lineTo(x, roadBotY);
    }
    ctx.stroke();

    // 7.5 双车道高速分道虚线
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
        ctx.fillStyle = 'rgba(235, 250, 255, 0.8)';
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 8;
      } else {
        ctx.fillStyle = z === 2 ? 'rgba(250, 204, 21, 0.66)' : 'rgba(241, 245, 249, 0.58)';
      }

      for (let x = -period - shift; x < w + period; x += period) {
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

    // 7.6 近侧前景路肩防撞带
    const curbH = Math.min(14, (h - roadBotY) * 0.36);
    const foreCurbW = 76;
    const foreShift = (this.scroll * 1.18) % (foreCurbW * 2);

    ctx.fillStyle = '#040710';
    ctx.fillRect(0, roadBotY, w, h - roadBotY);

    for (let x = -foreCurbW * 2 - foreShift; x < w + foreCurbW; x += foreCurbW) {
      const idx = Math.round((x + foreShift) / foreCurbW);
      const isEven = Math.abs(idx) % 2 === 0;
      if (g >= 8) {
        const hue = ((idx * 36 + this.time * 260) % 360 + 360) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 58%, 0.9)`;
      } else if (g >= 3) {
        ctx.fillStyle = isEven ? theme.curbMidA : 'rgba(248, 250, 252, 0.88)';
      } else {
        ctx.fillStyle = isEven ? theme.curbA : theme.curbB;
      }

      ctx.beginPath();
      ctx.moveTo(x + 10, roadBotY);
      ctx.lineTo(x + foreCurbW + 10, roadBotY);
      ctx.lineTo(x + foreCurbW, roadBotY + curbH);
      ctx.lineTo(x, roadBotY + curbH);
      ctx.closePath();
      ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = g >= 3 ? theme.accent : 'rgba(255,255,255,0.45)';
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

    // 7.7 赛道上下路肩边缘环境辉光（Bloom），柔和溢出至建筑群底部与前景，消除硬边界割裂感
    this._drawRoadShoulderBloom(ctx, w, h, horizonY, roadTopY, roadBotY, g, theme);
  }

  _drawRoadShoulderBloom(ctx, w, h, horizonY, roadTopY, roadBotY, g, theme) {
    const [ar, ag, ab] = theme.accentRgb;
    const [sr, sg, sb] = theme.secondaryRgb || [255, 43, 214];
    const bpm = g >= 9 ? 136 : 128;
    const beatWave = g >= 6 ? (0.5 + 0.5 * Math.sin(this.time * (bpm / 60) * Math.PI * 2)) : 0;
    const rainbowHue = ((this.time * 95) % 360 + 360) % 360;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 上路肩环境辉光：从地平线向上溢入建筑群底部，向下柔化护栏边界
    const bloomUp = g >= 6 ? (68 + (g - 5) * 14) : 34;
    const bloomDown = g >= 6 ? 34 : 18;
    const upAlpha = g >= 6 ? (0.24 + (g - 5) * 0.05 + beatWave * 0.08) : (g >= 3 ? 0.14 : 0.08);
    const upperGrad = ctx.createLinearGradient(0, horizonY - bloomUp, 0, roadTopY + bloomDown);
    if (g >= 8) {
      upperGrad.addColorStop(0, `hsla(${rainbowHue}, 95%, 60%, 0)`);
      upperGrad.addColorStop(0.55, `hsla(${rainbowHue}, 95%, 58%, ${(upAlpha * 0.72).toFixed(3)})`);
      upperGrad.addColorStop(0.76, `hsla(${(rainbowHue + 50) % 360}, 95%, 62%, ${upAlpha.toFixed(3)})`);
      upperGrad.addColorStop(1, `hsla(${(rainbowHue + 50) % 360}, 95%, 55%, 0)`);
    } else {
      upperGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      upperGrad.addColorStop(0.55, `rgba(${sr}, ${sg}, ${sb}, ${(upAlpha * 0.55).toFixed(3)})`);
      upperGrad.addColorStop(0.76, `rgba(${ar}, ${ag}, ${ab}, ${upAlpha.toFixed(3)})`);
      upperGrad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    }
    ctx.fillStyle = upperGrad;
    ctx.fillRect(0, horizonY - bloomUp, w, bloomUp + (roadTopY - horizonY) + bloomDown);

    // 下路肩环境辉光：围绕前景路肩上下轻微溢出
    const botAlpha = g >= 6 ? (0.22 + (g - 5) * 0.045 + beatWave * 0.07) : (g >= 3 ? 0.12 : 0.06);
    const botTop = roadBotY - (g >= 6 ? 32 : 18);
    const botEnd = Math.min(h, roadBotY + (g >= 6 ? 34 : 20));
    const lowerGrad = ctx.createLinearGradient(0, botTop, 0, botEnd);
    if (g >= 8) {
      lowerGrad.addColorStop(0, `hsla(${(rainbowHue + 120) % 360}, 95%, 60%, 0)`);
      lowerGrad.addColorStop(0.5, `hsla(${(rainbowHue + 120) % 360}, 95%, 62%, ${botAlpha.toFixed(3)})`);
      lowerGrad.addColorStop(1, `hsla(${(rainbowHue + 120) % 360}, 95%, 55%, 0)`);
    } else {
      lowerGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      lowerGrad.addColorStop(0.5, `rgba(${ar}, ${ag}, ${ab}, ${botAlpha.toFixed(3)})`);
      lowerGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
    }
    ctx.fillStyle = lowerGrad;
    ctx.fillRect(0, botTop, w, botEnd - botTop);

    ctx.restore();
  }

  /** Zone 2 专属：山谷疾风吹掠的落叶与萤火流光 */
  _drawCanyonWindParticles(ctx, w, h, horizonY) {
    ctx.save();
    for (const p of this.canyonParticles) {
      const travel = this.scroll * p.speed + this.time * 90;
      const x = ((p.x * w - travel) % w + w) % w;
      const y = p.y * horizonY + Math.sin(this.time * 3.8 + p.phase) * 14;
      if (p.kind === 'leaf') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.time * 4 + p.phase);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.5, p.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 5 + p.phase));
        ctx.fillStyle = `rgba(124, 255, 63, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- */
  /* Gear 6~9 路面彩虹能量反射光带                                     */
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
  /* 8. 全屏横向速度线                                                 */
  /* -------------------------------------------------------------- */

  _drawHorizontalSpeedLines(ctx, w, h, g, theme) {
    const count = g >= 8 ? 85 : g >= 6 ? 60 : g >= 3 ? 38 : 18;
    const baseColors = [
      theme.accentRgb,
      [255, 255, 255],
      theme.secondaryRgb,
      ...theme.trails,
    ];

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const line = this.speedLines[i];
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
  /* 9. 节拍脉冲光环与侧向音爆环                                       */
  /* -------------------------------------------------------------- */

  _drawPulses(ctx, w, h, roadTopY, g, theme) {
    if (!this.pulses.length && g < 9) return;
    ctx.save();
    const originX = w * 0.56;
    const originY = Math.min(h - 95, roadTopY + (h - roadTopY) * 0.35);
    const [ar, ag, ab] = theme.accentRgb;

    for (const p of this.pulses) {
      const hue = g >= 8 ? (this.time * 260 + p.r * 180) % 360 : 46;
      ctx.strokeStyle = g >= 8
        ? `hsla(${hue}, 95%, 65%, ${p.a * 0.85})`
        : g >= 6
          ? `rgba(${ar}, ${ag}, ${ab}, ${p.a * 0.78})`
          : `rgba(255, 213, 74, ${p.a * 0.75})`;
      ctx.lineWidth = 3.5 * p.a + 1.2;
      ctx.beginPath();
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
  /* 10. 冲线黑白格子旗闪光                                            */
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
  /* 11. Reach 听牌聚光灯                                              */
  /* -------------------------------------------------------------- */

  _drawReach(ctx, cx, hy, w, h) {
    const a = this.reach;
    const targetY = h * 0.34;
    ctx.save();

    const dark = ctx.createRadialGradient(cx, targetY, w * 0.09, cx, targetY, w * 0.78);
    dark.addColorStop(0, `rgba(0, 0, 0, ${0.1 * a})`);
    dark.addColorStop(0.55, `rgba(3, 5, 12, ${0.68 * a})`);
    dark.addColorStop(1, `rgba(2, 4, 10, ${0.88 * a})`);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);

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
