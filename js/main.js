/**
 * main.js — 游戏主控制器
 * 模式流转 / 答题判定 / 磁吸合体编排 / 救车回正 / 自适应难度 / 结算与车库
 */

import {
  Clock, TweenManager, Ease, clamp, randInt, shuffle, pick,
} from './core.js';
import {
  getWordsByLevel, getWordsByTier, getWordById, makeQuestion, LEVEL_NAMES,
} from './vocab.js';
import {
  championshipE, overdriveE, endlessE, gearFromE,
  HPState, ComboWindow, CAT,
  BASE_SCORE, OVERDRIVE_MS, overdriveScore, canUnlockOverdrive,
} from './scoring.js';
import { Store, CARS, PARTS } from './store.js';
import { audio } from './audio.js';
import { FX } from './fx.js';
import { Background } from './bg.js';
import { Car } from './car.js';

/* ------------------------------------------------------------------ */
/* DOM                                                                 */
/* ------------------------------------------------------------------ */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const dom = {
  stage: $('#stage'),
  bg: $('#bg-canvas'),
  fx: $('#fx-canvas'),
  carLayer: $('#car-layer'),
  titleCar: $('#title-car'),
  wordCard: $('#word-card'),
  wordEn: $('#word-en'),
  wordIpa: $('#word-ipa'),
  wordPos: $('#word-pos'),
  options: $('#options-grid'),
  feedback: $('#feedback-line'),
  hudGear: $('#hud-gear'),
  hudCombo: $('#hud-combo'),
  comboFill: $('#combo-fill'),
  hudMeter: $('#hud-meter'),
  meterLabel: $('#meter-label'),
  lapDots: $('#lap-dots'),
  speed: $('#speed-value'),
  modeTag: $('#mode-tag'),
  stageProgress: $('#stage-progress'),
  pitBtn: $('#btn-pit'),
  airdrop: $('#airdrop-banner'),
  reach: $('#reach-overlay'),
  countdown: $('#big-countdown'),
  toast: $('#toast'),
  levelPicker: $('#level-picker'),
  resultTrophy: $('#result-trophy'),
  resultKicker: $('#result-kicker'),
  resultTitle: $('#result-title'),
  resultSub: $('#result-sub'),
  resScore: $('#res-score'),
  resHp: $('#res-hp'),
  resCombo: $('#res-combo'),
  resAccuracy: $('#res-accuracy'),
  resVocab: $('#res-vocab'),
  resTime: $('#res-time'),
  resultUnlocks: $('#result-unlocks'),
  btnOverdrive: $('#btn-overdrive'),
  garageCars: $('#garage-cars'),
  garageParts: $('#garage-parts'),
  garageCar: $('#garage-car'),
};

/* ------------------------------------------------------------------ */
/* 实例与状态                                                          */
/* ------------------------------------------------------------------ */

const clock = new Clock();
const tweens = new TweenManager();
const store = new Store();
const hp = new HPState();
const comboWin = new ComboWindow();
const cat = new CAT();
const bg = new Background(dom.bg);
const fx = new FX(dom.fx);
const raceCar = new Car(dom.carLayer, store.equipped);
const titleCar = new Car(dom.titleCar, store.equipped);
const garageCar = new Car(dom.garageCar, store.equipped);

const S = {
  screen: 'title',
  mode: null,          // championship | endless | overdrive
  resultFrom: null,
  selectedLevel: 1,
  level: 1,
  N: 15,
  queue: [],
  pendingReviews: [],
  reviewActive: new Set(),
  question: null,
  answered: false,
  waitingRescue: false,
  transitioning: false,
  primaryDone: 0,
  primaryAnswered: 0,
  totalAnswered: 0,
  firstCorrect: 0,
  combo: 0,
  maxCombo: 0,
  score: 0,
  extraScore: 0,
  startTime: 0,
  elapsed: 0,
  overdriveLeft: 0,
  odK: 0,
  lastCountdown: -1,
  E: 0.08,
  gear: 1,
  tier: 3,
  lap: 0,
  qInLap: 0,
  nextReachAt: 4,
  reachOn: false,
  nodeIndex: 0,
  unlocksThisRun: [],
  speed: 0,
  vocabEstimate: 0,
};

/* ------------------------------------------------------------------ */
/* 工具                                                                */
/* ------------------------------------------------------------------ */

