/**
 * audio.js — 纯 Web Audio API 9 档递进赛车合成器 + speechSynthesis 英文发音协同
 * 完整对齐 SPEC.md 第 5.1 & 5.2 节：
 * - Gear 1~2 (114 BPM)：轻快合成器拨弦琶音 (Pluck) + 沙锤 (Shaker)；答对触发双音和弦铃声
 * - Gear 3~4 (118 BPM)：强劲底鼓 (Kick) + 8-bit/Synthwave 动感赛车贝斯 (Bass)；答对叠加涡轮泄压阀声 (Turbo Swoosh)
 * - Gear 5~6 (123 BPM)：拍手 (Clap)、开闭镲 (Hi-Hat)、16分音符电音琶音 (Arp) 与合成欢呼掌声 (Crowd Cheer)
 * - Gear 7~8 (128 BPM)：切入主旋律 (Lead Hook) 与和弦齐奏 (Stab)，底鼓触发真实侧链闪避 (Sidechain Ducking)
 * - Gear 9 / OVERDRIVE (134+ BPM)：整体向上转调 (+2 ~ +5 半音)，加入史诗级合成器合唱 (Choir) 与重低音轰鸣 (Impact + Crash)
 * - Reach 听牌时刻 (第 5/10/15 题)：BGM 瞬切 900Hz 低通滤波（隧道闷音）+ 军鼓滚奏加密 (Snare Roll) + 引擎升调 Riser → 答对瞬间轰然 Drop
 * - 英语发音协同：speechSynthesis 朗读期间自动将 BGM 压低 30%（Ducking）保证读音清晰洪亮。
 */

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** 1~9 档动态编曲配置表 */
const GEAR_TRACKS = {
  1: {
    bpm: 114, transpose: 0, sidechain: false,
    pluck: [0, 3, 6, 8, 11, 14], shaker: [0, 2, 4, 6, 8, 10, 12, 14],
    kick: [], clap: [], hat: [], openHat: [],
    bass: [], arp: [], lead: [], stab: [], choir: false,
  },
  2: {
    bpm: 114, transpose: 0, sidechain: false,
    pluck: [0, 2, 4, 6, 8, 10, 12, 14], shaker: [0, 2, 4, 6, 8, 10, 12, 14],
    kick: [0, 8], clap: [], hat: [4, 12], openHat: [],
    bass: [0, 8], arp: [], lead: [], stab: [], choir: false,
  },
  3: {
    bpm: 118, transpose: 0, sidechain: false,
    pluck: [0, 6, 8, 14], shaker: [2, 6, 10, 14],
    kick: [0, 4, 8, 12], clap: [], hat: [2, 6, 10, 14], openHat: [],
    bass: [0, 2, 3, 6, 8, 10, 11, 14], arp: [], lead: [], stab: [], choir: false,
  },
  4: {
    bpm: 118, transpose: 0, sidechain: false,
    pluck: [0, 6, 8, 14], shaker: [2, 6, 10, 14],
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openHat: [14],
    bass: [0, 2, 3, 6, 8, 10, 11, 14], arp: [1, 5, 9, 13], lead: [], stab: [], choir: false,
  },
  5: {
    bpm: 123, transpose: 0, sidechain: false,
    pluck: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openHat: [2, 10, 14],
    bass: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
    arp: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    lead: [], stab: [], choir: false,
  },
  6: {
    bpm: 123, transpose: 0, sidechain: true,
    pluck: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    kick: [0, 4, 8, 12, 15], clap: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], openHat: [2, 6, 10, 14],
    bass: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
    arp: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    lead: [], stab: [0, 6], choir: false,
  },
  7: {
    bpm: 128, transpose: 2, sidechain: true,
    pluck: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    kick: [0, 3, 4, 8, 11, 12], clap: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], openHat: [2, 6, 10, 14],
    bass: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14],
    arp: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    lead: [0, 3, 6, 8, 11, 14], stab: [0, 6, 12], choir: false,
  },
  8: {
    bpm: 128, transpose: 3, sidechain: true,
    pluck: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    kick: [0, 3, 4, 7, 8, 11, 12, 15], clap: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], openHat: [2, 6, 10, 14],
    bass: [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14],
    arp: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    lead: [0, 2, 3, 6, 8, 10, 11, 14], stab: [0, 3, 6, 12], choir: false,
  },
  9: {
    bpm: 136, transpose: 5, sidechain: true,
    pluck: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    kick: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], clap: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], openHat: [2, 6, 10, 14],
    bass: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    arp: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    lead: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15], stab: [0, 3, 6, 8, 12], choir: true,
  },
};

// 4 小节 Synthwave 竞速和声进行 (Am -> F -> C -> G 相对根音偏移)
const BAR_ROOTS = [0, -4, 3, -2];
const PLUCK_PATTERN = [0, 7, 12, 7, 3, 7, 10, 7];
const BASS_PATTERN = [0, 0, 12, 0, 7, 10, 0, 12];
const ARP_PATTERN = [0, 3, 7, 12, 15, 12, 7, 3, 0, 7, 12, 15, 19, 15, 12, 7];
const LEAD_HOOK = [12, 15, 19, 17, 15, 12, 10, 12, 15, 19, 22, 19, 17, 15, 14, 12];
const STAB_CHORD = [0, 3, 7, 12];
const CHOIR_VOICING = [0, 7, 12, 15, 19];

const WORD_AUDIO_TIMEOUT_MS = 1500;
const WORD_AUDIO_CACHE_MAX = 80;

function detectAndroid() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.userAgentData && navigator.userAgentData.platform === 'Android') return true;
  return /Android|HarmonyOS/i.test(navigator.userAgent || '');
}