function showScreen(name) {
  S.screen = name;
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === `screen-${name}`));
  if (name === 'race') requestAnimationFrame(resizeCanvases);
  if (name === 'title') {
    refreshTitle();
    titleCar.setConfig(store.equipped);
  }
  if (name === 'garage') renderGarage();
}

function resizeCanvases() {
  const rect = dom.stage.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  bg.resize(rect.width, rect.height, dpr);
  fx.resize(rect.width, rect.height, dpr);
}

function centerInStage(el) {
  const r = el.getBoundingClientRect();
  const s = dom.stage.getBoundingClientRect();
  return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 };
}

function enginePoint() {
  const r = dom.carLayer.getBoundingClientRect();
  const s = dom.stage.getBoundingClientRect();
  // 赛车正侧面朝右行驶 (+X)，前引擎舱 / 双机械增压器位于车体右侧约 70% 处
  return {
    x: r.left - s.left + r.width * 0.7,
    y: r.top - s.top + r.height * 0.44,
  };
}

function toast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.add('show');
  tweens.wait(1.9, () => dom.toast.classList.remove('show'));
}

function showAirdrop(title, sub = '零件已直接飞入车库') {
  dom.airdrop.innerHTML = `<strong>${title}</strong><small>${sub}</small>`;
  dom.airdrop.classList.remove('hidden');
  dom.airdrop.style.animation = 'none';
  void dom.airdrop.offsetWidth;
  dom.airdrop.style.animation = '';
  tweens.wait(2.8, () => dom.airdrop.classList.add('hidden'));
}

function timeString(ms) {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** 用 Tween 驱动 DOM transform，避免 CSS transition 与物理动画打架 */
function tweenTransform(el, target, duration, ease = Ease.outCubic, onComplete = null, delay = 0) {
  const o = { dx: 0, dy: 0, s: 1, r: 0 };
  const apply = () => {
    el.style.transform = `translate(${o.dx.toFixed(2)}px, ${o.dy.toFixed(2)}px) scale(${o.s.toFixed(3)}) rotate(${o.r.toFixed(2)}deg)`;
  };
  tweens.to(o, target, duration, ease, () => { apply(); if (onComplete) onComplete(); }, delay, apply);
}

/* ------------------------------------------------------------------ */
/* 初始化                                                              */
/* ------------------------------------------------------------------ */

function init() {
  // 设置
  const settings = store.settings;
  $('#set-sound').checked = settings.sound;
  $('#set-voice').checked = settings.voice;
  $('#set-motion').checked = settings.motion;
  audio.setEnabled(settings.sound);
  audio.setVoiceEnabled(settings.voice);
  document.body.classList.toggle('no-motion', !settings.motion);

  ['sound', 'voice', 'motion'].forEach((key) => {
    $(`#set-${key}`).addEventListener('change', (e) => {
      store.setSetting(key, e.target.checked);
      if (key === 'sound') { audio.setEnabled(e.target.checked); if (e.target.checked) audio.resume(); }
      if (key === 'voice') audio.setVoiceEnabled(e.target.checked);
      if (key === 'motion') document.body.classList.toggle('no-motion', !e.target.checked);
    });
  });

  // 首个用户手势解锁 AudioContext
  document.addEventListener('pointerdown', () => { audio.resume(); }, { once: true });

  // 关卡选择
  for (let lv = 1; lv <= 6; lv++) {
    const btn = document.createElement('button');
    btn.className = 'level-btn' + (lv === 1 ? ' selected' : '');
    btn.dataset.level = lv;
    btn.textContent = `L${lv}`;
    btn.title = LEVEL_NAMES[lv];
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      S.selectedLevel = lv;
      $$('.level-btn').forEach((b) => b.classList.toggle('selected', +b.dataset.level === lv));
    });
    dom.levelPicker.appendChild(btn);
  }

  $('#btn-championship').addEventListener('click', () => startChampionship(S.selectedLevel));
  $('#btn-endless').addEventListener('click', () => startEndless());
  $('#btn-garage').addEventListener('click', () => showScreen('garage'));
  $('#btn-garage-back').addEventListener('click', () => showScreen('title'));
  $('#btn-speak').addEventListener('click', () => { if (S.question) audio.speak(S.question.word.en); });
  dom.pitBtn.addEventListener('click', () => finishEndless());
  $('#btn-overdrive').addEventListener('click', () => startOverdrive());
  $('#btn-again').addEventListener('click', () => {
    audio.stopMusic();
    if (S.resultFrom === 'overdrive') startChampionship(S.level);
    else if (S.resultFrom === 'endless') startEndless();
    else startChampionship(S.level);
  });
  $('#btn-home').addEventListener('click', () => { audio.stopMusic(); audio.setReach(false); showScreen('title'); });

  window.addEventListener('resize', () => { if (S.screen === 'race') resizeCanvases(); });
  document.addEventListener('keydown', (e) => {
    if (S.screen !== 'race' || !S.question || S.answeringLocked()) return;
    if (['1', '2', '3', '4'].includes(e.key)) onOptionClick(+e.key - 1);
    if (e.key.toLowerCase() === 'r') audio.speak(S.question.word.en);
  });

  clock.add(onFrame);
  clock.start();
  refreshTitle();
  showScreen('title');
}

function refreshTitle() {
  $('#title-best-vocab').textContent = store.data.bestVocab.toLocaleString('en-US');
  $('#title-best-hp').textContent = store.data.bestHP.toLocaleString('en-US');
}

/* ------------------------------------------------------------------ */
/* 帧循环                                                              */
/* ------------------------------------------------------------------ */

function onFrame(dt) {
  tweens.update(dt);
  if (S.screen === 'title') {
    titleCar.update(dt, { speed: 18, gear: 2 });
  } else if (S.screen === 'garage') {
    garageCar.update(dt, { speed: 36, gear: 4 });
  }

  if (S.screen !== 'race') return;

  bg.setGear(S.gear);
  bg.setE(S.E);
  bg.update(dt);
  bg.draw();

  fx.update(dt);
  fx.draw();

  S.speed = 60 + S.gear * 42 + S.E * 90;
  raceCar.update(dt, { speed: S.speed, gear: S.gear });
  dom.speed.textContent = String(Math.round(S.speed)).padStart(3, '0');

  if (comboWin.update(dt * 1000) && S.combo > 0) {
    S.combo = 0;
    updateHUD();
  }

  if (S.mode === 'overdrive') updateOverdrive(dt);
}

/* ------------------------------------------------------------------ */
/* 局初始化                                                            */
/* ------------------------------------------------------------------ */

function prepareRun({ resetScore = true } = {}) {
  tweens.clear();
  fx.clear();
  hp.reset();
  comboWin.cancel();
  S.queue = [];
  S.pendingReviews = [];
  S.reviewActive.clear();
  S.question = null;
  S.answered = false;
  S.waitingRescue = false;
  S.transitioning = false;
  S.primaryDone = 0;
  S.primaryAnswered = 0;
  S.totalAnswered = 0;
  S.firstCorrect = 0;
  S.combo = 0;
  S.maxCombo = 0;
  S.elapsed = 0;
  S.startTime = performance.now();
  S.odK = 0;
  S.overdriveLeft = 0;
  S.lastCountdown = -1;
  S.tier = 3;
  S.lap = 0;
  S.qInLap = 0;
  S.nextReachAt = 4;
  S.nodeIndex = 0;
  S.unlocksThisRun = [];
  S.vocabEstimate = 0;
  S.E = 0.08;
  S.gear = 1;
  if (resetScore) S.score = 0;
  S.extraScore = 0;
  endReach(false, true);
  dom.airdrop.classList.add('hidden');
  dom.countdown.classList.add('hidden');
  cat.reset();
  audio.setReach(false);
  audio.setGear(1);
}

function startChampionship(level) {
  audio.stopMusic();
  prepareRun();
  S.mode = 'championship';
  S.level = level;
  S.N = 15;
  S.queue = shuffle(getWordsByLevel(level)).map((word) => ({ word, primary: true, review: false }));
  dom.pitBtn.classList.add('hidden');
  dom.modeTag.textContent = LEVEL_NAMES[level];
  renderLapDots();
  showScreen('race');
  audio.startMusic();
  nextQuestion();
}

function startEndless() {
  audio.stopMusic();
  prepareRun();
  S.mode = 'endless';
  S.N = 0;
  dom.pitBtn.classList.remove('hidden');
  dom.modeTag.textContent = '⚡ 无尽测速台 · Tier 3 起步';
  renderLapDots();
  showScreen('race');
  audio.startMusic();
  nextQuestion();
}

function startOverdrive() {
  audio.stopMusic();
  const keepScore = S.score;
  prepareRun({ resetScore: false });
  S.score = keepScore;
  S.mode = 'overdrive';
  S.N = 0;
  S.overdriveLeft = OVERDRIVE_MS;
  dom.pitBtn.classList.add('hidden');
  dom.modeTag.textContent = '🔥 氮气狂暴加时赛 · 30 秒';
  dom.countdown.classList.remove('hidden');
  renderLapDots();
  showScreen('race');
  audio.startMusic();
  nextQuestion();
}