function buildWordAudioUrl(word) {
  return `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=2`;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.voiceEnabled = true;
    this.gear = 1;
    this.track = GEAR_TRACKS[1];
    this.step = 0;
    this.bar = 0;
    this.nextTime = 0;
    this.timer = null;
    this.noiseBuffer = null;
    this.reachMode = false;
    this.musicPlaying = false;
    this.baseMusicVol = 0.30;

    // 仅针对安卓（或缺少 speechSynthesis 的环境）启用在线真人词典音频优先策略；苹果等平台保持原生 TTS
    this.isAndroid = detectAndroid();
    this.useOnlineAudio = this.isAndroid || !('speechSynthesis' in window);
    this._wordAudioCache = new Map();
    this._currentWordAudio = null;
    this._wordAudioTimer = null;
    this._preloadTimers = [];
    this._speakSeq = 0;
    this._speechPrimed = false;
    this._pendingSpeakTimer = null;
    // 预热 voices 列表：首次 getVoices() 常为空，等 voiceschanged 后缓存，
    // 避免第一题发音时选不到英文嗓音甚至被浏览器丢弃。
    this._voices = [];
    if ('speechSynthesis' in window) {
      const loadVoices = () => { this._voices = window.speechSynthesis.getVoices() || []; };
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      // iOS 已知坑：切后台/锁屏后 synthesis 可能卡在 paused，回来时恢复
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && window.speechSynthesis.paused) {
          try { window.speechSynthesis.resume(); } catch { /* ignore */ }
        }
      });
    }
  }

  /**
   * 在用户手势（pointerdown/click）内调用一次，解锁 speechSynthesis。
   * iOS Safari 要求首次 speak() 必须源于用户手势，否则会被静默丢弃；
   * 3D 模式第一题是在模型异步加载后才发音的，脱离了手势链，
   * 若不预先解锁，第一个单词就不发音（后续题目因已解锁而正常）。
   */
  primeSpeech() {
    // 实测（iPhone Safari）：静音/空格 utterance 不能解锁 TTS，反而留在
    // 队列里，害第一题走 cancel+延迟分支、脱离手势链被吞。
    // 正确做法是首题在点击手势内用 speakNow() 真发音，见 speakNow。
    this._speechPrimed = true;
  }

  /* -------------------------------------------------------------- */
  /* 初始化音频总线架构                                              */
  /* -------------------------------------------------------------- */

  init() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      console.warn('[Audio] 当前浏览器不支持 Web Audio API');
      return false;
    }
    try {
      this.ctx = new AC();

      // 主输出总线
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.92 : 0;
      this.master.connect(this.ctx.destination);

      // BGM 总线 → 低通滤波器 (用于 Reach 听牌 900Hz 隧道闷音) → 主总线
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.baseMusicVol;

      this.lowpass = this.ctx.createBiquadFilter();
      this.lowpass.type = 'lowpass';
      this.lowpass.frequency.value = 20000;
      this.lowpass.Q.value = 1.4;

      // 鼓组直通 musicGain，旋律声部经过 sidechainBus 实现 Gear 7+ 底鼓侧链闪避 (Sidechain Ducking)
      this.drumBus = this.ctx.createGain();
      this.drumBus.gain.value = 1.0;
      this.drumBus.connect(this.musicGain);

      this.sidechainBus = this.ctx.createGain();
      this.sidechainBus.gain.value = 1.0;
      this.sidechainBus.connect(this.musicGain);

      this.musicGain.connect(this.lowpass);
      this.lowpass.connect(this.master);

      // SFX 音效独立总线（不受 BGM 低通与 Ducking 影响）
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.58;
      this.sfxGain.connect(this.master);

      // 白噪声缓冲池（鼓组、沙锤、涡轮泄压、欢呼掌声、轮胎摩擦共用）
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      return true;
    } catch (err) {
      console.warn('[Audio] 初始化失败：', err);
      return false;
    }
  }

  resume() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(v) {
    this.enabled = !!v;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.92 : 0, this.ctx.currentTime, 0.02);
    }
  }

  setVoiceEnabled(v) {
    this.voiceEnabled = !!v;
    if (!v) this.stopSpeech();
  }

  /* -------------------------------------------------------------- */
  /* 档位切换与 Reach 听牌控制                                       */
  /* -------------------------------------------------------------- */

  setGear(gear) {
    const g = Math.max(1, Math.min(9, Math.round(gear)));
    if (g === this.gear) return;
    const prev = this.gear;
    this.gear = g;
    this.track = GEAR_TRACKS[g];
    // 冲入 Gear 9 / OVERDRIVE 时触发重低音轰鸣与 Crash 镲片
    if (g === 9 && prev < 9 && this.ctx && this.musicPlaying) {
      this._impactCrash(this.ctx.currentTime);
    }
  }

  setReach(on) {
    this.reachMode = !!on;
    if (!this.ctx || !this.lowpass) return;
    const t = this.ctx.currentTime;
    this.lowpass.frequency.cancelScheduledValues(t);
    this.lowpass.frequency.setValueAtTime(this.lowpass.frequency.value, t);
    // Reach 听牌时刻：BGM 瞬切 900Hz 低通滤波（隧道闷音）
    this.lowpass.frequency.exponentialRampToValueAtTime(on ? 900 : 20000, t + (on ? 0.09 : 0.18));
  }

  startMusic() {
    if (!this.init()) return;
    this.resume();
    if (this.timer) return;
    this.musicPlaying = true;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.step = 0;
    this.bar = 0;
    this.timer = setInterval(() => this._schedule(), 25);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _schedule() {
    if (!this.ctx || !this.musicPlaying) return;
    // Gear 9 + Reach 或高潮时的动态 BPM
    const stepDur = 60 / this.track.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      this._playStep(this.step, this.bar, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step++;
      if (this.step >= 16) {
        this.step = 0;
        this.bar = (this.bar + 1) % 4;
      }
    }
  }

  /* -------------------------------------------------------------- */
  /* 16 步音序器核心编曲                                             */
  /* -------------------------------------------------------------- */

  _playStep(step, bar, t, stepDur) {
    const tr = this.track;
    // Gear 9 随小节在 +3 ~ +5 半音间递进转调，强化冲线狂暴感
    const gear9Boost = this.gear === 9 ? (bar >= 2 ? 5 : 3) : tr.transpose;
    const barOffset = BAR_ROOTS[bar % BAR_ROOTS.length];
    const root = 45 + gear9Boost + barOffset; // A2 基准

    // 1. 底鼓 (Kick) + Gear 7+ 侧链闪避 (Sidechain Ducking)
    if (tr.kick.includes(step)) {
      this._kick(t, this.gear >= 7 ? 0.92 : 0.76);
      if (tr.sidechain && this.sidechainBus) {
        const sc = this.sidechainBus.gain;
        sc.cancelScheduledValues(t);
        sc.setValueAtTime(0.22, t);
        sc.exponentialRampToValueAtTime(1.0, t + stepDur * 2.6);
      }
    }

    // 2. 沙锤 (Shaker - Gear 1+)
    if (tr.shaker.includes(step)) {
      this._shaker(t, step % 4 === 0 ? 0.11 : 0.065);
    }

    // 3. 拍手与军鼓 (Clap / Snare - Gear 4+)
    if (tr.clap.includes(step)) {
      this._clap(t, 0.36);
      if (this.gear >= 5) this._snare(t, 0.32);
    }

    // 4. 开闭镲 (Hi-Hat & Open Hat - Gear 2+)
    if (tr.hat.includes(step)) {
      const isOpen = tr.openHat.includes(step);
      this._hat(t, isOpen ? 0.16 : (step % 2 === 0 ? 0.13 : 0.08), isOpen ? 0.14 : 0.04);
    }

    // 5. 轻快合成器拨弦琶音 (Pluck - Gear 1~4 主力)
    if (tr.pluck.includes(step)) {
      const note = PLUCK_PATTERN[step % PLUCK_PATTERN.length];
      this._pluck(root + 12 + note, t, 0.16, 0.14);
    }

    // 6. 8-bit / Synthwave 动感赛车贝斯 (Bass - Gear 3+)
    if (tr.bass.includes(step)) {
      const note = BASS_PATTERN[step % BASS_PATTERN.length];
      this._bass(root - 12 + note, t, stepDur * 0.92, this.gear >= 7 ? 0.22 : 0.17);
    }

    // 7. 16 分音符电音琶音 (Arp - Gear 4+)
    if (tr.arp.includes(step)) {
      const note = ARP_PATTERN[step % ARP_PATTERN.length];
      this._tone(root + 24 + note, t, 0.085, 'square', 0.065, null, 3200, this.sidechainBus);
    }

    // 8. 和弦齐奏 (Synth Stab - Gear 6+)
    if (tr.stab.includes(step)) {
      this._chordStab(root + 12, t, 0.18, 0.065);
    }

    // 9. 红线狂暴主旋律 (Lead Hook - Gear 7+)
    if (tr.lead.includes(step)) {
      const note = LEAD_HOOK[step % LEAD_HOOK.length];
      this._lead(root + 12 + note, t, stepDur * 1.4, 0.11);
    }

    // 10. Gear 9 史诗级合成器合唱 (Epic Synth Choir) + 小节首拍重低音轰鸣
    if (tr.choir && step === 0) {
      this._choirPad(root + 12, t, stepDur * 16, 0.065);
      if (bar % 2 === 0) this._impactCrash(t, 0.22);
    }

    // 11. Reach 听牌时刻：实时叠加军鼓滚奏 (Snare Roll)
    if (this.reachMode) {
      this._snare(t, 0.2 + (step / 16) * 0.25);
      if (step % 2 === 1) {
        this._snare(t + stepDur * 0.5, 0.18 + (step / 16) * 0.22);
      }
    }
  }

  /* -------------------------------------------------------------- */
  /* 合成器音色组件                                                  */
  /* -------------------------------------------------------------- */

  _tone(midi, when, dur, type = 'sine', gain = 0.2, slideTo = null, lowpass = 0, dest = null) {
    if (!this.ctx) return;
    const t = when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, midiToFreq(slideTo)), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    let node = osc;
    if (lowpass > 0) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(lowpass, t);
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(dest || this.sidechainBus || this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Gear 1~2 轻快拨弦合成器 (Synth Pluck) */
  _pluck(midi, t, dur = 0.16, gain = 0.14) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);

    f.type = 'lowpass';
    f.frequency.setValueAtTime(3600, t);
    f.frequency.exponentialRampToValueAtTime(480, t + dur);

    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(f);
    f.connect(g);
    g.connect(this.sidechainBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Gear 3+ 8-bit/Synthwave 饱满共振锯齿贝斯 */
  _bass(midi, t, dur = 0.14, gain = 0.18) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    sub.type = 'square';
    sub.frequency.setValueAtTime(midiToFreq(midi), t);

    f.type = 'lowpass';
    f.Q.value = 3.5;
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(260, t + dur);

    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(f);
    sub.connect(f);
    f.connect(g);
    g.connect(this.sidechainBus);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  /** Gear 7+ 双振荡器微失谐主旋律 (Supersaw Lead Hook) */
  _lead(midi, t, dur = 0.2, gain = 0.11) {
    if (!this.ctx) return;
    const freq = midiToFreq(midi);
    for (const detune of [-9, 9]) {
      const osc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime(detune, t);

      f.type = 'lowpass';
      f.frequency.setValueAtTime(4200, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain * 0.6, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(f);
      f.connect(g);
      g.connect(this.sidechainBus);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  /** Gear 7+ 和弦齐奏冲击 (Chord Stab) */
  _chordStab(rootMidi, t, dur = 0.18, gain = 0.06) {
    for (const d of STAB_CHORD) {
      this._tone(rootMidi + d, t, dur, 'sawtooth', gain, null, 2800, this.sidechainBus);
    }
  }

  /** Gear 9 史诗级合成器合唱 (Formant Synth Choir) */
  _choirPad(rootMidi, t, dur = 1.8, gain = 0.055) {
    if (!this.ctx) return;
    for (const d of CHOIR_VOICING) {
      const freq = midiToFreq(rootMidi + d);
      for (const det of [-12, 12]) {
        const osc = this.ctx.createOscillator();
        const formant = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(det, t);

        // 人声元音共振峰滤波 ("Ahhh")
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(950, t);
        formant.Q.value = 2.4;

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.18);
        g.gain.setValueAtTime(gain, t + dur * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        osc.connect(formant);
        formant.connect(g);
        g.connect(this.sidechainBus);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      }
    }
  }

  /** Gear 9 重低音轰鸣与镲片炸裂 (Sub Impact + Crash) */
  _impactCrash(t, gain = 0.28) {
    this._tone(36, t, 0.75, 'sine', gain * 1.1, 24, 0, this.drumBus);
    this._noise(t, 0.85, gain * 0.65, 'highpass', 3800, this.drumBus);
  }

  _noise(when, dur, gain, filterType = 'highpass', freq = 4000, dest = null, q = 1) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = when ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, gain), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || this.drumBus || this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  _kick(t, gain = 0.85) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.23);
    osc.connect(g);
    g.connect(this.drumBus);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  _snare(t, gain = 0.38) {
    this._noise(t, 0.15, gain, 'highpass', 1700, this.drumBus);
    this._tone(52, t, 0.085, 'triangle', gain * 0.4, 38, 0, this.drumBus);
  }

  /** 多脉冲分层合成拍手 (Layered Clap) */
  _clap(t, gain = 0.35) {
    this._noise(t, 0.025, gain * 0.7, 'bandpass', 1500, this.drumBus, 1.8);
    this._noise(t + 0.011, 0.025, gain * 0.8, 'bandpass', 1600, this.drumBus, 1.8);
    this._noise(t + 0.022, 0.14, gain, 'bandpass', 1500, this.drumBus, 1.4);
  }

  _shaker(t, gain = 0.09) {
    this._noise(t, 0.038, gain, 'bandpass', 6500, this.drumBus, 2.2);
  }

  _hat(t, gain = 0.14, dur = 0.045) {
    this._noise(t, dur, gain, 'highpass', 7500, this.drumBus);
  }

  /* -------------------------------------------------------------- */
  /* 多巴胺音效矩阵 (SFX)                                            */
  /* -------------------------------------------------------------- */

  get sfxDest() { return this.sfxGain; }

  /** 答对音效：随 Gear 1~9 层层叠加（双音和弦铃声 → 涡轮泄压 → 合成欢呼掌声 → 史诗重低音） */
  correct(gear = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const trans = GEAR_TRACKS[Math.max(1, Math.min(9, gear))].transpose;

    // Gear 1~2+：清脆双音/三音和弦铃声 (Chime)
    [0, 4, 7, 12].slice(0, gear >= 5 ? 4 : 3).forEach((d, i) => {
      this._tone(72 + trans + d, t + i * 0.032, 0.34, 'triangle', 0.2, null, 0, this.sfxGain);
    });

    // Gear 3+：叠加涡轮泄压阀声 (Turbo Swoosh)
    if (gear >= 3) this.turbo();

    // Gear 5+：叠加合成欢呼掌声 (Crowd Cheer & Applause)
    if (gear >= 5) this.cheer(gear >= 7 ? 0.24 : 0.16);

    // Gear 9：超音速冲线重低音轰鸣
    if (gear >= 9) {
      this._tone(36 + trans, t, 0.55, 'sawtooth', 0.22, 24 + trans, 900, this.sfxGain);
    }
  }

  /** 答错音效：零惩罚喜剧感 弹簧滑音 (Boing) + 轮胎打滑尖叫 (Tire Skid) */
  wrong() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // 1. 滑稽弹簧 Boing（频率快速上下震荡弯曲）
    const boing = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boing.type = 'sine';
    boing.frequency.setValueAtTime(160, t);
    boing.frequency.exponentialRampToValueAtTime(340, t + 0.09);
    boing.frequency.exponentialRampToValueAtTime(140, t + 0.19);
    boing.frequency.exponentialRampToValueAtTime(260, t + 0.28);
    boing.frequency.exponentialRampToValueAtTime(110, t + 0.42);
    bg.gain.setValueAtTime(0.32, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);
    boing.connect(bg);
    bg.connect(this.sfxGain);
    boing.start(t);
    boing.stop(t + 0.45);

    // 2. 橡胶轮胎摩擦尖叫 Skid（高共振带通噪声 + 俯冲调制锯齿波）
    this._noise(t + 0.03, 0.34, 0.24, 'bandpass', 2100, this.sfxGain, 4.5);
    this._tone(78, t + 0.04, 0.28, 'sawtooth', 0.11, 61, 2400, this.sfxGain);
  }

  /** 点击正确卡片“救车回正”音效 */
  rescue() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [67, 72, 76, 79].forEach((m, i) => {
      this._tone(m, t + i * 0.055, 0.22, 'triangle', 0.2, null, 0, this.sfxGain);
    });
  }

  combo(n = 1) {
    if (!this.ctx) return;
    const m = 76 + Math.min(14, n);
    this._tone(m, this.ctx.currentTime, 0.11, 'square', 0.11, null, 0, this.sfxGain);
  }

  /** 真实涡轮增压泄压阀声 (Turbo Blow-Off Valve Swoosh / Flutter) */
  turbo() {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(1100, t);
    bp.frequency.exponentialRampToValueAtTime(4800, t + 0.11);
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.42);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.04);
    // 涡轮叶片颤振包络 (Psssh-tu-tu-tu)
    g.gain.setValueAtTime(0.16, t + 0.14);
    g.gain.setValueAtTime(0.24, t + 0.19);
    g.gain.setValueAtTime(0.11, t + 0.25);
    g.gain.setValueAtTime(0.17, t + 0.30);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.47);
  }

  /** 合成赛场欢呼与密集掌声 (Synthesized Crowd Cheer & Applause) */
  cheer(gain = 0.18) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // 多颗粒交错拍手脉冲
    for (let i = 0; i < 6; i++) {
      const offset = i * 0.038 + Math.random() * 0.015;
      this._noise(t + offset, 0.12, gain * 0.75, 'bandpass', 1400 + i * 220, this.sfxGain, 2.0);
    }
    // 赛场人声欢呼共振带
    this._noise(t + 0.02, 0.45, gain * 0.6, 'bandpass', 950, this.sfxGain, 1.5);
  }

  /** 氮气罐合体喷射声 */
  nitro() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.52, 0.28, 'lowpass', 1800, this.sfxGain);
    this._tone(48, t, 0.46, 'sawtooth', 0.18, 74, 2400, this.sfxGain);
  }

  milestone() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((m, i) => {
      this._tone(m, t + i * 0.08, 0.48, 'triangle', 0.22, null, 0, this.sfxGain);
    });
    this.cheer(0.25);
  }

  crate() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [84, 88, 91, 96].forEach((m, i) => {
      this._tone(m, t + i * 0.05, 0.3, 'sine', 0.16, null, 0, this.sfxGain);
    });
    this.nitro();
  }

  /** 跨越 万/十万/百万/千万/亿 的马力破表音效 */
  recordBreak(band = 4) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(50, t, 0.72, 'sawtooth', 0.3, 88, 0, this.sfxGain);
    [0, 7, 12, 16, 19].forEach((d, i) => {
      this._tone(72 + d + Math.min(12, (band - 4) * 2), t + 0.08 + i * 0.065, 0.58, 'square', 0.12, null, 0, this.sfxGain);
    });
    this._noise(t, 0.55, 0.26, 'lowpass', 2200, this.sfxGain);
  }

  countdownTick(urgent = false) {
    if (!this.ctx) return;
    this._tone(urgent ? 88 : 80, this.ctx.currentTime, 0.09, 'square', 0.13, null, 0, this.sfxGain);
  }

  firework() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(90, t, 0.34, 'sine', 0.12, 46, 0, this.sfxGain);
    this._noise(t + 0.28, 0.52, 0.3, 'highpass', 2600, this.sfxGain);
  }

  /** Reach 听牌时刻：引擎拉高转速升调 Riser + 密集军鼓滚奏预热 */
  reachRiser() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // 赛车引擎双锯齿升调 Riser
    this._tone(48, t, 1.35, 'sawtooth', 0.2, 84, 3200, this.sfxGain);
    this._tone(55, t, 1.35, 'square', 0.12, 91, 2800, this.sfxGain);
    // 军鼓加速滚奏 (Snare Roll Crescendo)
    const hits = [0, 0.18, 0.34, 0.48, 0.60, 0.70, 0.79, 0.87, 0.94, 1.0, 1.05, 1.1, 1.15, 1.2];
    hits.forEach((offset, idx) => {
      const vol = 0.12 + (idx / hits.length) * 0.26;
      this._noise(t + offset, 0.08, vol, 'highpass', 1900, this.sfxGain);
    });
  }

  /** Reach 听牌答对瞬间：轰然重低音 Drop + 欢呼爆发 */
  reachDrop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // 808 重低音轰然下潜 Drop
    this._tone(42, t, 0.85, 'sine', 0.45, 24, 0, this.sfxGain);
    this._tone(42, t, 0.65, 'sawtooth', 0.28, 26, 900, this.sfxGain);
    // 闪光镲片 Crash + 赛场欢呼
    this._noise(t, 0.7, 0.32, 'highpass', 3200, this.sfxGain);
    this.cheer(0.28);
  }

  /* -------------------------------------------------------------- */
  /* 英文发音 (TTS) + BGM 自动压低 (Ducking)                         */
  /* -------------------------------------------------------------- */

  /**
   * 发音期间将 BGM 音量压低 30%（factor = 0.7），保证单词读音清晰洪亮
   */
  duck(ms = 450, factor = 0.7) {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const g = this.musicGain.gain;
    const targetVol = this.baseMusicVol * factor;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(targetVol, t + 0.04);
    g.setValueAtTime(targetVol, t + ms / 1000);
    g.linearRampToValueAtTime(this.baseMusicVol, t + ms / 1000 + 0.22);
  }

  restoreDuck() {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const g = this.musicGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(this.baseMusicVol, t + 0.16);
  }

  /** 停止当前正在播放的单词发音（兼容在线 Audio 与原生 TTS） */
  stopSpeech() {
    this._speakSeq++;
    if (this._pendingSpeakTimer) {
      clearTimeout(this._pendingSpeakTimer);
      this._pendingSpeakTimer = null;
    }
    if (this._wordAudioTimer) {
      clearTimeout(this._wordAudioTimer);
      this._wordAudioTimer = null;
    }
    if (this._currentWordAudio) {
      const prev = this._currentWordAudio;
      this._currentWordAudio = null;
      prev.onplaying = null;
      prev.onended = null;
      prev.onerror = null;
      try {
        prev.pause();
        prev.currentTime = 0;
      } catch { /* ignore reset errors before metadata load */ }
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    this.restoreDuck();
  }

  /** 清空待执行的后台音频预加载定时器 */
  _clearPreloadTimers() {
    if (!this._preloadTimers.length) return;
    for (const id of this._preloadTimers) clearTimeout(id);
    this._preloadTimers.length = 0;
  }

  /** 获取或创建带 LRU 缓存的词典真人 Audio 实例 */
  _getOrCreateWordAudio(cleanWord) {
    const key = cleanWord.toLowerCase();
    const cached = this._wordAudioCache.get(key);
    if (cached) {
      // 刷新 LRU 顺序
      this._wordAudioCache.delete(key);
      this._wordAudioCache.set(key, cached);
      return cached;
    }
    const audioEl = new Audio(buildWordAudioUrl(cleanWord));
    audioEl.preload = 'auto';
    audioEl.volume = 1;
    this._wordAudioCache.set(key, audioEl);
    if (this._wordAudioCache.size > WORD_AUDIO_CACHE_MAX) {
      const oldestKey = this._wordAudioCache.keys().next().value;
      const oldestEl = this._wordAudioCache.get(oldestKey);
      if (oldestEl && oldestEl !== this._currentWordAudio) {
        this._wordAudioCache.delete(oldestKey);
      }
    }
    return audioEl;
  }

  /**
   * 预加载当前关卡词库的真人发音（仅在安卓在线音频模式下生效，避免苹果等平台产生多余请求）
   */
  preloadWords(words = []) {
    if (!this.useOnlineAudio || !this.voiceEnabled || !Array.isArray(words) || !words.length) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this._clearPreloadTimers();

    const seen = new Set();
    const list = [];
    for (const item of words) {
      const raw = typeof item === 'string' ? item : item?.en;
      const clean = raw ? String(raw).trim() : '';
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key) || this._wordAudioCache.has(key)) continue;
      seen.add(key);
      list.push(clean);
    }

    // 错峰预加载，优先把带宽留给首题实时播放，其余单词在答题间隙静默缓冲
    list.forEach((word, idx) => {
      const timerId = setTimeout(() => {
        if (!this.voiceEnabled) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        try {
          const el = this._getOrCreateWordAudio(word);
          if (el.readyState === 0) el.load();
        } catch { /* ignore preload errors */ }
      }, 120 + idx * 65);
      this._preloadTimers.push(timerId);
    });
  }

  /**
   * 在线真人词典音频优先播放（有道美式真人发音 + Map 缓存 + 防连点重叠 + 1.5s 超时/离线优雅降级 TTS）
   */
  playWordAudio(word) {
    if (!this.voiceEnabled || !word) return;
    const clean = String(word).trim();
    if (!clean) return;

    // 防止连点重叠：立即暂停并重置上一条音频/TTS
    this.stopSpeech();
    const seq = this._speakSeq;

    // 离线状态直接降级到浏览器 TTS
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this._speakTTS(clean);
      return;
    }

    const key = clean.toLowerCase();
    const audioEl = this._getOrCreateWordAudio(clean);
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch { /* ignore */ }
    this._currentWordAudio = audioEl;

    let settled = false;
    const cleanupHandlers = () => {
      if (this._wordAudioTimer) {
        clearTimeout(this._wordAudioTimer);
        this._wordAudioTimer = null;
      }
      audioEl.onplaying = null;
      audioEl.onended = null;
      audioEl.onerror = null;
    };

    const fallbackToTTS = () => {
      if (settled || seq !== this._speakSeq) return;
      settled = true;
      cleanupHandlers();
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch { /* ignore */ }
      if (this._currentWordAudio === audioEl) this._currentWordAudio = null;
      // 移除异常缓存项，下次可重新请求
      if (this._wordAudioCache.get(key) === audioEl) this._wordAudioCache.delete(key);
      this._speakTTS(clean);
    };

    audioEl.onplaying = () => {
      if (seq !== this._speakSeq) return;
      settled = true;
      if (this._wordAudioTimer) {
        clearTimeout(this._wordAudioTimer);
        this._wordAudioTimer = null;
      }
      const estimatedMs = Math.max(450, Math.min(2600, clean.length * 85));
      const durMs = Number.isFinite(audioEl.duration) && audioEl.duration > 0
        ? Math.max(400, Math.min(3000, audioEl.duration * 1000))
        : estimatedMs;
      this.duck(durMs, 0.7);
    };

    audioEl.onended = () => {
      if (seq !== this._speakSeq) return;
      cleanupHandlers();
      if (this._currentWordAudio === audioEl) this._currentWordAudio = null;
      this.restoreDuck();
    };

    audioEl.onerror = () => {
      fallbackToTTS();
    };

    // 1.5 秒加载超时兜底
    this._wordAudioTimer = setTimeout(() => {
      fallbackToTTS();
    }, WORD_AUDIO_TIMEOUT_MS);

    try {
      const playPromise = audioEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          if (err && err.name === 'AbortError') return;
          fallbackToTTS();
        });
      }
    } catch {
      fallbackToTTS();
    }
  }

  /** 原生浏览器 speechSynthesis 朗读（苹果等平台首选；安卓离线/超时兜底） */
  _speakTTS(text, { immediate = false } = {}) {
    if (!this.voiceEnabled || !text || !('speechSynthesis' in window)) return;
    const seq = ++this._speakSeq;
    if (this._pendingSpeakTimer) {
      clearTimeout(this._pendingSpeakTimer);
      this._pendingSpeakTimer = null;
    }
    const synth = window.speechSynthesis;
    // 已知浏览器坑：cancel() 后同一 tick 立即 speak()，新 utterance 会被
    // 一并取消（iOS Safari / Chrome 均有此问题），第一题尤其容易中招
    // （预热的静音 utterance 还在队列里）。因此 cancel 后延迟一小段时间再发声。
    const needCancel = !immediate && (synth.speaking || synth.pending);
    if (needCancel) {
      try { synth.cancel(); } catch { /* ignore */ }
    }
    const doSpeak = () => {
      this._pendingSpeakTimer = null;
      if (seq !== this._speakSeq || !this.voiceEnabled) return;
      try {
        if (synth.paused) synth.resume();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = 0.9;
        u.pitch = 1.04;
        u.volume = 1;

        const voices = (this._voices && this._voices.length) ? this._voices : synth.getVoices();
        const preferred =
          voices.find((v) => /google\s*us\s*english/i.test(v.name))
          || voices.find((v) => /en-(US|GB)/i.test(v.lang) && /natural|enhanced|premium|samantha|alex|google|daniel/i.test(v.name))
          || voices.find((v) => /^en-(US|GB)/i.test(v.lang))
          || voices.find((v) => /^en/i.test(v.lang));
        if (preferred) u.voice = preferred;

        // 立即触发 Ducking（压低 30%），并在朗读结束事件时平滑恢复
        const estimatedMs = Math.max(450, Math.min(2600, text.length * 85));
        this.duck(estimatedMs, 0.7);
        u.onstart = () => this.duck(estimatedMs, 0.7);
        u.onend = () => this.restoreDuck();
        u.onerror = () => this.restoreDuck();

        synth.speak(u);
      } catch (err) {
        console.warn('[Audio] 发音失败：', err);
      }
    };
    if (needCancel) {
      this._pendingSpeakTimer = setTimeout(doSpeak, 70);
    } else {
      doSpeak();
    }
  }

  /* -------------------------------------------------------------- */
  /* 3D 赛道真实感音效：引擎 / 漂移 / 落地（分层合成，无外部音频文件） */
  /* -------------------------------------------------------------- */

  /**
   * 启动持续引擎声。kind: 'v12'|'v16'|'rotary'|'v8'|'v10'|'flat6'|'v8na'|'v8sc'|'v6tt'|'electric'|'rex'
   * 燃油车 = 锯齿基频 + 方波谐波 + 正弦次低音 + 排气噪声，经动态低通；
   * 电车 = 低沉正弦轰鸣 + 三角谐波 + 风噪。转速由 updateRaceEngine 驱动。
   * 2027-01-01 按 Tanis 反馈整体降调：基频约降三成、低通截止减半、
   * 高次谐波/增压哨压低、次低音加重，避免尖锐刺耳。
   * 同日二轮：高音再削一半以上、中音继续削——低通截止再降约五成，
   * 串联中频凹陷（900Hz 峰值 -9dB）与高频搁架（3kHz 起 -18dB），
   * 谐波/哨音/排气噪声增益同步腰斩，次低音层不动，整体更闷更沉。
   */
  startRaceEngine(kind = 'v12') {
    this.resume();
    if (!this.ctx || !this.sfxGain) return false;
    this.stopRaceEngine(true);
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const electric = kind === 'electric';
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.16, t + 0.6);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = electric ? 800 : 340;
    filter.Q.value = 0.8;
    // 中音凹陷 + 高音搁架：高音削一半以上（-18dB ≈ 幅度 1/8），中音 -9dB
    const midCut = ctx.createBiquadFilter();
    midCut.type = 'peaking'; midCut.frequency.value = 900; midCut.Q.value = 0.9; midCut.gain.value = -9;
    const highCut = ctx.createBiquadFilter();
    highCut.type = 'highshelf'; highCut.frequency.value = 2800; highCut.gain.value = -18;
    filter.connect(midCut); midCut.connect(highCut); highCut.connect(out);
    out.connect(this.sfxGain);

    const mk = (type, freq, gain) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freq;
      const g = ctx.createGain(); g.gain.value = gain;
      o.connect(g); g.connect(filter); o.start(t);
      return { o, g };
    };
    let layers;
    if (electric) {
      layers = [mk('sine', 210, 0.55), mk('triangle', 420, 0.09), mk('sine', 840, 0.015)];
    } else if (kind === 'v8') {
      layers = [mk('sawtooth', 40, 0.52), mk('square', 80, 0.14), mk('sine', 20, 0.62), mk('sawtooth', 120, 0.035)];
    } else if (kind === 'v8na') {
      // 4.6L 自然吸气 V8（Mustang GT）：低沉隆隆，基频最低、无增压哨
      layers = [mk('sawtooth', 36, 0.55), mk('square', 72, 0.15), mk('sine', 18, 0.64), mk('sawtooth', 108, 0.03)];
    } else if (kind === 'v8sc') {
      // 6.2L 机械增压 HEMI V8（Challenger Demon）：V8 咆哮 + 增压器尖啸层
      layers = [mk('sawtooth', 39, 0.53), mk('square', 78, 0.14), mk('sine', 19.5, 0.62), mk('sawtooth', 117, 0.04), mk('sine', 880, 0.008)];
    } else if (kind === 'v6tt') {
      // 3.5L 双涡轮 EcoBoost V6（F-150 Raptor）：基频偏高、涡轮哨 + 排气闷响
      layers = [mk('sawtooth', 44, 0.48), mk('square', 88, 0.12), mk('sine', 22, 0.58), mk('sawtooth', 132, 0.035), mk('sine', 720, 0.007)];
    } else if (kind === 'flat6') {
      // 3.7L 双涡轮水平对置六缸：基频介于 V8/V12 之间，带涡轮哨音层
      layers = [mk('sawtooth', 46, 0.5), mk('square', 92, 0.13), mk('sine', 23, 0.6), mk('sawtooth', 138, 0.04), mk('sine', 680, 0.006)];
    } else if (kind === 'rex') {
      layers = [mk('sawtooth', 34, 0.57), mk('square', 68, 0.16), mk('sine', 17, 0.66), mk('sawtooth', 102, 0.045)];
    } else { // v12 / v10 高转（降调后仍保留层次，但不再尖啸）
      layers = [mk('sawtooth', 50, 0.48), mk('square', 100, 0.12), mk('sine', 25, 0.58), mk('sawtooth', 150, 0.04), mk('sawtooth', 200, 0.018)];
    }
    // 排气/风噪层
    let noise = null, noiseGain = null, noiseFilter = null;
    if (this.noiseBuffer) {
      noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer; noise.loop = true;
      noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = electric ? 650 : 260;
      noiseFilter.Q.value = 0.7;
      noiseGain = ctx.createGain(); noiseGain.gain.value = electric ? 0.02 : 0.045;
      noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(filter);
      noise.start(t);
    }
    // 漂移轮胎尖叫层（持续噪声，增益由横移强度驱动，默认静音）
    let drift = null, driftGain = null, driftFilter = null, driftLfo = null;
    if (this.noiseBuffer) {
      drift = ctx.createBufferSource();
      drift.buffer = this.noiseBuffer; drift.loop = true;
      drift.playbackRate.value = 0.7;
      driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1150; driftFilter.Q.value = 7;
      const driftFilter2 = ctx.createBiquadFilter();
      driftFilter2.type = 'bandpass';
      driftFilter2.frequency.value = 2300; driftFilter2.Q.value = 5;
      driftGain = ctx.createGain(); driftGain.gain.value = 0;
      drift.connect(driftFilter); driftFilter.connect(driftGain);
      drift.connect(driftFilter2); driftFilter2.connect(driftGain);
      driftGain.connect(this.sfxGain);
      // 尖叫频率微颤，避免电子感
      driftLfo = ctx.createOscillator();
      driftLfo.frequency.value = 11;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 90;
      driftLfo.connect(lfoGain); lfoGain.connect(driftFilter.frequency);
      drift.start(t); driftLfo.start(t);
    }
    this._raceEngine = { kind, electric, out, filter, layers, noise, noiseGain, noiseFilter, drift, driftGain, driftFilter, driftLfo };
    return true;
  }

  /**
   * 每帧更新引擎：rpm01 转速 0~1（由速度/档位推导），load01 油门负荷，
   * drift01 漂移强度。全部 setTargetAtTime 平滑，避免拉链噪声。
   */
  updateRaceEngine(rpm01 = 0.4, load01 = 0.6, drift01 = 0) {
    const e = this._raceEngine;
    if (!e || !this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = Math.max(0, Math.min(1, rpm01));
    const load = Math.max(0, Math.min(1, load01));
    // 落地侧链闪避：触地瞬间压低引擎，让落地声穿透
    const duck = (this._landingDuckUntil && t < this._landingDuckUntil) ? 0.3 : 1;
    if (e.electric) {
      const base = 175 + rpm * 620;
      const mult = [1, 2, 4];
      e.layers.forEach((l, i) => l.o.frequency.setTargetAtTime(base * mult[i], t, 0.06));
      e.filter.frequency.setTargetAtTime(650 + rpm * 850, t, 0.08);
      if (e.noiseFilter) e.noiseFilter.frequency.setTargetAtTime(420 + rpm * 560, t, 0.1);
      if (e.noiseGain) e.noiseGain.gain.setTargetAtTime(0.015 + rpm * 0.045, t, 0.1);
      e.out.gain.setTargetAtTime((0.08 + load * 0.1) * duck, t, duck < 1 ? 0.012 : 0.09);
    } else {
      const base = (e.kind === 'v16' ? 50 : e.kind === 'rotary' ? 52 : e.kind === 'rex' ? 32 : e.kind === 'v8na' ? 34 : e.kind === 'v8' || e.kind === 'v8sc' ? 37 : e.kind === 'v6tt' ? 42 : e.kind === 'flat6' ? 44 : 48) + rpm * (e.kind === 'v8na' ? 92 : e.kind === 'v8' || e.kind === 'v8sc' ? 105 : e.kind === 'v6tt' ? 112 : e.kind === 'flat6' ? 118 : 130);
      const mult = e.kind === 'flat6' ? [1, 2, 0.5, 3, 12] : e.kind === 'v8sc' ? [1, 2, 0.5, 3, 18] : e.kind === 'v6tt' ? [1, 2, 0.5, 3, 13] : e.layers.length >= 5 ? [1, 2, 0.5, 3, 4] : [1, 2, 0.5, 3];
      e.layers.forEach((l, i) => l.o.frequency.setTargetAtTime(base * mult[i], t, 0.045));
      e.filter.frequency.setTargetAtTime(210 + rpm * 760 + load * 180, t, 0.06);
      if (e.noiseFilter) e.noiseFilter.frequency.setTargetAtTime(200 + rpm * 340, t, 0.08);
      if (e.noiseGain) e.noiseGain.gain.setTargetAtTime(0.025 + load * 0.05, t, 0.08);
      e.out.gain.setTargetAtTime((0.11 + load * 0.14) * duck, t, duck < 1 ? 0.012 : 0.07);
    }
    if (e.driftGain) {
      const d = Math.max(0, Math.min(1, drift01));
      e.driftGain.gain.setTargetAtTime(d * d * 0.34, t, d > 0.02 ? 0.03 : 0.09);
      if (e.driftFilter) e.driftFilter.frequency.setTargetAtTime(980 + d * 620, t, 0.05);
    }
  }

  stopRaceEngine(immediate = false) {
    const e = this._raceEngine;
    if (!e || !this.ctx) { this._raceEngine = null; return; }
    this._raceEngine = null;
    const t = this.ctx.currentTime;
    const fade = immediate ? 0.03 : 0.35;
    try {
      e.out.gain.cancelScheduledValues(t);
      e.out.gain.setTargetAtTime(0.0001, t, fade / 3);
      if (e.driftGain) e.driftGain.gain.setTargetAtTime(0, t, 0.03);
      const stopAt = t + fade + 0.1;
      e.layers.forEach((l) => { try { l.o.stop(stopAt); } catch { /* 已停 */ } });
      [e.noise, e.drift, e.driftLfo].forEach((n) => { if (n) { try { n.stop(stopAt); } catch { /* 已停 */ } } });
    } catch { /* 忽略 */ }
  }

  /**
   * 落地冲击：深沉闷响 + 车身敲击中频 + 轮胎拍地 + 悬挂吱呀，
   * 回弹压缩时再补小闷响（与 1.85Hz 悬挂振荡同步）。
   * intensity 0~1（720° 翻滚=1，360°=0.75）。手机扬声器低频弱，
   * 因此中频敲击层是主力，触地时引擎侧链闪避让它穿透。
   */
  raceLanding(intensity = 0.7) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // 映射到 0.2~0.88，避免 720° 落地峰值削波
    const k = 0.2 + 0.68 * Math.max(0, Math.min(1, intensity));
    this._landingDuckUntil = t + 0.3;
    const thump = (when, gain, f0, f1, dur) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, when);
      osc.frequency.exponentialRampToValueAtTime(f1, when + dur * 0.7);
      g.gain.setValueAtTime(gain, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(when); osc.stop(when + dur + 0.02);
    };
    // 主闷响（比旧版 0.65 增益大幅提升）+ 车身敲击中频（手机可闻）
    thump(t, 1.25 * k, 118, 42, 0.42);
    const knock = this.ctx.createOscillator();
    const kg = this.ctx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(235, t);
    knock.frequency.exponentialRampToValueAtTime(96, t + 0.16);
    kg.gain.setValueAtTime(0.8 * k, t);
    kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    knock.connect(kg); kg.connect(this.sfxGain);
    knock.start(t); knock.stop(t + 0.26);
    // 轮胎拍地 + 路面摩擦
    this._noise(t, 0.2, 0.7 * k, 'lowpass', 1500, this.sfxGain);
    this._noise(t + 0.01, 0.34, 0.55 * k, 'bandpass', 650, this.sfxGain, 1.1);
    this._noise(t, 0.07, 0.4 * k, 'highpass', 3200, this.sfxGain);
    // 悬挂二次压缩小闷响（约 0.67s，与颠簸第二下同步）
    thump(t + 0.67, 0.5 * k, 96, 48, 0.3);
    this._noise(t + 0.67, 0.12, 0.28 * k, 'lowpass', 1100, this.sfxGain);
    // 悬挂回弹吱呀（短促下扫共振，增益提升）
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 9;
      bp.frequency.setValueAtTime(620, t + 0.07);
      bp.frequency.exponentialRampToValueAtTime(290, t + 0.34);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0001, t + 0.07);
      cg.gain.exponentialRampToValueAtTime(0.2 * k, t + 0.13);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      src.connect(bp); bp.connect(cg); cg.connect(this.sfxGain);
      src.start(t + 0.07); src.stop(t + 0.42);
    }
  }

  /** 斜坡起飞呼啸 */
  raceLaunch() {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.32);
    bp.frequency.exponentialRampToValueAtTime(900, t + 0.85);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    src.connect(bp); bp.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + 0.95);
  }

  /** 贴身超车多普勒呼啸 */
  raceNearMiss() {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 2.2;
    bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(520, t + 0.38);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    src.connect(bp); bp.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + 0.46);
  }

  /**
   * 在用户手势（click）同步调用栈内真发音，用于每局第一个单词。
   * iOS Safari 只认手势内真实音量的 speak() 解锁 TTS；静音预热无效，
   * 异步加载后（脱离手势）的首次发音会被静默丢弃。
   * immediate 路径不 cancel、不延迟，保证 speak() 就在手势内执行。
   */
  speakNow(text) {
    if (!this.voiceEnabled || !text) return;
    if (this.useOnlineAudio) {
      this.playWordAudio(text);
      return;
    }
    this._speakTTS(text, { immediate: true });
  }

  speak(text) {
    if (!this.voiceEnabled || !text) return;
    if (this.useOnlineAudio) {
      this.playWordAudio(text);
      return;
    }
    this._speakTTS(text);
  }
}

export const audio = new AudioEngine();