/* ------------------------------------------------------------------ */
/* 出题                                                                */
/* ------------------------------------------------------------------ */

function reviewIndex() {
  return S.mode === 'championship' ? S.primaryDone : S.totalAnswered;
}

function addReview(word, dueAt) {
  if (S.reviewActive.has(word.id)) return;
  S.reviewActive.add(word.id);
  S.pendingReviews.push({ word, dueAt });
  store.addWrong(word.id, dueAt);
}

function collectDueReviews() {
  const idx = reviewIndex();
  const due = S.pendingReviews.filter((r) => r.dueAt <= idx && r.word.id !== S.question?.word.id);
  if (!due.length) return;
  S.pendingReviews = S.pendingReviews.filter((r) => r.dueAt > idx);
  due.reverse().forEach((r) => {
    S.reviewActive.delete(r.word.id); // 允许本次复习再次答错时重新排期
    S.queue.unshift({ word: r.word, primary: false, review: true });
  });
}

function nextQuestion() {
  if (S.transitioning) return;
  if (S.mode === 'championship' && S.primaryDone >= S.N && !S.queue.length) {
    finishChampionship();
    return;
  }

  collectDueReviews();

  let item = S.queue.shift();
  if (!item && (S.mode === 'endless' || S.mode === 'overdrive')) {
    let pool = getWordsByTier(S.mode === 'endless' ? cat.tier : S.level > 3 ? 7 : 4);
    let word = pick(pool);
    if (S.question && word.id === S.question.word.id) {
      const alt = pool.filter((w) => w.id !== word.id);
      if (alt.length) word = pick(alt);
    }
    item = { word, primary: true, review: false };
  }
  if (!item) { finishChampionship(); return; }

  S.question = makeQuestion(item.word);
  S.question.item = item;
  S.answered = false;
  S.waitingRescue = false;
  S.question.firstTryCorrect = false;
  resetVisuals();

  dom.wordEn.textContent = item.word.en;
  dom.wordIpa.textContent = item.word.ipa;
  dom.wordPos.textContent = item.word.pos;
  dom.feedback.textContent = item.review ? '错题复现 · 这次一次点对！' : '看英文，点中文';

  dom.options.innerHTML = '';
  dom.options.classList.add('pointer-locked');
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  S.question.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-card';
    btn.dataset.index = i;
    btn.innerHTML = `<span class="opt-index">${i + 1}</span><span class="opt-emoji">${opt.emoji}</span><span class="opt-label">${opt.zh}</span><span class="opt-pos">${opt.pos}</span>`;
    btn.addEventListener('click', () => {
      btn.blur();
      onOptionClick(i);
    });
    dom.options.appendChild(btn);
  });

  // 鼠标只要发生真实移动，立即解除切题后的驻留悬停锁，恢复丝滑 hover 反馈
  window.addEventListener('pointermove', () => {
    dom.options.classList.remove('pointer-locked');
  }, { once: true, passive: true });

  // Reach 听牌时刻（第 5/10/15 题前），需在 resetVisuals 之后点亮卡片
  if (S.mode === 'championship' && S.primaryDone === S.nextReachAt && S.nextReachAt <= 14) {
    S.nextReachAt += 5;
    triggerReach();
  }

  comboWin.reset();
  computeAndApplyIntensity();
  audio.speak(item.word.en);
  updateHUD();
}

function resetVisuals() {
  dom.wordCard.style.transform = '';
  dom.wordCard.style.visibility = '';
  dom.wordCard.classList.remove('reach-hot');
  Array.from(dom.options.children).forEach((el) => {
    el.style.transform = '';
    el.style.visibility = '';
    el.classList.remove('is-wrong', 'is-target', 'is-correct', 'dimmed');
  });
}

function computeAndApplyIntensity() {
  if (S.mode === 'championship') S.E = championshipE(S.primaryDone, S.N);
  else if (S.mode === 'overdrive') S.E = overdriveE(S.odK);
  else S.E = endlessE(S.lap, S.qInLap, S.combo);
  S.gear = gearFromE(S.E);
  audio.setGear(S.gear);
}

/* ------------------------------------------------------------------ */
/* 答题判定                                                            */
/* ------------------------------------------------------------------ */

S.answeringLocked = () => S.answered && !S.waitingRescue;

function onOptionClick(index) {
  if (!S.question || S.transitioning) return;
  const opt = S.question.options[index];
  const btn = dom.options.children[index];
  if (!btn) return;

  // 答错后等待救车：只有点亮的 correct 卡片有效
  if (S.answered && S.waitingRescue) {
    if (opt.correct) rescue(btn);
    else {
      btn.classList.remove('is-wrong');
      void btn.offsetWidth;
      btn.classList.add('is-wrong');
      audio.wrong();
    }
    return;
  }
  if (S.answered) return;

  S.answered = true;
  if (opt.correct) {
    S.question.firstTryCorrect = true;
    handleCorrect(btn);
  } else {
    handleWrong(btn);
  }
}

function handleCorrect(btn) {
  const item = S.question.item;
  if (item.primary) S.firstCorrect++;
  S.combo++;
  S.maxCombo = Math.max(S.maxCombo, S.combo);

  const crossed = hp.onCorrect(S.combo);
  if (crossed) {
    audio.recordBreak(crossed);
    fx.shockwave(centerInStage(dom.wordCard).x, centerInStage(dom.wordCard).y, '#ffd400', 300);
    fx.floatingText(centerInStage(dom.wordCard).x, centerInStage(dom.wordCard).y - 70, '马力破表！', '#ffd400', 34);
    toast('⚡ 马力破表！');
  }

  audio.correct(S.gear);
  if (S.combo > 1 && S.combo % 5 === 0) audio.combo(S.combo);
  bg.pulse();
  if (S.reachOn) endReach(true);

  btn.classList.add('is-correct');
  Array.from(dom.options.children).forEach((el, i) => { if (el !== btn) el.classList.add('dimmed'); });

  if (item.review) {
    store.resolveReview(item.word.id);
    S.reviewActive.delete(item.word.id);
  }
  if (S.mode === 'overdrive') {
    const gain = overdriveScore(S.odK);
    S.extraScore += gain;
    S.score += gain;
    S.odK++;
    fx.floatingText(centerInStage(btn).x, centerInStage(btn).y - 20, `+${gain}`, '#ffd400', 30);
  }

  // 磁吸碰撞 → NOS 合体 → 射入引擎
  mergeAndBoost(btn);

  computeAndApplyIntensity();
  updateHUD();
}

function handleWrong(btn) {
  S.combo = 0;
  audio.wrong();
  raceCar.skid();
  const p = centerInStage(btn);
  fx.skid(p.x, p.y);
  fx.floatingText(p.x, p.y - 30, '打滑！', '#ff7a18', 24);

  btn.classList.add('is-wrong');
  const answerBtn = dom.options.children[S.question.answerIndex];
  answerBtn.classList.add('is-target');
  Array.from(dom.options.children).forEach((el, i) => {
    if (el !== btn && el !== answerBtn) el.classList.add('dimmed');
  });

  const answerWord = S.question.item.word;
  const due = S.mode === 'championship'
    ? Math.min(S.N - 1, S.primaryDone + randInt(3, 6))
    : S.totalAnswered + randInt(3, 6);
  addReview(answerWord, due);

  dom.feedback.textContent = `${answerWord.emoji} ${answerWord.zh} — 点亮的卡片，点击救车回正！`;
  S.waitingRescue = true;
  updateHUD();
}

function rescue(btn) {
  S.waitingRescue = false;
  S.transitioning = true;
  btn.classList.remove('is-target');
  btn.classList.add('is-correct');
  audio.rescue();
  raceCar.wheelie();
  const p = centerInStage(btn);
  fx.sparkBurst(p.x, p.y, '#ffd54a', 20);
  fx.floatingText(p.x, p.y - 34, '救车成功 +', '#7cff3f', 26);
  dom.feedback.textContent = '救车成功！继续飞驰 →';
  if (S.question.item.review) {
    store.resolveReview(S.question.item.word.id);
    S.reviewActive.delete(S.question.item.word.id);
  }
  tweens.wait(0.62, () => { S.transitioning = false; advance(); });
}

function mergeAndBoost(answerBtn) {
  S.transitioning = true;
  const a = centerInStage(dom.wordCard);
  const b = centerInStage(answerBtn);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

  tweenTransform(dom.wordCard,
    { dx: mid.x - a.x, dy: mid.y - a.y, s: 0.42, r: -12 },
    0.32, Ease.inCubic, () => { dom.wordCard.style.visibility = 'hidden'; });

  tweenTransform(answerBtn,
    { dx: mid.x - b.x, dy: mid.y - b.y, s: 0.42, r: 12 },
    0.32, Ease.inCubic, () => { answerBtn.style.visibility = 'hidden'; }, 0.04);

  tweens.wait(0.34, () => {
    const flameColors = { blue: '#38bdf8', violet: '#b14cff', gold: '#ffc42e', rainbow: '#ff2bd6' };
    const nosColor = flameColors[store.equipped.flame] || '#38bdf8';
    fx.sparkBurst(mid.x, mid.y, '#ffffff', 18, 1.0);
    fx.shockwave(mid.x, mid.y, nosColor, 105);
    if (S.gear >= 5) fx.shake(4.5, 0.16);
    audio.nitro();
    fx.spawnNosCan(mid, enginePoint(), () => {
      raceCar.boost();
      audio.turbo();
      if (S.gear >= 3) fx.confetti(enginePoint().x, enginePoint().y, S.gear >= 5 ? 36 : 16);
      if (S.gear >= 5) fx.sideStreamers(12);
      if (S.gear >= 7) {
        fx.starRain(enginePoint().x, enginePoint().y - 30, 18);
        fx.fireworks(centerInStage(dom.stage).x, 120, S.gear >= 9 ? 3 : 2);
      }
      if (S.gear >= 9) fx.coinRain(centerInStage(dom.stage).x, 80, 16);
      tweens.wait(0.18, () => { S.transitioning = false; advance(); });
    }, nosColor);
  });
}

/* ------------------------------------------------------------------ */
/* 推进 / 节点 / Reach                                                 */
/* ------------------------------------------------------------------ */

function advance() {
  if (S.screen !== 'race' || !S.question) return;
  const item = S.question.item;
  const firstTry = S.question.firstTryCorrect;

  if (item.primary) {
    S.primaryDone++;
    S.primaryAnswered++;
  }
  S.totalAnswered++;

  if (S.mode === 'endless') {
    S.qInLap++;
    const res = cat.record(firstTry);
    S.tier = res.tier;
    S.vocabEstimate = cat.estimate();
    if (res.changed > 0) toast(`⬆ 升档！Tier ${S.tier}`);
    if (res.changed < 0) toast(`⬇ 降档 · Tier ${S.tier}（稳住节奏）`);
    if (S.totalAnswered % 10 === 0) onLapComplete();
  }

  if (S.mode === 'championship' && [5, 10, 15].includes(S.primaryDone)) {
    grantUnlock(`节点 ${S.primaryDone} 题 · 锻造解锁`);
  }

  if (S.mode === 'championship' && S.primaryDone >= S.N) {
    finishChampionship();
    return;
  }
  nextQuestion();
}

function onLapComplete() {
  S.lap++;
  S.qInLap = 0;
  bg.flashFinish();
  audio.milestone();
  fx.fireworks(centerInStage(dom.stage).x, 90, 3);
  grantUnlock(`LAP ${S.lap} 冲线 · 空投盲盒`);
  renderLapDots();
}

function grantUnlock(title) {
  const reward = store.grantNextUnlock(S.nodeIndex++);
  S.unlocksThisRun.push(reward);
  audio.crate();
  showAirdrop(`${title}：${reward.name}`, '已直接存入传奇车库 · 不打断做题');
  const r = dom.stage.getBoundingClientRect();
  fx.fireworks(r.width / 2, r.height * 0.22, 2);
  fx.forge(r.width / 2, r.height * 0.3, '#ffd54a');
}

function triggerReach() {
  S.reachOn = true;
  dom.reach.classList.remove('hidden');
  dom.wordCard.classList.add('reach-hot');
  bg.setReach(true);
  raceCar.setReach(true);
  audio.setReach(true);
  audio.reachRiser();
  tweens.wait(4.5, () => { if (S.reachOn) endReach(false); });
}

function endReach(success, silent = false) {
  if (!S.reachOn) {
    dom.reach.classList.add('hidden');
    raceCar.setReach(false);
    return;
  }
  S.reachOn = false;
  dom.reach.classList.add('hidden');
  dom.wordCard.classList.remove('reach-hot');
  bg.setReach(false);
  raceCar.setReach(false);
  audio.setReach(false);
  if (success && !silent) {
    audio.reachDrop();
    const r = dom.stage.getBoundingClientRect();
    fx.confetti(r.width / 2, r.height * 0.28, 60);
    fx.sideStreamers(16);
    fx.fireworks(r.width / 2, r.height * 0.2, 3);
  }
}

function updateOverdrive(dt) {
  S.overdriveLeft -= dt * 1000;
  if (S.overdriveLeft <= 0) {
    S.overdriveLeft = 0;
    finishOverdrive();
    return;
  }
  const secs = Math.ceil(S.overdriveLeft / 1000);
  dom.countdown.textContent = `${secs}s`;
  if (secs <= 5 && secs !== S.lastCountdown) {
    S.lastCountdown = secs;
    audio.countdownTick(true);
  }
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */

function renderLapDots() {
  const total = S.mode === 'championship' ? 15 : 10;
  dom.lapDots.innerHTML = Array.from({ length: total }, (_, i) => `<span class="lap-dot" data-i="${i}"></span>`).join('');
}

function updateHUD() {
  dom.hudGear.textContent = S.gear;
  dom.hudCombo.textContent = S.combo;
  dom.comboFill.style.width = `${(comboWin.ratio * 100).toFixed(1)}%`;

  if (S.mode === 'endless') {
    S.vocabEstimate = cat.estimate();
    dom.meterLabel.textContent = '实时预估词汇量';
    dom.hudMeter.textContent = `${S.vocabEstimate.toLocaleString('en-US')} 词`;
    dom.modeTag.textContent = `⚡ 无尽测速台 · Tier ${cat.tier} · LAP ${S.lap + 1}`;
    dom.stageProgress.textContent = `${S.totalAnswered % 10}/10`;
  } else if (S.mode === 'overdrive') {
    dom.meterLabel.textContent = '多巴胺马力';
    dom.hudMeter.textContent = hp.display();
    dom.stageProgress.textContent = `加时得分 ${S.extraScore}`;
  } else {
    dom.meterLabel.textContent = '多巴胺马力';
    dom.hudMeter.textContent = hp.display();
    dom.stageProgress.textContent = `${S.primaryDone}/${S.N}`;
  }

  const dots = dom.lapDots.children;
  if (S.mode === 'championship') {
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('done', i < S.primaryDone);
      dots[i].classList.toggle('current', i === S.primaryDone);
    }
  } else {
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('done', i < S.qInLap);
      dots[i].classList.toggle('current', i === S.qInLap);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 结算                                                                */
/* ------------------------------------------------------------------ */

function finishChampionship() {
  if (S.screen === 'result') return;
  S.score = BASE_SCORE + S.extraScore;
  S.resultFrom = 'championship';
  showResult({
    trophy: S.firstCorrect >= 12 ? '🏆' : '🏁',
    kicker: 'CHAMPIONSHIP RESULT',
    title: S.firstCorrect >= 12 ? '大满贯冲线！' : '冲线完成',
    sub: `${LEVEL_NAMES[S.level]} · 基础 15 题满分 100 已入账`,
    accuracyBase: 15,
  });
}

function finishEndless() {
  if (S.screen === 'result') return;
  S.resultFrom = 'endless';
  showResult({
    trophy: '⚡',
    kicker: 'ENDLESS DYNO REPORT',
    title: '进站结算',
    sub: `完成 ${S.lap} 个赛段 · 抵达 Tier ${cat.tier}`,
    accuracyBase: S.primaryAnswered,
  });
}

function finishOverdrive() {
  S.resultFrom = 'overdrive';
  showResult({
    trophy: '🔥',
    kicker: 'OVERDRIVE COMPLETE',
    title: '加时赛结束',
    sub: `加时得分 +${S.extraScore} · 已并入总成绩`,
    accuracyBase: S.totalAnswered,
  });
}

function showResult({ trophy, kicker, title, sub, accuracyBase }) {
  endReach(false, true);
  audio.stopMusic();
  audio.setReach(false);
  dom.countdown.classList.add('hidden');
  dom.airdrop.classList.add('hidden');

  S.elapsed = performance.now() - S.startTime;
  const answered = Math.max(1, accuracyBase || S.totalAnswered || 1);
  const accuracy = Math.round((S.firstCorrect / answered) * 100);
  S.vocabEstimate = S.mode === 'endless' ? cat.estimate() : Math.max(store.data.bestVocab, Math.round(1200 + S.firstCorrect * 55));

  dom.resultTrophy.textContent = trophy;
  dom.resultKicker.textContent = kicker;
  dom.resultTitle.textContent = title;
  dom.resultSub.textContent = sub;
  dom.resScore.textContent = S.score.toLocaleString('en-US');
  dom.resHp.textContent = hp.display();
  dom.resCombo.textContent = S.maxCombo;
  dom.resAccuracy.textContent = `${accuracy}%`;
  dom.resVocab.textContent = `${S.vocabEstimate.toLocaleString('en-US')} 词`;
  dom.resTime.textContent = timeString(S.elapsed);

  dom.resultUnlocks.innerHTML = S.unlocksThisRun.length
    ? S.unlocksThisRun.map((u) => `<span class="unlock-chip">🎁 ${u.name}</span>`).join('')
    : '<span class="unlock-chip" style="background:#22304a;color:#9fb3d0">本局暂无新解锁 · 再跑几题</span>';

  const canOverdrive = S.resultFrom === 'championship'
    && S.extraScore === 0
    && canUnlockOverdrive(S.firstCorrect, 15);
  dom.btnOverdrive.classList.toggle('hidden', !canOverdrive);

  store.recordResult({ vocab: S.vocabEstimate, hp: hp.value, score: S.score, questions: S.totalAnswered });
  if (S.unlocksThisRun.length) {
    toast(`本局锻造 ${S.unlocksThisRun.length} 件新装备，已存入车库`);
  }
  showScreen('result');
  refreshTitle();
}

/* ------------------------------------------------------------------ */
/* 车库                                                                */
/* ------------------------------------------------------------------ */

function renderGarage() {
  garageCar.setConfig(store.equipped);

  dom.garageCars.innerHTML = CARS.map((c) => {
    const unlocked = store.hasCar(c.id);
    const equipped = store.equipped.car === c.id;
    return `<button class="car-tile ${unlocked ? '' : 'locked'} ${equipped ? 'equipped' : ''}" data-car="${c.id}">
      <div class="tile-en">${c.en}</div>
      <div class="tile-name">${c.name}</div>
      <div class="tile-desc">${c.desc}</div>
      <span class="tile-state">${equipped ? '● 出战中' : unlocked ? '点击出战' : '🔒 节点 / 空投解锁'}</span>
    </button>`;
  }).join('');

  dom.garageCars.querySelectorAll('[data-car]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.car;
      if (!store.equip('car', id)) {
        garageCar.setCar(id);
        garageCar.wheelie();
        audio.turbo();
        toast('🔍 预览座驾（锦标赛节点或赛段空投可永久解锁出战）');
        return;
      }
      garageCar.setConfig(store.equipped);
      raceCar.setConfig(store.equipped);
      titleCar.setConfig(store.equipped);
      garageCar.boost();
      audio.nitro();
      renderGarage();
      toast('出战座驾已更新');
    });
  });

  dom.garageParts.innerHTML = Object.entries(PARTS).map(([cat, list]) => {
    const title = { paint: '涂装配色', spoiler: '尾翼套件', wheels: '轮毂样式', flame: '氮气尾焰' }[cat];
    return `<div class="part-group"><h4>${title}</h4>${list.map((p) => {
      const unlocked = store.hasPart(cat, p.id);
      const equipped = store.equipped[cat] === p.id;
      const swatch = p.color
        ? `<span class="swatch" style="background:${p.color === 'rainbow' ? 'linear-gradient(135deg,#ff5f6d,#ffd400,#7cff3f,#38bdf8,#b14cff)' : p.color}"></span>`
        : '';
      return `<button class="part-option ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-cat="${cat}" data-id="${p.id}">
        ${swatch}<span>${p.name}</span><span style="margin-left:auto;color:${equipped ? '#ffd54a' : '#6f829e'}">${equipped ? '● 已装' : unlocked ? '装车' : '🔒 预览'}</span>
      </button>`;
    }).join('')}</div>`;
  }).join('');

  dom.garageParts.querySelectorAll('[data-cat]').forEach((el) => {
    el.addEventListener('click', () => {
      const { cat, id } = el.dataset;
      if (store.equip(cat, id)) {
        garageCar.setConfig(store.equipped);
        raceCar.setConfig(store.equipped);
        titleCar.setConfig(store.equipped);
        garageCar.wheelie();
        audio.rescue();
        renderGarage();
        toast('改装件已装车');
      } else {
        garageCar.setConfig({ [cat]: id });
        garageCar.wheelie();
        audio.combo(3);
        toast('🔍 实时预览改装件（刷题节点或空投可解锁装车）');
      }
    });
  });
}

/* ------------------------------------------------------------------ */

init();
