/**
 * main.js — 游戏主控制器（阶段一升级版）
 * 50 关主题锦标赛 / 一词多义防歧义出题 / 零裁剪高精赛车联动 / 双轨稀有度车库经济系统
 */

import {
  Clock, TweenManager, Ease, randInt, shuffle, pick,
} from './core.js';
import {
  ZONES, TOTAL_STAGES, MAX_TIER, getStageMeta, isStageReady, getWordsByStage,
  getWordsByTier, makeQuestion, loadExtendedVocab, isExtendedVocabLoaded, drawStageWords,
} from './vocab.js?v=14';
import {
  championshipE, overdriveE, endlessE, gearFromE,
  HPState, ComboWindow, CAT,
  BASE_SCORE, OVERDRIVE_MS, overdriveScore, canUnlockOverdrive,
} from './scoring.js?v=13';
import { Store, CARS, PARTS, RARITIES, ECONOMY, getCarPaints, getCarFlames, isElectricCar, customPaintHex, makeCustomPaintId } from './store.js?v=37';
import { CloudSyncManager, buildDeviceFilename } from './cloud-sync.js?v=5';
import { audio } from './audio.js?v=12';
import { FX } from './fx.js?v=17';
import { Background } from './bg.js?v=21';
import { Car } from './car.js?v=31';
import { renderHubCategoryArt, renderPartMiniIcon } from './garage-icons.js?v=21';


const POS_DISPLAY = { 'phr.': '短语', idiom: '习语', slang: '俚语' };
function formatPosLabel(pos) {
  return POS_DISPLAY[pos] || pos;
}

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
  titleCarBtn: $('#title-car-btn'),
  questionZone: $('.question-zone'),
  wordCard: $('#word-card'),
  wordEn: $('#word-en'),
  wordIpa: $('#word-ipa'),
  wordPos: $('#word-pos'),
  wordPoly: $('#word-poly'),
  options: $('#options-grid'),
  btnDontKnow: $('#btn-dont-know'),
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
  raceExitBtn: $('#btn-race-exit'),
  airdrop: $('#airdrop-banner'),
  reach: $('#reach-overlay'),
  countdown: $('#big-countdown'),
  toast: $('#toast'),
  zoneTabs: $('#zone-tabs'),
  levelPicker: $('#level-picker'),
  campaignSummary: $('#campaign-summary'),
  campaignBarFill: $('#campaign-bar-fill'),
  btnChampionship: $('#btn-championship'),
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
  btnNextStage: $('#btn-next-stage'),
  garageBack: $('#btn-garage-back'),
  garageKicker: $('#garage-kicker'),
  garageTitle: $('#garage-title'),
  garageCarEn: $('#garage-car-en'),
  garageCarRarity: $('#garage-car-rarity'),
  garagePreviewFlag: $('#garage-preview-flag'),
  garageCarName: $('#garage-car-name'),
  garageCarDesc: $('#garage-car-desc'),
  btnGarageView3d: $('#btn-garage-view-3d'),
  garageHub: $('#garage-hub'),
  garageHubGrid: $('#garage-hub-grid'),
  garageSub: $('#garage-sub'),
  garageSubHint: $('#garage-sub-hint'),
  garageSubCount: $('#garage-sub-count'),
  garageSubGrid: $('#garage-sub-grid'),
  garageCarSearch: $('#garage-car-search'),
  garageCarSearchInput: $('#garage-car-search-input'),
  garageCarSearchClear: $('#garage-car-search-clear'),
  garageStage: $('#garage-stage'),
  garageShowroom3d: $('#garage-showroom-3d'),
  garage3dViewport: $('#garage-3d-viewport'),
  garage3dLoading: $('#garage-3d-loading'),
  s3dModelCode: $('#s3d-model-code'),
  s3dModelRarity: $('#s3d-model-rarity'),
  s3dModelName: $('#s3d-model-name'),
  s3dModelHint: $('#s3d-model-hint'),
  s3dModelList: $('#s3d-model-list'),
  s3dModelListToggle: $('#s3d-model-list-toggle'),
  s3dModelListCount: $('#s3d-model-list-count'),
  s3dModelListItems: $('#s3d-model-list-items'),
  s3dCarSearchInput: $('#s3d-car-search-input'),
  s3dCarSearchClear: $('#s3d-car-search-clear'),
  s3dSearchEmpty: $('#s3d-search-empty'),
  s3dLightingRange: $('#s3d-lighting-range'),
  s3dLightingVal: $('#s3d-lighting-val'),
  s3dLightingReset: $('#s3d-lighting-reset'),
  garageCar: $('#garage-car'),
  garageEnergy: $('#garage-energy'),
  garageMilestone: $('#garage-milestone'),
  resetModal: $('#reset-modal'),
  resetSummary: $('#reset-summary'),
  resetCloudNote: $('#reset-cloud-note'),
  resetConfirmCheck: $('#reset-confirm-check'),
  btnResetData: $('#btn-reset-data'),
  btnResetCancel: $('#btn-reset-cancel'),
  btnResetConfirm: $('#btn-reset-confirm'),
  purchaseModal: $('#purchase-modal'),
  purchaseModalTitle: $('#purchase-modal-title'),
  purchaseModalDesc: $('#purchase-modal-desc'),
  purchaseModalSummary: $('#purchase-modal-summary'),
  btnPurchaseCancel: $('#btn-purchase-cancel'),
  btnPurchaseConfirm: $('#btn-purchase-confirm'),
  btnCloudSync: $('#btn-cloud-sync'),
  cloudStatusDot: $('#cloud-status-dot'),
  cloudStatusText: $('#cloud-status-text'),
  cloudModal: $('#cloud-modal'),
  btnCloudClose: $('#btn-cloud-close'),
  cloudModalDot: $('#cloud-modal-dot'),
  cloudModalStatus: $('#cloud-modal-status'),
  cloudLastSync: $('#cloud-last-sync'),
  btnCloudSyncNow: $('#btn-cloud-sync-now'),
  cloudDeviceLabel: $('#cloud-device-label'),
  btnCloudRename: $('#btn-cloud-rename'),
  cloudDeviceIdBadge: $('#cloud-device-id-badge'),
  cloudPairingNotice: $('#cloud-pairing-notice'),
  cloudConfigDetails: $('#cloud-config-details'),
  cloudConfigSummaryHint: $('#cloud-config-summary-hint'),
  cloudTokenInput: $('#cloud-token-input'),
  btnCloudToggleToken: $('#btn-cloud-toggle-token'),
  cloudGistInput: $('#cloud-gist-input'),
  btnCloudConnect: $('#btn-cloud-connect'),
  btnCloudDisconnect: $('#btn-cloud-disconnect'),
  cloudDevicesSection: $('#cloud-devices-section'),
  cloudDevicesCount: $('#cloud-devices-count'),
  btnCloudRefreshList: $('#btn-cloud-refresh-list'),
  cloudSlotChoice: $('#cloud-slot-choice'),
  cloudSlotChoiceText: $('#cloud-slot-choice-text'),
  btnCloudMergeSlot: $('#btn-cloud-merge-slot'),
  btnCloudCreateSlot: $('#btn-cloud-create-slot'),
  cloudDevicesList: $('#cloud-devices-list'),
  cloudPairSection: $('#cloud-pair-section'),
  btnCloudCopyPair: $('#btn-cloud-copy-pair'),
  btnCloudCopyRecovery: $('#btn-cloud-copy-recovery'),
  btnBackupExport: $('#btn-backup-export'),
  btnBackupImport: $('#btn-backup-import'),
  cloudImportFile: $('#cloud-import-file'),
};

/* ------------------------------------------------------------------ */
/* 实例与状态                                                          */
/* ------------------------------------------------------------------ */

const clock = new Clock();
const tweens = new TweenManager();
const store = new Store();
const cloudSync = new CloudSyncManager(store);
const hp = new HPState();
const comboWin = new ComboWindow();
const cat = new CAT();
const bg = new Background(dom.bg);
const fx = new FX(dom.fx);
const raceCar = new Car(dom.carLayer, store.equipped);
// 主页/车库顶部座驾：固定机位实时 3D 模型（共享单渲染器，懒加载模块）
let car3dDisplayModule = null;
let car3dDisplayPromise = null;
let car3dDisplayKey = '';

const S = {
  screen: 'title',
  mode: null,          // championship | endless | overdrive
  resultFrom: null,
  selectedZone: 1,
  selectedStage: 1,
  stage: 1,
  N: 12,
  queue: [],
  pendingReviews: [],
  reviewActive: new Set(),
  question: null,
  answered: false,
  waitingRescue: false,
  transitioning: false,
  finishing: false,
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
  runStartedAt: 0,      // 首题显示时刻（完成用时从此算，不含加载）
  runFinishedAt: 0,     // 最后一题完成时刻（不含终点冲刺/结算动画）
  questionShownAt: 0,
  pendingReactionMs: null,
  reactionMsTotal: 0,   // 首答答对题反应时间合计
  reactionCount: 0,
  overdriveLeft: 0,
  odK: 0,
  lastCountdown: -1,
  E: 0.08,
  gear: 1,
  tier: 1,
  lap: 0,
  qInLap: 0,
  reachMilestones: [4, 8, 12],
  reachTriggered: new Set(),
  reachOn: false,
  energyEarnedRun: 0,
  milestoneTipsRun: [],
  speed: 0,
  vocabEstimate: 0,
  seenEndlessIds: new Set(),
  recentEndlessIds: [],
  tierBags: new Map(),
  previewConfig: null, // 车库内临时预览状态
  garageView: 'hub',   // hub | car | paint | flame | showroom3d（spoiler/wheels 已下架，存档字段保留）
  garageCarQuery: '',  // 传奇座驾搜车关键词（中英文）
  showroomCarQuery: '', // 3D 殿堂展厅搜车关键词（中英文）
  showroom3dModel: 'nio-ep9', // SHOWROOM_MODELS 的 modelId（51 款真实车型）
  pendingPurchase: null, // { cat, id } 待确认购买项
};

/* ------------------------------------------------------------------ */
/* 工具                                                                */
/* ------------------------------------------------------------------ */

function showScreen(name) {
  S.screen = name;
  if (name !== 'garage') leaveShowroom3D();
  if (name !== 'title' && name !== 'garage') disposeCar3DDisplay();
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === `screen-${name}`));
  if (name === 'race') {
    raceCar.setConfig(store.equipped);
    requestAnimationFrame(resizeCanvases);
  }
  if (name === 'title') {
    refreshTitle();
    syncCar3DDisplay();
  }
  if (name === 'garage') {
    S.garageView = 'hub';
    S.previewConfig = { ...store.equipped };
    renderGarage();
  }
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

function carStageAnchors() {
  const anchors = raceCar.getStageAnchors(dom.stage);
  if (anchors) return anchors;
  const r = dom.carLayer.getBoundingClientRect();
  const s = dom.stage.getBoundingClientRect();
  return {
    engine: { x: r.left - s.left + r.width * 0.76, y: r.top - s.top + r.height * 0.48 },
    roof: { x: r.left - s.left + r.width * 0.65, y: r.top - s.top + r.height * 0.44 },
    exhaust: { x: r.left - s.left + r.width * 0.34, y: r.top - s.top + r.height * 0.68 },
  };
}

let toastTimer = null;
function toast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2200);
}

function showAirdrop(title, sub = '能量已实时入账') {
  dom.airdrop.innerHTML = `<strong>${title}</strong><small>${sub}</small>`;
  dom.airdrop.classList.remove('hidden');
  dom.airdrop.style.animation = 'none';
  void dom.airdrop.offsetWidth;
  dom.airdrop.style.animation = '';
  tweens.wait(2.5, () => dom.airdrop.classList.add('hidden'));
}

function timeString(ms) {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function tweenTransform(el, target, duration, ease = Ease.outCubic, onComplete = null, delay = 0) {
  const o = { dx: 0, dy: 0, s: 1, r: 0 };
  const apply = () => {
    el.style.transform = `translate(${o.dx.toFixed(2)}px, ${o.dy.toFixed(2)}px) scale(${o.s.toFixed(3)}) rotate(${o.r.toFixed(2)}deg)`;
  };
  tweens.to(o, target, duration, ease, () => { apply(); if (onComplete) onComplete(); }, delay, apply);
}

/* ------------------------------------------------------------------ */
/* 初始化与 50 关主题赛区面板                                           */
/* ------------------------------------------------------------------ */

function preventBrowserZoom() {
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('gestureend', stop, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    const onControl = e.target instanceof Element && e.target.closest('button, a, input, label, [role="button"]');
    if (!onControl && e.touches.length === 0 && now - lastTouchEnd <= 300) {
      e.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });

  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (
      ['+', '=', '-', '_', '0'].includes(e.key)
      || ['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(e.code)
    ) {
      e.preventDefault();
    }
  }, { passive: false });
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function syncFullscreenButtons() {
  const active = Boolean(getFullscreenElement());
  document.querySelectorAll('[data-fullscreen-btn]').forEach((btn) => {
    btn.classList.toggle('is-fullscreen', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', active ? '退出全屏模式' : '进入全屏模式');
    btn.title = active ? '退出全屏模式 (Esc)' : '进入全屏模式';
    const label = btn.querySelector('.fs-label');
    if (label) label.textContent = active ? '退出全屏' : '全屏';
  });
}

async function toggleFullscreen() {
  try {
    if (getFullscreenElement()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } else {
      const root = document.documentElement;
      if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
      } else {
        toast('当前浏览器暂不支持全屏模式');
        return;
      }
    }
  } catch (_) {
    toast('无法切换全屏模式，请检查浏览器权限');
  }
  syncFullscreenButtons();
}

function initFullscreenControls() {
  document.querySelectorAll('[data-fullscreen-btn]').forEach((btn) => {
    btn.addEventListener('click', () => { toggleFullscreen(); });
  });
  document.addEventListener('fullscreenchange', syncFullscreenButtons);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButtons);
  syncFullscreenButtons();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSyncTime(ts) {
  if (!ts || ts <= 0) return '尚未同步';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '尚未同步';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function copyTextWithFallback(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 回退到 textarea 复制（兼容 iPadOS Safari / 非安全上下文）
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-9999px';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

function applyStoreToUI() {
  const settings = store.settings;
  $('#set-sound').checked = settings.sound;
  $('#set-voice').checked = settings.voice;
  $('#set-motion').checked = settings.motion;
  audio.setEnabled(settings.sound);
  audio.setVoiceEnabled(settings.voice);
  document.body.classList.toggle('no-motion', !settings.motion);
  raceCar.setConfig(store.equipped);
  S.previewConfig = { ...store.equipped };
  syncCar3DDisplay();
  refreshTitle();
  if (S.screen === 'garage') renderGarage();
}

function renderCloudFooterStatus(snap = cloudSync.getSnapshot()) {
  if (!dom.btnCloudSync || !dom.cloudStatusDot || !dom.cloudStatusText) return;
  dom.cloudStatusDot.className = `cloud-dot ${snap.status}`;
  dom.btnCloudSync.classList.toggle('is-error', snap.status === 'error');
  dom.btnCloudSync.classList.toggle('is-ok', snap.status === 'ok');

  if (!snap.configured) {
    dom.cloudStatusText.textContent = '云端存档 · 未开启';
  } else if (!snap.config.slotBound) {
    dom.cloudStatusText.textContent = '云端存档 · 待选设备槽';
  } else if (snap.status === 'syncing') {
    dom.cloudStatusText.textContent = '云端同步中…';
  } else if (snap.status === 'pending') {
    dom.cloudStatusText.textContent = `待上传 · ${snap.config.deviceLabel}`;
  } else if (snap.status === 'error') {
    dom.cloudStatusText.textContent = '同步失败 · 点击查看';
  } else {
    dom.cloudStatusText.textContent = `云端存档 · ${snap.config.deviceLabel}`;
  }
}

function renderCloudDevicesList(snap) {
  if (!dom.cloudDevicesList || !dom.cloudDevicesCount) return;
  const devices = snap.remoteDevices || [];
  dom.cloudDevicesCount.textContent = String(devices.length);
  if (!devices.length) {
    dom.cloudDevicesList.innerHTML = '<div class="cloud-device-empty">暂未读取到云端设备文件，点击「刷新列表」重试。</div>';
    return;
  }
  const canDelete = devices.length > 1;
  const isBound = snap.config.slotBound !== false;
  dom.cloudDevicesList.innerHTML = devices.map((dev) => {
    const isCurrent = isBound && dev.deviceId === snap.config.deviceId;
    const label = escapeHtml(dev.deviceLabel || dev.deviceId);
    const platform = escapeHtml(dev.platform || '设备');
    const idAttr = escapeHtml(dev.deviceId);
    const s = dev.summary || {};
    const isEmpty = (s.clearedCount || 0) === 0
      && (s.knownWordCount || 0) === 0
      && (s.energy || 0) === 0
      && (s.unlockedCarsCount || 1) <= 1;
    const timeText = formatSyncTime(dev.updatedAt);
    const switchLabel = isBound ? '切换到此设备槽' : '绑定此存档（恢复）';
    const actions = isCurrent
      ? ''
      : `
        <div class="cloud-dev-actions">
          <button type="button" class="cloud-inline-btn is-accent" data-cloud-action="switch" data-device-id="${idAttr}">${switchLabel}</button>
          ${isBound ? `<button type="button" class="cloud-inline-btn" data-cloud-action="copy" data-device-id="${idAttr}">复制进度到本机</button>` : ''}
          ${canDelete ? `<button type="button" class="cloud-inline-btn is-danger" data-cloud-action="delete" data-device-id="${idAttr}">删除</button>` : ''}
        </div>
      `;
    return `
      <div class="cloud-device-card ${isCurrent ? 'is-current' : ''}">
        <div class="cloud-dev-head">
          <div class="cloud-dev-title">
            <span>${label}</span>
            ${isCurrent ? '<span class="cloud-dev-pill">当前设备</span>' : ''}
            ${isEmpty ? '<span class="cloud-dev-empty-pill">空存档</span>' : ''}
            <span class="cloud-dev-platform">${platform}</span>
            <span class="cloud-dev-id">${idAttr}</span>
          </div>
          <span class="cloud-dev-time">更新：${timeText}</span>
        </div>
        <div class="cloud-dev-stats">
          通关 ${s.clearedCount || 0}/${TOTAL_STAGES} 关 · 已认 ${s.knownWordCount || 0} 词 · 词汇量 ${s.bestVocab || 0} · ⚡${s.energy || 0} EP · 车库 ${s.unlockedCarsCount || 1} 车
        </div>
        ${actions}
      </div>
    `;
  }).join('');
}

function renderCloudModal(snap = cloudSync.getSnapshot()) {
  if (!dom.cloudModal) return;
  dom.cloudModalDot.className = `cloud-dot ${snap.status}`;
  dom.cloudModalStatus.textContent = snap.statusMessage || (snap.configured ? '已绑定云端存档' : '未开启云端同步');
  dom.cloudLastSync.textContent = snap.configured
    ? `上次同步：${formatSyncTime(snap.config.lastSyncAt)} · Gist: ${snap.config.gistId.slice(0, 8)}…`
    : '仅保存在当前浏览器本地';

  dom.btnCloudSyncNow.classList.toggle('hidden', !snap.configured);
  dom.btnCloudSyncNow.disabled = snap.status === 'syncing';
  dom.btnCloudConnect.disabled = snap.status === 'syncing';
  dom.btnCloudRefreshList.disabled = snap.status === 'syncing';
  dom.btnCloudDisconnect.classList.toggle('hidden', !snap.configured);
  dom.cloudDevicesSection.classList.toggle('hidden', !snap.configured);
  dom.cloudPairSection.classList.toggle('hidden', !snap.configured);
  dom.cloudConfigSummaryHint.textContent = snap.configured ? '已绑定（点击展开修改）' : '未绑定';

  if (document.activeElement !== dom.cloudDeviceLabel) {
    dom.cloudDeviceLabel.value = snap.config.deviceLabel || '';
  }
  dom.cloudDeviceIdBadge.textContent = buildDeviceFilename(snap.config.deviceId);
  const needChooseSlot = snap.configured && snap.config.slotBound === false;
  if (dom.cloudSlotChoice) {
    dom.cloudSlotChoice.classList.toggle('hidden', !needChooseSlot);
    if (needChooseSlot) {
      const choice = snap.pendingSlotChoice;
      const isNameConflict = choice && choice.reason === 'name-conflict' && choice.conflictDevice;
      dom.btnCloudMergeSlot.classList.toggle('hidden', !isNameConflict);
      if (isNameConflict) {
        dom.cloudSlotChoiceText.textContent =
          `云端已存在同名存档【${choice.conflictDevice.deviceLabel}】，且本机也有学习进度。为避免生成重复存档，请直接点击「合并到已有同名存档」、绑定下方已有存档，或先修改上方「本机名称」后再新建独立存档。`;
      } else {
        dom.cloudSlotChoiceText.textContent =
          '检测到云端已有同类型设备存档（例如浏览器与添加到主屏幕分别打开）。请先在下方选择「绑定此存档（恢复）」，或确认本机是另一台新设备再新建独立存档。';
      }
    }
  }
  renderCloudDevicesList(snap);
}

function openCloudModal({ prefillPairing = null } = {}) {
  const snap = cloudSync.getSnapshot();
  renderCloudModal(snap);
  dom.cloudGistInput.value = prefillPairing ? (prefillPairing.gistId || '') : (snap.config.gistId || '');
  dom.cloudTokenInput.value = prefillPairing ? (prefillPairing.token || '') : '';
  dom.cloudTokenInput.type = 'password';
  dom.btnCloudToggleToken.textContent = '显示';
  dom.cloudTokenInput.placeholder = (!prefillPairing && snap.config.hasToken)
    ? '已保存 Token（留空保持不变）'
    : 'ghp_... 或 github_pat_...';
  if (prefillPairing && prefillPairing.deviceLabel) {
    dom.cloudDeviceLabel.value = prefillPairing.deviceLabel;
  }
  dom.cloudConfigDetails.open = !snap.configured || Boolean(prefillPairing);
  if (prefillPairing) {
    dom.cloudPairingNotice.textContent =
      '检测到配对链接参数，但本机已有学习进度。为防止意外覆盖，请确认上方信息后点击「连接并同步」（默认按本机设备独立存档）。';
    dom.cloudPairingNotice.classList.remove('hidden');
  } else {
    dom.cloudPairingNotice.classList.add('hidden');
  }
  dom.cloudModal.classList.remove('hidden');
  if (snap.configured && !prefillPairing && !snap.remoteDevices.length) {
    cloudSync.refreshDevices();
  }
}

function closeCloudModal() {
  if (!dom.cloudModal) return;
  dom.cloudModal.classList.add('hidden');
  dom.cloudPairingNotice.classList.add('hidden');
}

function init() {
  preventBrowserZoom();
  initFullscreenControls();
  cloudSync.onProfileApplied = () => applyStoreToUI();
  cloudSync.subscribe((snap) => {
    renderCloudFooterStatus(snap);
    if (dom.cloudModal && !dom.cloudModal.classList.contains('hidden')) {
      renderCloudModal(snap);
    }
  });
  cloudSync.bindLifecycleEvents();
  renderCloudFooterStatus();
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

  const syncRenderScale = () => {
    const cur = store.settings.renderScale || 'balanced';
    document.querySelectorAll('#set-render-scale button').forEach((b) => b.classList.toggle('active', b.dataset.scale === cur));
  };
  syncRenderScale();
  document.querySelectorAll('#set-render-scale button').forEach((b) => b.addEventListener('click', () => {
    store.setSetting('renderScale', b.dataset.scale); syncRenderScale(); toast('渲染分辨率已切换，下一场生效');
  }));
  $('#btn-settings')?.addEventListener('click', () => { syncRenderScale(); $('#settings-modal').classList.remove('hidden'); });
  $('#btn-settings-close')?.addEventListener('click', () => $('#settings-modal').classList.add('hidden'));
  $('#settings-modal')?.addEventListener('click', (e) => { if (e.target.id === 'settings-modal') e.target.classList.add('hidden'); });

  document.addEventListener('pointerdown', () => { audio.resume(); }, { once: true });

  dom.btnChampionship.addEventListener('click', () => {
    if (!isStageReady(S.selectedStage)) {
      toast(`第 ${S.selectedStage} 关词库将在第二阶段扩充开放，请先挑战第 1～10 关！`);
      return;
    }
    requestStart('championship', S.selectedStage);
  });
  $('#btn-endless').addEventListener('click', () => requestStart('endless'));
  // 主页座驾直接上实时 3D 模型（固定机位、按需渲染）；快照作加载占位/回退
  ensureCarCardSnaps();
  syncCar3DDisplay();
  // 主页空闲时后台预加载 3D 引擎 + 当前座驾模型（首次进 3D 不再等模型加载）
  scheduleRace3DPreload();
  [dom.btnChampionship, $('#btn-endless')].forEach((el) => {
    el?.addEventListener('pointerenter', preloadRace3D, { once: true });
    el?.addEventListener('touchstart', preloadRace3D, { once: true, passive: true });
  });
  const openGarage = () => showScreen('garage');
  dom.titleCarBtn.addEventListener('click', openGarage);
  dom.titleCarBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openGarage();
    }
  });
  dom.garageCarSearchInput?.addEventListener('input', () => {
    S.garageCarQuery = dom.garageCarSearchInput.value;
    applyGarageCarSearch();
  });
  dom.garageCarSearchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.garageCarQuery) {
      S.garageCarQuery = '';
      dom.garageCarSearchInput.value = '';
      applyGarageCarSearch();
    }
  });
  dom.garageCarSearchClear?.addEventListener('click', () => {
    S.garageCarQuery = '';
    if (dom.garageCarSearchInput) dom.garageCarSearchInput.value = '';
    applyGarageCarSearch();
    dom.garageCarSearchInput?.focus();
  });
  dom.garageBack.addEventListener('click', () => {
    if (S.garageView !== 'hub') {
      if (S.garageView === 'showroom3d') leaveShowroom3D();
      dom.garageSubGrid.scrollTop = 0;
      S.garageView = 'hub';
      S.previewConfig = { ...store.equipped };
      renderGarage();
    } else {
      showScreen('title');
    }
  });
  if (dom.btnGarageView3d) {
    dom.btnGarageView3d.addEventListener('click', () => {
      const activeCfg = S.previewConfig || store.equipped;
      S.showroom3dModel = CAR_3D_MODELS[activeCfg.car]?.modelId || 'nio-ep9';
      S.garageView = 'showroom3d';
      renderGarage();
    });
  }
  $('#btn-speak').addEventListener('click', () => { if (S.question) audio.speak(S.question.word.en); });
  dom.btnDontKnow.addEventListener('click', () => onDontKnowClick());
  dom.pitBtn.addEventListener('click', () => exitAndFinishEndless());
  dom.raceExitBtn.addEventListener('click', () => exitChampionship());
  $('#btn-overdrive').addEventListener('click', () => startOverdrive());
  dom.btnNextStage.addEventListener('click', () => {
    const nextSt = S.stage + 1;
    if (isStageReady(nextSt)) {
      S.selectedStage = nextSt;
      S.selectedZone = Math.ceil(nextSt / 10);
      requestStart('championship', nextSt);
    }
  });
  $('#btn-again').addEventListener('click', () => {
    audio.stopMusic();
    if (S.resultFrom === 'endless') requestStart('endless');
    else requestStart('championship', S.stage);
  });
  $('#btn-home').addEventListener('click', () => { audio.stopMusic(); audio.setReach(false); showScreen('title'); });

  const openResetModal = () => {
    dom.resetSummary.textContent =
      `当前存档：已认识 ${(store.knownWordCount || 0).toLocaleString('en-US')} 词 · 已通 ${store.clearedCount || 0}/${TOTAL_STAGES} 关 · 最高词汇量 ${(store.data.bestVocab || 0).toLocaleString('en-US')} 词 · 能量 ${(store.energy || 0).toLocaleString('en-US')} EP`;
    if (dom.resetCloudNote) {
      dom.resetCloudNote.classList.toggle('hidden', !cloudSync.isConfigured);
    }
    dom.resetConfirmCheck.checked = false;
    dom.btnResetConfirm.disabled = true;
    dom.resetModal.classList.remove('hidden');
    dom.btnResetCancel.focus();
  };
  const closeResetModal = () => {
    dom.resetModal.classList.add('hidden');
  };
  dom.btnResetData.addEventListener('click', openResetModal);
  dom.btnResetCancel.addEventListener('click', closeResetModal);
  dom.resetModal.addEventListener('click', (e) => {
    if (e.target === dom.resetModal) closeResetModal();
  });
  dom.resetConfirmCheck.addEventListener('change', (e) => {
    dom.btnResetConfirm.disabled = !e.target.checked;
  });
  dom.btnResetConfirm.addEventListener('click', () => {
    if (!dom.resetConfirmCheck.checked) return;
    store.reset({ keepSettings: true });
    S.selectedZone = 1;
    S.selectedStage = 1;
    S.previewConfig = null;
    raceCar.setConfig(store.equipped);
    syncCar3DDisplay();
    refreshTitle();
    closeResetModal();
    toast('已清除全部统计与进度数据');
  });

  const closePurchaseModal = () => {
    S.pendingPurchase = null;
    dom.purchaseModal.classList.add('hidden');
  };
  dom.btnPurchaseCancel.addEventListener('click', closePurchaseModal);
  dom.purchaseModal.addEventListener('click', (e) => {
    if (e.target === dom.purchaseModal) closePurchaseModal();
  });
  dom.btnPurchaseConfirm.addEventListener('click', () => {
    if (!S.pendingPurchase) return;
    const { cat, id, carId } = S.pendingPurchase;
    const res = store.purchaseItem(cat, id, carId);
    closePurchaseModal();
    if (res.ok) {
      S.previewConfig = (cat === 'paint' || cat === 'flame') && carId && carId !== store.equipped.car
        ? { ...store.equipped, car: carId, paint: store.carCustomOf(carId).paint, flame: store.carCustomOf(carId).flame }
        : { ...store.equipped };
      if (garage3dInstance && cat === 'paint') garage3dInstance.setPaint(id);
      if (garage3dInstance && cat === 'flame') garage3dInstance.setFlame(id);
      raceCar.setConfig(store.equipped);
      syncCar3DDisplay({ burst: true });
      audio.crate();
      renderGarage();
      refreshTitle();
      toast(`🎉 消耗 ⚡${res.meta.cost} EP 成功解锁【${res.meta.name}】！`);
    } else if (res.reason === 'energy' && res.meta) {
      toast(`能量点不足，还差 ⚡${res.meta.cost - store.energy} EP`);
      renderGarage();
    }
  });

  let pendingPairingDeviceId = '';
  const openCloudFromButton = () => {
    pendingPairingDeviceId = '';
    openCloudModal();
  };
  dom.btnCloudSync.addEventListener('click', openCloudFromButton);
  dom.btnCloudClose.addEventListener('click', closeCloudModal);
  dom.cloudModal.addEventListener('click', (e) => {
    if (e.target === dom.cloudModal) closeCloudModal();
  });
  dom.btnCloudToggleToken.addEventListener('click', () => {
    const isPwd = dom.cloudTokenInput.type === 'password';
    dom.cloudTokenInput.type = isPwd ? 'text' : 'password';
    dom.btnCloudToggleToken.textContent = isPwd ? '隐藏' : '显示';
  });
  dom.btnCloudConnect.addEventListener('click', async () => {
    const enteredToken = dom.cloudTokenInput.value.trim();
    const token = enteredToken || cloudSync.config.token;
    const gistId = dom.cloudGistInput.value.trim();
    const deviceLabel = dom.cloudDeviceLabel.value.trim();
    if (!token) {
      toast('请先粘贴 GitHub Token');
      dom.cloudTokenInput.focus();
      return;
    }
    const res = await cloudSync.connect({
      token,
      gistId,
      deviceLabel,
      deviceId: pendingPairingDeviceId || undefined,
    });
    if (res.ok) {
      pendingPairingDeviceId = '';
      dom.cloudPairingNotice.classList.add('hidden');
      dom.cloudTokenInput.value = '';
      dom.cloudTokenInput.placeholder = '已保存 Token（留空保持不变）';
      dom.cloudGistInput.value = res.gistId || '';
      dom.cloudConfigDetails.open = false;
      if (res.created) toast('☁️ 已自动创建私有 Gist 并上传本机存档！');
      else if (res.action === 'matched-existing') {
        toast(`☁️ 已自动关联云端同名存档【${res.matchedDevice ? res.matchedDevice.deviceLabel : ''}】并恢复进度！`);
      } else if (res.action === 'choose-slot') {
        toast('检测到已有同名/同类型存档，请在下方选择绑定或改名新建');
        setTimeout(() => {
          if (dom.cloudDevicesSection) dom.cloudDevicesSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 80);
      } else if (res.action === 'pulled') toast('☁️ 已连接并恢复云端存档！');
      else if (res.action === 'merged') toast('☁️ 已连接并智能合并双端进度！');
      else toast('☁️ 已成功连接 GitHub Gist 云端存档！');
    } else {
      toast(res.error || '连接失败，请检查 Token 与网络');
    }
  });
  dom.btnCloudSyncNow.addEventListener('click', async () => {
    const res = await cloudSync.syncNow();
    if (res.ok) {
      if (res.action === 'pulled') toast('已拉取本机最新云端存档');
      else if (res.action === 'choose-slot') toast('请先选择要绑定的设备存档，或确认新建独立存档');
      else if (res.action === 'merged') toast('已智能合并双端进度并同步');
      else if (res.action === 'pushed') toast('已上传本机最新进度至云端');
      else toast('云端存档已是最新');
    } else {
      toast(res.error || '同步失败');
    }
  });
  dom.btnCloudRename.addEventListener('click', async () => {
    const nextLabel = dom.cloudDeviceLabel.value.trim();
    if (!nextLabel) {
      toast('设备名称不能为空');
      return;
    }
    const res = await cloudSync.renameDevice(nextLabel);
    if (res.ok) toast(`本机名称已更新为【${nextLabel}】`);
    else toast(res.error || '设备名更新失败');
  });
  dom.btnCloudDisconnect.addEventListener('click', () => {
    if (!window.confirm('确认断开云端连接？本地存档不会被删除，但不再自动同步。')) return;
    cloudSync.disconnect();
    dom.cloudTokenInput.value = '';
    dom.cloudGistInput.value = '';
    dom.cloudConfigDetails.open = true;
    renderCloudModal();
    toast('已断开云端连接（本地数据已保留）');
  });
  dom.btnCloudRefreshList.addEventListener('click', async () => {
    const res = await cloudSync.refreshDevices();
    if (res.ok) toast(`已刷新，共 ${res.remoteDevices.length} 个设备存档`);
    else toast(res.error || '刷新失败');
  });
  dom.btnCloudMergeSlot.addEventListener('click', async () => {
    const choice = cloudSync.pendingSlotChoice;
    const target = choice && choice.conflictDevice;
    if (!target) {
      toast('未找到可合并的同名存档');
      return;
    }
    const res = await cloudSync.mergeIntoDeviceSlot(target.deviceId);
    if (res.ok) toast(`已合并并绑定到【${target.deviceLabel}】`);
    else toast(res.error || '合并失败');
  });
  dom.btnCloudCreateSlot.addEventListener('click', async () => {
    const label = dom.cloudDeviceLabel.value.trim();
    if (!label) {
      toast('请先填写一个不重复的本机名称');
      dom.cloudDeviceLabel.focus();
      return;
    }
    const res = await cloudSync.confirmNewDeviceSlot(label);
    if (res.ok) {
      toast(`已创建独立设备存档【${label}】`);
    } else {
      toast(res.error || '创建失败');
      if (res.duplicate) dom.cloudDeviceLabel.focus();
    }
  });
  dom.cloudDevicesList.addEventListener('click', async (e) => {
    const btn = e.target instanceof Element ? e.target.closest('button[data-cloud-action]') : null;
    if (!btn) return;
    const action = btn.dataset.cloudAction;
    const deviceId = btn.dataset.deviceId;
    if (!deviceId) return;
    const target = cloudSync.remoteDevices.find((d) => d.deviceId === deviceId);
    const label = target ? target.deviceLabel : deviceId;

    if (action === 'switch') {
      const skipConfirm = cloudSync.config.slotBound === false && !store.hasMeaningfulProgress();
      if (!skipConfirm && !window.confirm(`确定将本机切换到【${label}】的存档槽？\n本机当前未同步的本地数据会被替换为该设备存档。`)) return;
      const res = await cloudSync.switchDeviceSlot(deviceId);
      if (res.ok) toast(skipConfirm ? `已绑定【${label}】并恢复进度` : `已切换至【${label}】存档槽`);
      else toast(res.error || '切换失败');
    } else if (action === 'copy') {
      if (!window.confirm(`确定将【${label}】的进度复制到当前设备？\n本机当前存档会被覆盖，且对方设备的云端存档保持不变。`)) return;
      const res = await cloudSync.copyFromDeviceSlot(deviceId);
      if (res.ok) toast(`已将【${label}】进度复制到本机`);
      else toast(res.error || '复制失败');
    } else if (action === 'delete') {
      if (!window.confirm(`确定从云端删除【${label}】的存档文件？\n此操作会影响该设备（但仍可在 GitHub Gist 历史记录中找回）。`)) return;
      const res = await cloudSync.deleteDeviceSlot(deviceId);
      if (res.ok) toast(`已删除【${label}】的云端存档`);
      else toast(res.error || '删除失败');
    }
  });
  dom.btnCloudCopyPair.addEventListener('click', async () => {
    const link = cloudSync.buildPairingLink({ includeDevice: false });
    if (!link) { toast('请先连接 GitHub Gist'); return; }
    const ok = await copyTextWithFallback(link);
    toast(ok ? '已复制新设备配对链接（含 Token，请仅发给家人）' : '复制失败，请检查浏览器剪贴板权限');
  });
  dom.btnCloudCopyRecovery.addEventListener('click', async () => {
    const link = cloudSync.buildPairingLink({ includeDevice: true });
    if (!link) { toast('请先连接 GitHub Gist'); return; }
    const ok = await copyTextWithFallback(link);
    toast(ok ? '已复制本机恢复链接，建议收藏进备忘录' : '复制失败，请检查浏览器剪贴板权限');
  });
  dom.btnBackupExport.addEventListener('click', () => {
    const profile = store.exportProfile();
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateTag = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const safeLabel = (cloudSync.config.deviceLabel || 'device').replace(/[\\/:*?"<>|\s]+/g, '-');
    const payload = {
      format: 'nitroword-cloud-save',
      version: 1,
      deviceId: cloudSync.config.deviceId,
      deviceLabel: cloudSync.config.deviceLabel,
      platform: cloudSync.config.platform,
      updatedAt: profile.updatedAt || Date.now(),
      profile,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nitroword-${safeLabel}-${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('已导出本地 JSON 存档备份');
  });
  dom.btnBackupImport.addEventListener('click', () => {
    dom.cloudImportFile.value = '';
    dom.cloudImportFile.click();
  });
  dom.cloudImportFile.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawProfile = (parsed && parsed.profile && typeof parsed.profile === 'object') ? parsed.profile : parsed;
      if (!rawProfile || typeof rawProfile !== 'object') {
        throw new Error('无效的 JSON 结构');
      }
      const previewInfo = [
        Array.isArray(rawProfile.clearedStages) ? `通关 ${rawProfile.clearedStages.length} 关` : null,
        Array.isArray(rawProfile.knownWords) ? `已认 ${rawProfile.knownWords.length} 词` : null,
        typeof rawProfile.energy === 'number' ? `⚡${rawProfile.energy} EP` : null,
      ].filter(Boolean).join(' · ');
      const promptMsg = previewInfo
        ? `确认导入该存档并覆盖当前本机进度？（${previewInfo}）`
        : '确认导入该 JSON 文件并覆盖当前本机进度？';
      if (!window.confirm(promptMsg)) return;
      store.importProfile(rawProfile, { silent: false, preserveUpdatedAt: false, reason: 'import' });
      applyStoreToUI();
      toast('已成功导入本地 JSON 存档！');
    } catch {
      toast('导入失败：请选择有效的 NitroWord JSON 存档文件');
    }
  });

  window.addEventListener('resize', () => { if (S.screen === 'race') resizeCanvases(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dom.cloudModal && !dom.cloudModal.classList.contains('hidden')) {
      closeCloudModal();
      return;
    }
    if (e.key === 'Escape' && !dom.purchaseModal.classList.contains('hidden')) {
      closePurchaseModal();
      return;
    }
    if (e.key === 'Escape' && !dom.resetModal.classList.contains('hidden')) {
      closeResetModal();
      return;
    }
    if (e.key === 'Escape' && S.screen === 'garage') {
      if (S.garageView !== 'hub') {
        S.garageView = 'hub';
        S.previewConfig = { ...store.equipped };
        renderGarage();
      } else {
        showScreen('title');
      }
      return;
    }
    if (S.screen !== 'race' || !S.question || S.answeringLocked()) return;
    if (['1', '2', '3', '4'].includes(e.key)) onOptionClick(+e.key - 1);
    if (e.key === '0' && S.mode === 'endless' && !S.waitingRescue) onDontKnowClick();
    if (e.key.toLowerCase() === 'r') audio.speak(S.question.word.en);
  });

  clock.add(onFrame);
  clock.start();
  refreshTitle();
  showScreen('title');
  setTimeout(() => { loadExtendedVocab(); }, 250);

  const pairing = cloudSync.consumePairingHash();
  if (pairing) {
    if (!store.hasMeaningfulProgress()) {
      cloudSync.connect(pairing).then((res) => {
        if (res.ok) {
          if (res.action === 'choose-slot') {
            openCloudModal();
            toast('检测到云端已有同类型存档，请选择绑定或新建');
          } else if (res.action === 'matched-existing') {
            toast(`☁️ 已自动关联同名存档【${res.matchedDevice ? res.matchedDevice.deviceLabel : ''}】并恢复进度！`);
          } else {
            toast(res.action === 'pulled'
              ? '☁️ 已通过配对链接自动连接云端并恢复存档！'
              : '☁️ 已通过配对链接绑定为新设备！');
          }
        } else {
          toast(res.error || '配对链接连接失败，请在云端存档面板重试');
          pendingPairingDeviceId = pairing.deviceId || '';
          openCloudModal({ prefillPairing: pairing });
        }
      });
    } else {
      pendingPairingDeviceId = pairing.deviceId || '';
      openCloudModal({ prefillPairing: pairing });
    }
  } else if (cloudSync.isConfigured) {
    cloudSync.syncNow();
  }
}

function renderZoneAndStages() {
  dom.zoneTabs.innerHTML = ZONES.map((z) => {
    const [a, b] = z.stages;
    let clearedInZone = 0;
    let readyInZone = 0;
    for (let st = a; st <= b; st++) {
      if (store.hasClearedStage(st)) clearedInZone++;
      if (isStageReady(st)) readyInZone++;
    }
    const active = S.selectedZone === z.id;
    return `<button type="button" class="zone-tab ${active ? 'active' : ''} ${readyInZone === 0 ? 'pending' : ''} ${z.kind ? 'is-expr' : ''}" data-zone="${z.id}">
      <strong>${z.name}</strong>
      <small>${readyInZone ? `${clearedInZone}/10 已通` : `${a}-${b} 待扩充`}</small>
    </button>`;
  }).join('');

  dom.zoneTabs.querySelectorAll('[data-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const zid = Number(btn.dataset.zone);
      S.selectedZone = zid;
      const firstStage = (zid - 1) * 10 + 1;
      if (Math.ceil(S.selectedStage / 10) !== zid) S.selectedStage = firstStage;
      renderZoneAndStages();
    });
  });

  const startSt = (S.selectedZone - 1) * 10 + 1;
  const endSt = startSt + 9;
  let html = '';
  for (let st = startSt; st <= endSt; st++) {
    const meta = getStageMeta(st);
    const cleared = store.hasClearedStage(st);
    const stars = store.getStageStars(st);
    const selected = S.selectedStage === st;
    const badge = !meta.ready ? '🔒' : cleared ? '★'.repeat(stars || 1) : '';
    html += `<button type="button" class="level-btn ${selected ? 'selected' : ''} ${cleared ? 'cleared' : ''} ${meta.ready ? '' : 'stage-unready'}" data-stage="${st}">
      <span class="st-num">S${String(st).padStart(2, '0')}</span>
      <span class="st-title">${meta.title}</span>
      <span class="st-badge">${badge}</span>
    </button>`;
  }
  dom.levelPicker.innerHTML = html;

  dom.levelPicker.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = Number(btn.dataset.stage);
      S.selectedStage = st;
      if (!isStageReady(st)) {
        toast(`第 ${st} 关属于后续扩充赛区，当前可畅玩第 1～10 关！`);
      }
      renderZoneAndStages();
    });
  });

  const curMeta = getStageMeta(S.selectedStage);
  dom.btnChampionship.textContent = curMeta.ready
    ? `发车 · 挑战第 ${curMeta.stage} 关（${curMeta.title}）`
    : `第 ${curMeta.stage} 关（第二阶段扩充开放）`;
}

function refreshTitle() {
  $('#title-energy').textContent = (store.energy || 0).toLocaleString('en-US');
  $('#title-stage-prog').textContent = `${store.clearedCount || 0}/${TOTAL_STAGES}`;
  $('#title-best-vocab').textContent = (store.data.bestVocab || 0).toLocaleString('en-US');
  $('#title-known-words').textContent = (store.knownWordCount || 0).toLocaleString('en-US');
  dom.campaignSummary.textContent = `已通关 ${store.clearedCount || 0} / ${TOTAL_STAGES} 关`;
  dom.campaignBarFill.style.width = `${(((store.clearedCount || 0) / TOTAL_STAGES) * 100).toFixed(1)}%`;

  const equippedCar = CARS.find((c) => c.id === store.equipped.car) || CARS[0];
  const totalAnswered = Math.max(store.data.totalQuestions || 0, store.knownWordCount || 0);
  const mileageKm = (totalAnswered * 0.42).toFixed(1);
  const footerCarEl = $('#footer-car-name');
  const footerMileageEl = $('#footer-mileage');
  const footerAnsweredEl = $('#footer-answered');
  if (footerCarEl) footerCarEl.textContent = equippedCar.name;
  if (footerMileageEl) footerMileageEl.textContent = `${mileageKm} KM`;
  if (footerAnsweredEl) footerAnsweredEl.textContent = `${totalAnswered.toLocaleString('en-US')} 词`;

  renderZoneAndStages();
}

/* ------------------------------------------------------------------ */
/* 帧循环                                                              */
/* ------------------------------------------------------------------ */

function onFrame(dt) {
  tweens.update(dt);
  // 主页/车库 3D 座驾按需渲染（静止零帧），不在主帧循环里驱动

  if (S.screen !== 'race') return;

  bg.setGear(S.gear);
  bg.setE(S.E);
  bg.update(dt);
  bg.draw();

  fx.update(dt);
  fx.draw();

  S.speed = 60 + S.gear * 42 + S.E * 90;
  raceCar.update(dt, { speed: S.speed, gear: S.gear, roadPxPerSec: bg.pxPerSec });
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
  S.finishing = false;
  S.primaryDone = 0;
  S.primaryAnswered = 0;
  S.totalAnswered = 0;
  S.firstCorrect = 0;
  S.combo = 0;
  S.maxCombo = 0;
  S.elapsed = 0;
  S.startTime = performance.now();
  S.runStartedAt = 0;
  S.runFinishedAt = 0;
  S.questionShownAt = 0;
  S.pendingReactionMs = null;
  S.reactionMsTotal = 0;
  S.reactionCount = 0;
  S.lastStageRes = null;
  S.odK = 0;
  S.overdriveLeft = 0;
  S.lastCountdown = -1;
  S.tier = 1;
  S.lap = 0;
  S.qInLap = 0;
  S.reachTriggered.clear();
  S.energyEarnedRun = 0;
  S.milestoneTipsRun = [];
  S.vocabEstimate = 0;
  S.seenEndlessIds.clear();
  S.recentEndlessIds = [];
  S.tierBags.clear();
  S.E = 0.08;
  S.gear = 1;
  if (resetScore) S.score = 0;
  S.extraScore = 0;
  endReach(false, true);
  dom.airdrop.classList.add('hidden');
  dom.countdown.classList.add('hidden');
  dom.countdown.classList.remove('is-urgent');
  cat.reset();
  raceCar.resetTrackMotion();
  audio.setReach(false);
  audio.setGear(1);
}

/** 题目显示打点：首题同时作为完成用时起点（加载时间不算）。 */
function noteQuestionShown() {
  const now = performance.now();
  S.questionShownAt = now;
  S.pendingReactionMs = null;
  if (!S.runStartedAt) S.runStartedAt = now;
}

/** 首次作答打点（答对/答错/不认识都算反应，结算只取首答答对的平均）。 */
function captureReaction() {
  if (S.pendingReactionMs == null && S.questionShownAt) {
    S.pendingReactionMs = Math.max(0, performance.now() - S.questionShownAt);
  }
  return S.pendingReactionMs;
}

/** 关卡 EP 公式入参：正确率 + 首答答对平均反应 + 完成用时（首题→末题）。 */
function stageEpInputs() {
  const finishedAt = S.runFinishedAt || performance.now();
  return {
    accuracy: S.firstCorrect / Math.max(1, S.N),
    avgReactionMs: S.reactionCount ? S.reactionMsTotal / S.reactionCount : null,
    elapsedMs: S.runStartedAt ? Math.max(0, finishedAt - S.runStartedAt) : null,
    questionCount: S.N,
  };
}

function epBreakdownText(stageRes) {
  const b = stageRes?.epBreakdown;
  if (!b) return '';
  const react = stageRes.avgReactionMs == null ? '—' : `${(stageRes.avgReactionMs / 1000).toFixed(1)}s`;
  const used = stageRes.elapsedMs == null ? '—' : timeString(stageRes.elapsedMs);
  return `正确率 +${b.accuracyEP} · 反应 ${react} +${b.reactionEP} · 用时 ${used} +${b.completionEP} EP`;
}

/* ------------------------------------------------------------------ */
/* 3D 赛道入口：装备有 3D 模型的座驾时，进入关卡/无尽先选 2D / 3D      */
/* ------------------------------------------------------------------ */

/** 车库座驾 id → 3D 模型（modelId 与展厅 SHOWROOM_MODELS 一致）+ 署名 */
const CAR_3D_MODELS = {
  'nio-ep9': { topSpeed: 313, modelId: 'nio-ep9', credit: '蔚来 EP9 模型：VückyZ（Sketchfab）· CC-BY 4.0' },
  'pagani-zonda-r': { topSpeed: 375, modelId: 'pagani-zonda-r', credit: 'Pagani Zonda R 模型：GT Cars: Hyperspeed（Sketchfab）· CC-BY 4.0' },
  'koenigsegg-jesko-attack': { topSpeed: 482, modelId: 'koenigsegg-jesko-attack', credit: 'Koenigsegg Jesko Attack 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'lego-ferrari-fxxk': { topSpeed: 350, modelId: 'lego-ferrari-fxxk', credit: '乐高法拉利 FXX K 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'lego-mclaren-senna-gtr': { topSpeed: 340, modelId: 'lego-mclaren-senna-gtr', credit: '乐高迈凯伦塞纳 GTR 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'tesla-cybertruck': { topSpeed: 209, modelId: 'tesla-cybertruck', credit: 'Tesla Cybertruck 模型：geyges（Sketchfab）· Sketchfab Standard License' },
  'hw-dragon': { topSpeed: 350, modelId: 'pagani-huayra-r-evo', credit: 'Pagani Huayra R Evo Roadster 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'asphalt-lambo': { topSpeed: 350, modelId: 'lamborghini-fenomeno', credit: 'Lamborghini Fenomeno 模型：OUTPISTON（Sketchfab）· CC-BY-NC-SA 4.0' },
  'asphalt-bugatti': { topSpeed: 445, modelId: 'bugatti-tourbillon', credit: 'Bugatti Tourbillon 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'f1-apex': { topSpeed: 386, modelId: 'mclaren-f1', credit: 'McLaren F1 模型：Ddiaz Design（Sketchfab）· CC-BY 4.0' },
  'ferrari-f80': { topSpeed: 350, modelId: 'ferrari-f80', credit: 'Ferrari F80 模型：kjxws（Sketchfab）· CC-BY 4.0' },
  'asphalt-lykan': { topSpeed: 395, modelId: 'lykan-hypersport', credit: 'Lykan HyperSport Neon Edition 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'hw-twinflame': { topSpeed: 240, modelId: 'ford-mustang-gt', credit: 'Ford Mustang GT 模型：Ricy（Sketchfab）· CC-BY 4.0' },
  'hw-boneshaker': { topSpeed: 270, modelId: 'dodge-challenger-demon', credit: 'Dodge Challenger Demon 模型：javadbayat（Sketchfab）· CC-BY 4.0' },
  'us-muscle-pickup': { topSpeed: 172, modelId: 'ford-f150-raptor', credit: 'Ford F-150 Raptor 模型：Galaxy Car Showroom（Sketchfab）· CC-BY 4.0' },
  'future-maglev': { topSpeed: 250, modelId: 'peugeot-inception', credit: 'Peugeot Inception 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'jdm-popup': { topSpeed: 290, modelId: 'mazda-furai', credit: 'Mazda Furai 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'retro-lemans': { topSpeed: 347, modelId: 'ford-gt', credit: 'Ford GT 模型：adrianaflak09（Sketchfab）· CC-BY 4.0' },
  'gt-hyper': { topSpeed: 340, modelId: 'de-tomaso-p72', credit: 'De Tomaso P72 模型：JUST GAME（Sketchfab）· CC-BY 4.0' },
  'gt-porsche': { topSpeed: 345, modelId: 'porsche-918-asphalt', credit: 'Porsche 918 Spyder Asphalt Edition 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'armor-offroad': { topSpeed: 335, modelId: 'apollo-evo', credit: 'Apollo EVO 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'asphalt-ferrari': { topSpeed: 350, modelId: 'ferrari-laferrari', credit: 'Ferrari LaFerrari 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'asphalt-mclaren': { topSpeed: 350, modelId: 'mclaren-w1', credit: 'McLaren W1 模型：Ricy（Sketchfab）· CC-BY 4.0' },
  'hw-cyber': { topSpeed: 350, modelId: 'ferrari-fxxk-real', credit: 'Ferrari FXX K 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'jdm-gtr': { topSpeed: 400, modelId: 'nilu27', credit: 'Nilu27 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'twin-jet-racer': { topSpeed: 480, modelId: 'jesko-sadairs-spear', credit: 'Koenigsegg Jesko Sadair\'s Spear 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'asphalt-jesko': { topSpeed: 560, modelId: 'devel-sixteen', credit: 'Devel Sixteen 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'toyota-ae86': { topSpeed: 195, modelId: 'toyota-ae86', credit: 'Toyota AE86 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'vw-idr': { topSpeed: 270, modelId: 'vw-idr', credit: 'Volkswagen ID.R 模型：OUTPISTON（Sketchfab）· CC-BY-NC-SA 4.0' },
  'mercedes-silver-lightning': { topSpeed: 350, modelId: 'mercedes-silver-lightning', credit: 'Mercedes-Benz Silver Lightning 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'vencer-sarthe': { topSpeed: 338, modelId: 'vencer-sarthe', credit: 'Vencer Sarthe 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'lamborghini-temerario': { topSpeed: 343, modelId: 'lamborghini-temerario', credit: 'Lamborghini Temerario 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'byd-yangwang-u9': { topSpeed: 309, modelId: 'byd-yangwang-u9', credit: 'BYD Yangwang U9 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'lamborghini-temerario-gt3': { topSpeed: 290, modelId: 'lamborghini-temerario-gt3', credit: 'Lamborghini Temerario GT3 模型：kjxws（Sketchfab）· CC-BY 4.0' },
  'lamborghini-countach-lpi': { topSpeed: 355, modelId: 'lamborghini-countach-lpi', credit: 'Lamborghini Countach LPI 800-4 模型：JUSTGAME（Sketchfab）· CC-BY 4.0' },
  'apollo-ie': { topSpeed: 335, modelId: 'apollo-ie', credit: 'Apollo IE 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'pininfarina-battista': { topSpeed: 350, modelId: 'pininfarina-battista', credit: 'Pininfarina Battista 模型：amogusstrikesback2（Sketchfab）· CC-BY 4.0' },
  'nissan-gtr-r35': { topSpeed: 315, modelId: 'nissan-gtr-r35', credit: 'Nissan GT-R R35 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'ferrari-499p': { topSpeed: 340, modelId: 'ferrari-499p', credit: 'Ferrari 499P 模型：kjxws（Sketchfab）· CC-BY 4.0' },
  'rimac-nevera-r': { topSpeed: 431, modelId: 'rimac-nevera-r', credit: 'Rimac Nevera R 模型：007（Sketchfab）· CC-BY 4.0' },
  'ford-mustang-rtr': { topSpeed: 300, modelId: 'ford-mustang-rtr', credit: 'Ford Mustang RTR Spec 5-FD 模型：bluspycrab（Sketchfab）· CC-BY 4.0' },
  'mazda-rx7': { topSpeed: 250, modelId: 'mazda-rx7', credit: 'Mazda RX-7 模型（Sketchfab）' },
  'nissan-r34': { topSpeed: 265, modelId: 'nissan-r34', credit: 'Nissan R34 模型（Sketchfab）' },
  'mercedes-g63': { topSpeed: 220, modelId: 'mercedes-g63', credit: 'Mercedes G63 模型：Ddiaz Design（Sketchfab）· CC-BY-NC-SA 4.0' },
  'porsche-911-gt3rs': { topSpeed: 312, modelId: 'porsche-911-gt3rs', credit: 'Porsche 911 GT3 RS 模型（Sketchfab）· CC-BY 4.0' },
  'ferrari-sf90': { topSpeed: 340, modelId: 'ferrari-sf90', credit: 'Ferrari SF90 模型（Sketchfab）' },
  'lamborghini-revuelto': { topSpeed: 350, modelId: 'lamborghini-revuelto', credit: 'Lamborghini Revuelto 模型：ALIEEEN（Sketchfab）· CC-BY 4.0' },
  'czinger-21c': { topSpeed: 408, modelId: 'czinger-21c', credit: 'Czinger 21C 模型（Sketchfab）· CC-BY 4.0' },
  'rimac-nevera': { topSpeed: 412, modelId: 'rimac-nevera', credit: 'Rimac Nevera 模型（Sketchfab）· CC-BY 4.0' },
  'bugatti-bolide': { topSpeed: 400, modelId: 'bugatti-bolide', credit: 'Bugatti Bolide 模型（Sketchfab）· CC-BY 4.0' },
  'ssc-tuatara': { topSpeed: 474, modelId: 'ssc-tuatara', credit: 'SSC Tuatara 模型：Man City Fan（Sketchfab）· CC-BY 4.0' },
  'aspark-owl': { topSpeed: 413, modelId: 'aspark-owl', credit: 'Aspark Owl 模型（Sketchfab）' },
  'ferrari-daytona-sp3': { topSpeed: 340, modelId: 'ferrari-daytona-sp3', credit: '法拉利 Daytona SP3 模型（Sketchfab）' },
  'minecraft-minecart': { topSpeed: 29, modelId: 'minecraft-minecart', credit: '我的世界矿车 模型（Sketchfab）' },
  'benz-patent-motorwagen': { topSpeed: 16, modelId: 'benz-patent-motorwagen', credit: '奔驰1号 模型（Sketchfab）' },
  'hongqi-s9': { topSpeed: 400, modelId: 'hongqi-s9', credit: '红旗 S9 模型（Sketchfab）' },
  'aston-valkyrie-amr-pro': { topSpeed: 362, modelId: 'aston-valkyrie-amr-pro', credit: '阿斯顿马丁 Valkyrie AMR Pro 模型（Sketchfab）' },
  'lotus-evija': { topSpeed: 350, modelId: 'lotus-evija', credit: '路特斯 Evija 模型（Sketchfab）' },
  'lotus-evija-x': { topSpeed: 350, modelId: 'lotus-evija-x', credit: '路特斯 Evija X 模型（Sketchfab）' },
  'lotus-e-r9': { topSpeed: 360, modelId: 'lotus-e-r9', credit: '路特斯 E-R9 模型（Sketchfab）' },
  'lamborghini-scv12': { topSpeed: 330, modelId: 'lamborghini-scv12', credit: '兰博基尼 Essenza SCV12 模型（Sketchfab）' },
  'tushek-aeon-e': { topSpeed: 450, modelId: 'tushek-aeon-e', credit: 'Tushek Aeon E 模型（Sketchfab）' },
  'tushek-aeon-r': { topSpeed: 450, modelId: 'tushek-aeon-r', credit: 'Tushek Aeon R 模型（Sketchfab）' },
  'koenigsegg-jesko-absolut': { topSpeed: 531, modelId: 'koenigsegg-jesko-absolut', credit: '科尼塞格 Jesko Absolut 模型（Sketchfab）' },
  'mclaren-senna': { topSpeed: 340, modelId: 'mclaren-senna', credit: '迈凯伦 Senna 模型（Sketchfab）' },
  'mclaren-senna-gtr': { topSpeed: 313, modelId: 'mclaren-senna-gtr', credit: '迈凯伦 Senna GTR 模型（Sketchfab）' },
  'porsche-mission-r': { topSpeed: 300, modelId: 'porsche-mission-r', credit: '保时捷 Mission R 模型（Sketchfab）' },
  'toyota-gr-gt': { topSpeed: 320, modelId: 'toyota-gr-gt', credit: '丰田 GR GT 模型（Sketchfab）' },
  'hennessey-venom-f5': { topSpeed: 500, modelId: 'hennessey-venom-f5', credit: 'Hennessey Venom F5 模型（Sketchfab）' },
  'hennessey-venom-f5-revolution': { topSpeed: 402, modelId: 'hennessey-venom-f5-revolution', credit: 'Hennessey Venom F5 Revolution 模型（Sketchfab）' },
  'vanda-dendrobium': { topSpeed: 320, modelId: 'vanda-dendrobium', credit: 'Vanda Electrics Dendrobium 模型（Sketchfab）' },
  'koenigsegg-chimera': { topSpeed: 447, modelId: 'koenigsegg-chimera', credit: '科尼塞格 Chimera 模型（Sketchfab）' },
  'arash-imperium': { topSpeed: 520, modelId: 'arash-imperium', credit: 'Arash Imperium 模型（Sketchfab）' },
  'raesr-tartarus': { topSpeed: 530, modelId: 'raesr-tartarus', credit: 'Raesr Tartarus 模型（Sketchfab）' },
  'maserati-mc12': { topSpeed: 330, modelId: 'maserati-mc12', credit: '玛莎拉蒂 MC12 模型（Sketchfab）' },
  'maserati-mc20': { topSpeed: 325, modelId: 'maserati-mc20', credit: '玛莎拉蒂 MC20 模型（Sketchfab）' },
  'mcmurtry-speirling': { topSpeed: 306, modelId: 'mcmurtry-speirling', credit: 'McMurtry Spéirling 模型（Sketchfab）' },
  'mercedes-amg-one': { topSpeed: 352, modelId: 'mercedes-amg-one', credit: '奔驰 AMG One 模型（Sketchfab）' },
  'genty-akylone': { topSpeed: 354, modelId: 'genty-akylone', credit: 'Genty Akylone 模型（Sketchfab）' },
  'lamborghini-sesto-elemento': { topSpeed: 350, modelId: 'lamborghini-sesto-elemento', credit: '兰博基尼 Sesto Elemento 模型（Sketchfab）' },
  'bentley-continental-gt3': { topSpeed: 295, modelId: 'bentley-continental-gt3', credit: '宾利 Continental GT3 模型（Sketchfab）' },
  'toyota-gr-super-sport': { topSpeed: 330, modelId: 'toyota-gr-super-sport', credit: '丰田 GR Super Sport Concept 模型（Sketchfab）' },
  'koenigsegg-cc850': { topSpeed: 450, modelId: 'koenigsegg-cc850', credit: '科尼塞格 CC850 模型（Sketchfab）' },
  'dodge-tomahawk-vision-gt': { topSpeed: 402, modelId: 'dodge-tomahawk-vision-gt', credit: '道奇 Tomahawk Vision GT 模型（Sketchfab）' },
  'pagani-utopia': { topSpeed: 350, modelId: 'pagani-utopia', credit: '帕加尼 Utopia 模型（Sketchfab）' },
  'pagani-imola': { topSpeed: 357, modelId: 'pagani-imola', credit: '帕加尼 Imola 模型（Sketchfab）' },
  'pagani-huayra-codalunga': { topSpeed: 370, modelId: 'pagani-huayra-codalunga', credit: '帕加尼 Huayra Codalunga 模型（Sketchfab）' },
  'peugeot-9x8': { topSpeed: 339, modelId: 'peugeot-9x8', credit: '标致 9X8 模型（Sketchfab）' },
  'mercedes-biome': { topSpeed: 300, modelId: 'mercedes-biome', credit: '奔驰 Biome 模型（Sketchfab）' },
  'ferrari-f40': { topSpeed: 324, modelId: 'ferrari-f40', credit: '法拉利 F40 模型（Sketchfab）' },
  'ferrari-512s-modulo': { topSpeed: 354, modelId: 'ferrari-512s-modulo', credit: '法拉利 512S Modulo 模型（Sketchfab）' },
  'ferrari-j50': { topSpeed: 325, modelId: 'ferrari-j50', credit: '法拉利 J50 模型（Sketchfab）' },
  'cadillac-cien': { topSpeed: 349, modelId: 'cadillac-cien', credit: '凯迪拉克 Cien Concept 模型（Sketchfab）' },
  'tvr-cerbera-speed12': { topSpeed: 386, modelId: 'tvr-cerbera-speed12', credit: 'TVR Cerbera Speed 12 模型（Sketchfab）' },
  'faraday-ff91': { topSpeed: 250, modelId: 'faraday-ff91', credit: '法拉第未来 FF 91 2.0 Futurist Alliance 模型（Sketchfab）' },
  'faraday-ffzero1': { topSpeed: 320, modelId: 'faraday-ffzero1', credit: '法拉第未来 FFZero1 模型（Sketchfab）' },
  'ginetta-g60': { topSpeed: 266, modelId: 'ginetta-g60', credit: 'Ginetta G60 模型（Sketchfab）' },
  'brabham-bt62': { topSpeed: 322, modelId: 'brabham-bt62', credit: 'Brabham BT62 模型（Sketchfab）' },
  'italdesign-davinci': { topSpeed: 323, modelId: 'italdesign-davinci', credit: 'Italdesign DaVinci 模型（Sketchfab）' },
  'inferno-exotic-car': { topSpeed: 395, modelId: 'inferno-exotic-car', credit: 'Inferno Automobili Inferno 模型（Sketchfab）' },
};

let race3dInstance = null;

const CAR_3D_MODEL_FILES = {
  'pagani-zonda-r': './assets/models/pagani_zonda_r.glb',
  'nio-ep9': './assets/models/nio_ep9.glb',
  'koenigsegg-jesko-attack': './assets/models/koenigsegg_jesko_attack.glb',
  'lego-ferrari-fxxk': './assets/models/lego_technic_ferrari_fxx_k_42212.glb',
  'lego-mclaren-senna-gtr': './assets/models/lego_technic_mclaren_senna_gtr_42123.glb',
  'tesla-cybertruck': './assets/models/tesla_cybertruck.glb',
  'lykan-hypersport': './assets/models/lykan_hypersport.glb',
  'ford-mustang-gt': './assets/models/2005_ford_mustang_gt.glb',
  'dodge-challenger-demon': './assets/models/dodge_challenger_demon__free_model.glb',
  'ford-f150-raptor': './assets/models/2018_ford_f-150_raptor.glb',
  'peugeot-inception': './assets/models/2023_peugeot_inception_concept.glb',
  'mazda-furai': './assets/models/mazda_furai.glb',
  'ford-gt': './assets/models/2017_ford_gt.glb',
  'de-tomaso-p72': './assets/models/de_tomaso_p72.glb',
  'porsche-918-asphalt': './assets/models/2026_porsche_918_spyder_asphalt_edition.glb',
  'apollo-evo': './assets/models/apollo_project_evo.glb',
  'ferrari-laferrari': './assets/models/ferrari_laferrari.glb',
  'mclaren-w1': './assets/models/mclaren_w1.glb',
  'ferrari-fxxk-real': './assets/models/ferrari_fxx-k.glb',
  'nilu27': './assets/models/2024_nilu_27_3000th_model.glb',
  'jesko-sadairs-spear': './assets/models/koenigsegg_sadairs_spear.glb',
  'devel-sixteen': './assets/models/devel_sixteen.glb',
  'lamborghini-fenomeno': './assets/models/2026_lamborghini_fenomeno.glb',
  'bugatti-tourbillon': './assets/models/2026_bugatti_tourbillon.glb',
  'pagani-huayra-r-evo': './assets/models/2025_pagani_huayra_r_evo_roadster.glb',
  'mclaren-f1': './assets/models/1993_mclaren_f1.glb',
  'ferrari-f80': './assets/models/ferrari_f80.glb',
  'toyota-ae86': './assets/models/1985_toyota_sprinter_trueno_ae86_project_d.glb',
  'vw-idr': './assets/models/2019_volkswagen_id.r.glb',
  'mercedes-silver-lightning': './assets/models/2011_mercedes-benz_silver_lightning_concept.glb',
  'vencer-sarthe': './assets/models/2013_vencer_sarthe.glb',
  'lamborghini-temerario': './assets/models/2025_lamborghini_temerario.glb',
  'byd-yangwang-u9': './assets/models/2024_byd_yangwang_u9.glb',
  'lamborghini-temerario-gt3': './assets/models/lamborghini_temerario_gt3.glb',
  'lamborghini-countach-lpi': './assets/models/lamborghini_countach_lpi_800-4.glb',
  'apollo-ie': './assets/models/2017-2020_apollo_intensa_emozione.glb',
  'pininfarina-battista': './assets/models/automobili_pininfarina_battista.glb',
  'nissan-gtr-r35': './assets/models/2017_nissan_gt-r_r35.glb',
  'ferrari-499p': './assets/models/ferrari_499p.glb',
  'rimac-nevera-r': './assets/models/2025_rimac_nevera_r.glb',
  'ford-mustang-rtr': './assets/models/ford_mustang_rtr_spec_5-fd.glb',
  'mazda-rx7': './assets/models/2002_mazda_rx-7_spirit-r.glb',
  'nissan-r34': './assets/models/nissan_skyline_r34_gt-r.glb',
  'mercedes-g63': './assets/models/2015_mercedes-benz_g-class_g_63_amg.glb',
  'porsche-911-gt3rs': './assets/models/porsche_911_gt3_rs_991.1_16.glb',
  'ferrari-sf90': './assets/models/2020_ferrari_sf90_stradale.glb',
  'lamborghini-revuelto': './assets/models/free_lamborghini_revuelto.glb',
  'czinger-21c': './assets/models/asphalt_8_czinger_21c.glb',
  'rimac-nevera': './assets/models/2021_rimac_nevera.glb',
  'bugatti-bolide': './assets/models/2021_bugatti_bolide.glb',
  'ssc-tuatara': './assets/models/2019_ssc_tuatara.glb',
  'aspark-owl': './assets/models/aspark_owl.glb',
  'ferrari-daytona-sp3': './assets/models/ferrari_daytona_sp3.glb',
  'minecraft-minecart': './assets/models/minecraft_minecart.glb',
  'benz-patent-motorwagen': './assets/models/erster_dreirad-motorwagen_von_carl_benz.glb',
  'hongqi-s9': './assets/models/hongqi_s9.glb',
  'aston-valkyrie-amr-pro': './assets/models/aston_martin_valkyrie_amr_pro.glb',
  'lotus-evija': './assets/models/lotus_evija.glb',
  'lotus-evija-x': './assets/models/lotus_evija_x.glb',
  'lotus-e-r9': './assets/models/lotus_e-r9_concept.glb',
  'lamborghini-scv12': './assets/models/lamborghini_essenza_scv12.glb',
  'tushek-aeon-e': './assets/models/tushek_aeon_e.glb',
  'tushek-aeon-r': './assets/models/tushek_aeon_r_concept.glb',
  'koenigsegg-jesko-absolut': './assets/models/koenigsegg_jesko_absolut.glb',
  'mclaren-senna': './assets/models/mclaren_senna.glb',
  'mclaren-senna-gtr': './assets/models/mclaren_senna_gtr.glb',
  'porsche-mission-r': './assets/models/mission_r_2023.glb',
  'toyota-gr-gt': './assets/models/toyota_gr_gt_prototype.glb',
  'hennessey-venom-f5': './assets/models/hennessey_venom_f5.glb',
  'hennessey-venom-f5-revolution': './assets/models/hennessey_venom_f5_revolution_coupe.glb',
  'vanda-dendrobium': './assets/models/vanda_electrics_dendrobium.glb',
  'koenigsegg-chimera': './assets/models/koenigsegg_chimera.glb',
  'arash-imperium': './assets/models/arash_imperium.glb',
  'raesr-tartarus': './assets/models/raesr_tartarus.glb',
  'maserati-mc12': './assets/models/maserati_mc12.glb',
  'maserati-mc20': './assets/models/maserati_mc20.glb',
  'mcmurtry-speirling': './assets/models/mcmurtry_speirling.glb',
  'mercedes-amg-one': './assets/models/mercedes-benz_amg_one.glb',
  'genty-akylone': './assets/models/genty_akylone.glb',
  'lamborghini-sesto-elemento': './assets/models/lamborghini_sesto_elemento.glb',
  'bentley-continental-gt3': './assets/models/bentley_continental_gt3.glb',
  'toyota-gr-super-sport': './assets/models/toyota_gr_super_sport_concept.glb',
  'koenigsegg-cc850': './assets/models/koenigsegg_cc850.glb',
  'dodge-tomahawk-vision-gt': './assets/models/dodge_srt_tomahawk_s_vision_gran_turismo.glb',
  'pagani-utopia': './assets/models/pagani_utopia_coupe.glb',
  'pagani-imola': './assets/models/pagani_imola.glb',
  'pagani-huayra-codalunga': './assets/models/pagani_huayra_codalunga.glb',
  'peugeot-9x8': './assets/models/peugeot_9x8_hybrid_hypercar_lmdh.glb',
  'mercedes-biome': './assets/models/mercedes_benz_biomep_class.glb',
  'ferrari-f40': './assets/models/ferrari_f40.glb',
  'ferrari-512s-modulo': './assets/models/ferrari_512s_modulo.glb',
  'ferrari-j50': './assets/models/ferrari_j50.glb',
  'cadillac-cien': './assets/models/cadillac_cien_concept.glb',
  'tvr-cerbera-speed12': './assets/models/tvr_cerbera_speed_12.glb',
  'faraday-ff91': './assets/models/faraday_future_ff_91_2.0_futurist_alliance.glb',
  'faraday-ffzero1': './assets/models/faraday_future_ffzero1.glb',
  'ginetta-g60': './assets/models/ginetta_g60.glb',
  'brabham-bt62': './assets/models/brabham_bt62.glb',
  'italdesign-davinci': './assets/models/italdesign_davinci.glb',
  'inferno-exotic-car': './assets/models/inferno_automobili_inferno_exotic_car.glb',
};
let race3dPreloadStarted = false;
/** 后台预加载 race-3d 模块（含 Three.js）与当前座驾 GLB 进 HTTP 缓存。
 *  模型 6~13MB，只预加载一辆；省流量/慢网时跳过，不阻塞主页。 */
function preloadRace3D() {
  if (race3dPreloadStarted) return;
  const conn = navigator.connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return;
  race3dPreloadStarted = true;
  const t0 = performance.now();
  const modelId = equippedCar3D()?.modelId || 'pagani-zonda-r';
  const file = CAR_3D_MODEL_FILES[modelId];
  Promise.allSettled([
    import('./race-3d.js?v=76'),
    // 与加载器同一缓存版本 URL；no-cache 校验，避免预加载把覆盖前的旧模型钉进缓存
    file ? fetch(`${file}?v=${file.includes('ford_mustang_rtr_spec_5-fd') ? 'rtr-uvfix2' : file.includes('koenigsegg_jesko_absolut') ? 'jesko-absolut-wheel2' : 'meshopt-hq1'}`, { cache: 'no-cache' }).then((r) => r.arrayBuffer()) : Promise.resolve(),
  ]).then(() => {
    window.__nitrowordRace3DPreloadMs = Math.round(performance.now() - t0);
  });
}
function scheduleRace3DPreload() {
  if ('requestIdleCallback' in window) requestIdleCallback(preloadRace3D, { timeout: 4000 });
  else setTimeout(preloadRace3D, 2500);
}


/* 主页/车库顶部固定机位 3D 座驾：共享单渲染器迁移挂载、按需渲染，
   进赛道/3D 展厅前 dispose 释放 WebGL 上下文（模型缓存保留上限 4 辆）。 */
function car3DDisplayTarget() {
  if (S.screen === 'title') {
    return { container: dom.titleCar, cfg: store.equipped };
  }
  if (S.screen === 'garage' && S.garageView !== 'showroom3d') {
    return { container: dom.garageCar, cfg: S.previewConfig || store.equipped };
  }
  return null;
}

function syncCar3DDisplay({ burst = false } = {}) {
  const target = car3DDisplayTarget();
  if (!target) return;
  const modelId = CAR_3D_MODELS[target.cfg.car]?.modelId;
  if (!modelId) return;
  const key = `${target.container.id}|${modelId}|${target.cfg.paint}|${target.cfg.flame}`;
  if (car3dDisplayModule && car3dDisplayKey) {
    const [prevContainer, prevModel] = car3dDisplayKey.split('|');
    if (key === car3dDisplayKey) {
      if (burst) car3dDisplayModule.burstCar3DDisplay();
      return;
    }
    // 同容器同车仅换涂装/尾焰：原地更新，不重挂载
    if (prevContainer === target.container.id && prevModel === modelId) {
      car3dDisplayKey = key;
      car3dDisplayModule.updateCar3DDisplay({ paint: target.cfg.paint, flame: target.cfg.flame });
      return;
    }
  }
  car3dDisplayKey = key;
  const mount = (mod) => {
    // 异步加载期间可能已切屏/换配置：以最新目标为准，过期挂载跳过
    if (car3dDisplayKey !== key) return;
    mod.mountCar3DDisplay(target.container, {
      modelId,
      paint: target.cfg.paint,
      flame: target.cfg.flame,
      fallbackSrc: carCardSnaps?.[target.cfg.car] || null,
    });
  };
  if (!carCardSnaps) {
    // 快照模块未到货时先挂模型下载；到货后若仍在加载同一辆，补上占位图
    ensureCarCardSnaps()?.then(() => {
      if (car3dDisplayKey !== key || !carCardSnaps?.[target.cfg.car]) return;
      document.querySelector('.car-3d-display.is-loading')
        ?.style.setProperty('--car-3d-fallback', `url("${carCardSnaps[target.cfg.car]}")`);
    });
  }
  if (car3dDisplayModule) { mount(car3dDisplayModule); return; }
  if (!car3dDisplayPromise) {
    car3dDisplayPromise = import('./car-3d-display.js?v=16')
      .then((mod) => { car3dDisplayModule = mod; return mod; })
      .catch((err) => {
        console.warn('3D 座驾展示模块加载失败:', err);
        car3dDisplayPromise = null;
        car3dDisplayKey = '';
        return null;
      });
  }
  car3dDisplayPromise.then((mod) => { if (mod) mount(mod); });
}

function disposeCar3DDisplay() {
  car3dDisplayKey = '';
  if (car3dDisplayModule) car3dDisplayModule.disposeCar3DDisplay();
}

function equippedCar3D() {
  const car = CARS.find((c) => c.id === store.equipped.car) || CARS[0];
  const model = CAR_3D_MODELS[car.id];
  return model ? { car, ...model } : null;
}

/** 进入关卡/无尽的统一入口：直达 3D（2D 引擎保留但不再有入口）。 */
function requestStart(mode, stage) {
  if (mode === 'championship' && !getWordsByStage(stage).length) {
    toast(`第 ${stage} 关词库尚未开放`);
    return;
  }
  startRace3D(mode, stage);
}

/**
 * 3D 对局会话：出题、错题复现、EP、结算与 2D 完全同规则。
 * 复用全局 S/cat/hp 状态（prepareRun 已重置），race-3d 只负责画面与答题交互。
 */
function createRace3DSession(mode, stage) {
  const isChamp = mode === 'championship';
  const meta = isChamp ? getStageMeta(stage) : null;
  if (isChamp) {
    const words = getWordsByStage(stage);
    S.N = stage <= 50 ? 15 : Math.min(15, words.length);
    S.reachMilestones = [
      Math.max(1, Math.round(S.N / 3)),
      Math.max(2, Math.round((S.N * 2) / 3)),
      S.N,
    ];
    S.queue = drawStageWords(stage, S.N, new Set(store.data.knownWords || [])).map((word) => ({ word, primary: true, review: false }));
    S.N = S.queue.length;
    audio.preloadWords(S.queue.map((q) => q.word.en));
  }
  let finished = false;
  let firstItem = null;

  return {
    mode,
    stage,
    N: isChamp ? S.N : 0,
    title: isChamp ? `第 ${stage} 关 · ${meta.title}` : '⚡ 无尽测速台',
    exitLabel: isChamp ? '✕ 退出' : '⛽ 进站结算',

    /** 无尽模式实时预估词汇量（与 2D HUD 同口径：cat.estimate()，每题记录后更新） */
    vocabText() {
      return isChamp ? '' : `${cat.estimate().toLocaleString('en-US')} 词`;
    },

    /** race-3d 每题显示时打点（反应时间/完成用时计时）。 */
    noteQuestionShown() { noteQuestionShown(); },

    progressText() {
      return isChamp
        ? `${Math.min(S.primaryDone + 1, S.N)}/${S.N}`
        : `${S.totalAnswered % 10}/10 · Tier ${cat.tier}`;
    },

    /**
     * 预抽首题并生成选项（不发音）。调用方须在点击手势同步段内
     * 先把首题面板渲染出来、再 speakNow 真发音（iOS TTS 解锁靠这个），
     * 这样玩家看到词的同时听到词；Race3D 显示首题时凭 _preSpoken 不再重读，
     * 且复用 _question 保证选项与预渲染面板完全一致、位置不跳。
     */
    primeFirstQuestion() {
      if (!firstItem) {
        firstItem = this.nextItem();
        if (firstItem) {
          firstItem._question = makeQuestion(firstItem.word, {
            senseIndex: typeof firstItem.senseIndex === 'number' ? firstItem.senseIndex : undefined,
            targetZh: firstItem.targetZh,
          });
        }
      }
      return firstItem;
    },

    /** 取题：首题返回预抽的那道（已发音），之后正常抽。 */
    takeItem() {
      if (firstItem) {
        const item = firstItem;
        firstItem = null;
        return item;
      }
      return this.nextItem();
    },

    /** 下一题 item（{word, senseIndex, primary, review}），锦标赛答完返回 null。 */
    nextItem() {
      if (isChamp && S.primaryDone >= S.N && !S.queue.length) return null;
      collectDueReviews();
      let item = S.queue.shift();
      if (!item && !isChamp) {
        item = { word: drawEndlessWord(cat.tier), primary: true, review: false };
      }
      return item || null;
    },

    /**
     * 记录一题结果（答对或救车后调用，与 2D advance 同口径）。
     * @returns {{messages: string[], energy: number}}
     */
    record(item, { firstTryCorrect, dontKnow = false, senseIndex, targetZh, combo = 0, reactionMs = null }) {
      S.question = { word: item.word }; // collectDueReviews 据此避免错题立刻复现
      const messages = [];
      let energy = 0;
      if (firstTryCorrect) {
        if (item.primary) {
          S.firstCorrect++;
          if (reactionMs != null) { S.reactionMsTotal += reactionMs; S.reactionCount++; }
        }
        store.markKnownWord(item.word.en);
        hp.onCorrect(combo);
        if (item.review) {
          store.resolveReview(item.word.id);
          S.reviewActive.delete(item.word.id);
        }
      } else {
        const due = isChamp
          ? Math.min(S.N - 1, S.primaryDone + randInt(3, 5))
          : S.totalAnswered + randInt(3, 6);
        // 错题复现题再答错：先解除旧登记再重新排队，避免 reviewActive 卡死
        if (item.review) S.reviewActive.delete(item.word.id);
        addReview(item.word, senseIndex, due, targetZh);
      }
      if (item.primary) {
        S.primaryDone++;
        S.primaryAnswered++;
      }
      S.totalAnswered++;

      if (!isChamp) {
        S.qInLap++;
        const res = cat.record(firstTryCorrect, { tier: item.word.tier, dontKnow });
        S.tier = res.tier;
        S.vocabEstimate = cat.estimate();
        if (res.changed > 0) messages.push(`⬆ 升档！Tier ${S.tier}`);
        if (res.changed < 0) messages.push(`⬇ 降档 · Tier ${S.tier}（稳住节奏）`);
        if (S.totalAnswered % 10 === 0) {
          S.lap++;
          S.qInLap = 0;
          energy += store.addEnergy(ECONOMY.lapEnergy);
          S.energyEarnedRun += energy;
          messages.push(`🏁 LAP ${S.lap} 冲线空投 · ⚡ +${ECONOMY.lapEnergy} EP`);
        }
      }
      if (isChamp && item.primary && S.reachMilestones.includes(S.primaryDone)) {
        const gain = store.addEnergy(ECONOMY.nodeEnergy);
        energy += gain;
        S.energyEarnedRun += gain;
        messages.push(`⚡ 赛段节点 ${S.primaryDone}/${S.N} · +${gain} EP`);
      }
      return { messages, energy };
    },

    /** 结算（与 2D finishChampionship/finishEndless 同口径，只执行一次）。 */
    finish({ finishedAt = null } = {}) {
      if (finished) return null;
      finished = true;
      if (finishedAt && !S.runFinishedAt) S.runFinishedAt = finishedAt;
      S.elapsed = S.runStartedAt
        ? Math.max(0, (S.runFinishedAt || performance.now()) - S.runStartedAt)
        : performance.now() - S.startTime;
      if (isChamp) {
        S.score = BASE_SCORE + S.extraScore;
        S.resultFrom = 'championship';
        const accRatio = S.firstCorrect / Math.max(1, S.N);
        const stageRes = store.completeStage(stage, stageEpInputs());
        S.energyEarnedRun += stageRes.earned;
        S.milestoneTipsRun = stageRes.newlyAvailable;
        S.vocabEstimate = Math.max(
          store.data.bestVocab, Math.round(900 + stage * 35 + S.firstCorrect * 42),
        );
        store.recordResult({
          vocab: S.vocabEstimate, hp: hp.value, score: S.score, questions: S.totalAnswered,
        });
        const fullHouse = canUnlockOverdrive(S.firstCorrect, S.N);
        return {
          trophy: fullHouse ? '🏆' : '🏁',
          title: fullHouse ? '大满贯冲线！' : '赛段通关',
          sub: `第 ${stage} 关 · ${meta.title}（${epBreakdownText(stageRes)}）`,
          accuracy: Math.round(accRatio * 100),
          ep: S.energyEarnedRun,
          epBreakdown: stageRes.epBreakdown,
          avgReactionMs: stageRes.avgReactionMs,
          elapsedMs: stageRes.elapsedMs,
          hp: hp.display(),
          vocab: S.vocabEstimate,
          canNext: isStageReady(stage + 1),
          nextStage: stage + 1,
        };
      }
      S.resultFrom = 'endless';
      S.vocabEstimate = cat.estimate();
      store.recordResult({
        vocab: S.vocabEstimate, hp: hp.value, score: S.score, questions: S.totalAnswered,
      });
      return {
        trophy: '⚡',
        title: '进站结算',
        sub: `完成 ${S.lap} 个赛段 · 抵达 Tier ${cat.tier} · 置信度 ${cat.confidence}%（±${cat.errorMargin} 词）`,
        accuracy: S.primaryAnswered
          ? Math.round((S.firstCorrect / S.primaryAnswered) * 100) : 0,
        ep: S.energyEarnedRun,
        hp: hp.display(),
        vocab: S.vocabEstimate,
        canNext: false,
        nextStage: null,
      };
    },
  };
}

/** 关卡 → 3D 场景主题区（与 2D bg.setZone 同映射：短语6→湾岸3、习语7→峡谷2、俚语8→赛博4） */
function themeZoneForStage(stage) {
  const zone = Math.ceil((stage || 1) / 10);
  return { 6: 3, 7: 2, 8: 4 }[zone] || Math.min(5, Math.max(1, zone));
}

/** 3D 加载期间的预渲染：与 Race3D 完全相同的 DOM 结构先把首题面板摆出来，
 *  选项禁用（赛道加载中），场景就绪后 Race3D 直接接管这棵 DOM，面板位置不跳。 */
function renderRace3DPreload(session, car3d, firstItem, onCancel) {
  const mount = $('#race3d-mount');
  const q = firstItem?._question;
  const word = firstItem?.word;
  const options = q ? q.options.map((opt, i) => `
          <button type="button" class="r3d-option" disabled><span class="r3d-opt-key">${i + 1}</span><span class="r3d-opt-emoji">${escapeHtml(opt.emoji || '')}</span><span>${escapeHtml(opt.zh)}</span></button>`).join('') : '';
  mount.innerHTML = `
      <div class="r3d-wrap" data-r3d-preload="1">
        <canvas class="r3d-canvas" aria-hidden="true"></canvas>
        <div class="r3d-vignette" aria-hidden="true"></div>
        <div class="r3d-hud">
          <div class="r3d-hud-left">
            <div class="r3d-chip"><span>分数</span><strong id="r3d-score">0</strong></div>
            <div class="r3d-chip"><span>连对</span><strong id="r3d-combo">×0</strong></div>
            <div class="r3d-chip"><span>题目</span><strong id="r3d-progress">${escapeHtml(session.progressText())}</strong></div>
            ${session.mode === 'endless' ? `<div class="r3d-chip r3d-vocab-chip"><span>实时词汇量</span><strong id="r3d-vocab">${escapeHtml(session.vocabText())}</strong></div>` : ''}
          </div>
          <div class="r3d-hud-right">
            <button type="button" class="r3d-exit" id="r3d-exit">${escapeHtml(session.exitLabel || '✕ 退出')}</button>
            <div class="r3d-speed"><strong id="r3d-speed">--</strong><span>KM/H · <em id="r3d-gear">1</em> 档</span></div>
          </div>
        </div>
        <div class="r3d-mode-tag" id="r3d-mode-tag">${escapeHtml(session.title || '3D 极速模式')}</div>
        <div class="r3d-banner hidden" id="r3d-banner" aria-live="polite"></div>
        <div class="r3d-quiz is-loading" id="r3d-quiz">
          <div class="r3d-word-card">
            <button type="button" class="r3d-speak" id="r3d-speak" aria-label="重听发音">🔊</button>
            <div class="r3d-word" id="r3d-word">${escapeHtml(word?.en || 'READY')}</div>
            <div class="r3d-word-meta"><span id="r3d-ipa">${escapeHtml(q?.targetSense?.ipa || word?.ipa || '')}</span><span class="r3d-pos" id="r3d-pos">${escapeHtml(q?.targetSense?.pos || '')}</span></div>
          </div>
          <div class="r3d-options" id="r3d-options">${options}
          </div>
          <button type="button" class="r3d-dontknow${session.mode !== 'endless' ? ' hidden' : ''}" id="r3d-dontknow" disabled>🤷 不认识（0）</button>
        </div>
        <div class="r3d-loading" id="r3d-loading">
          <div class="r3d-loading-inner">
            <div class="r3d-loading-title">🏎️ ${escapeHtml(session.title || '3D 极速模式')}</div>
            <div class="r3d-loading-sub" id="r3d-loading-sub">赛道加载中，正在把${escapeHtml(car3d.car.name)}开上赛道，资源齐了马上发车…</div>
            <div class="r3d-loading-bar"><div id="r3d-loading-fill"></div></div>
          </div>
        </div>
        <div class="r3d-result hidden" id="r3d-result"></div>
        <div class="r3d-credit">${escapeHtml(car3d.credit || '')}</div>
      </div>`;
  mount.querySelector('#r3d-exit')?.addEventListener('click', onCancel, { once: true });
  mount.querySelector('#r3d-speak')?.addEventListener('click', () => {
    if (word) audio.speak(word.en);
  });
}

async function startRace3D(mode, stage, opts = {}) {
  const car3d = equippedCar3D() || {
    car: { name: '帕加尼 Zonda R（试驾）' },
    modelId: 'pagani-zonda-r',
    credit: CAR_3D_MODELS['pagani-zonda-r'].credit,
  };
  audio.stopMusic();
  // 1~50 关词池含扩展词库滑动窗口，进关前确保已加载（通常开机预加载已完成，无等待）
  if (mode === 'championship' && stage <= 50 && !isExtendedVocabLoaded()) {
    await loadExtendedVocab();
  }
  // 同步段（仍在点击手势内）：备局、预抽首题、先把首题面板渲染出来，
  // 再真发音解锁 iOS TTS——看到词的同时听到词，不再是点击后凭空出声。
  // 程序化 .click() 🔊 不算真实手势（isTrusted=false），进场后自动调用解锁不了，
  // 所以首题必须在真实点击的同步段内既显示又发音，3D 场景随后在面板后加载。
  prepareRun();
  S.mode = mode;
  S.stage = stage || S.stage;
  const session = createRace3DSession(mode, stage);
  let loadCancelled = false;
  showScreen('race3d');
  // 加载门：资源（引擎/赛车/景物/词库）全部就绪前不显示题目、不发音、不答题。
  // 首题发音可能被 iOS 手势链丢弃，已接受（点 🔊 可重听）。
  renderRace3DPreload(session, car3d, null, () => {
    loadCancelled = true;
    showScreen('title');
  });
  if (mode === 'endless' && !isExtendedVocabLoaded()) {
    await loadExtendedVocab();
  }
  if (loadCancelled) return;
  try {
    const { Race3D } = await import('./race-3d.js?v=76');
    if (loadCancelled) return;
    if (race3dInstance) race3dInstance.dispose();
    race3dInstance = new Race3D($('#race3d-mount'), {
      store,
      audio,
      makeQuestion,
      session,
      // 关卡用所属赛区主题；无尽用当前所选关卡所在赛区主题
      themeZone: themeZoneForStage(mode === 'championship' ? stage : S.selectedStage),
      car: {
        name: car3d.car.name, modelId: car3d.modelId, credit: car3d.credit,
        paint: store.equipped.paint, flame: store.equipped.flame,
      },
      onExit: () => { race3dInstance = null; showScreen('title'); },
      onRetry: () => startRace3D(mode, stage, opts),
      onNextStage: (next) => {
        S.selectedStage = next;
        S.selectedZone = Math.ceil(next / 10);
        requestStart('championship', next);
      },
    });
    const ok = await race3dInstance.init();
    if (!ok) race3dInstance = null;
  } catch (err) {
    console.error('[Race3D] load failed', err);
    if (loadCancelled) return;
    const sub = $('#r3d-loading-sub');
    if (sub) sub.textContent = '3D 赛道加载失败，检查网络后重试。';
    const inner = document.querySelector('.r3d-loading-inner');
    if (inner && !inner.querySelector('[data-r3d-retry]')) {
      const retry = document.createElement('button');
      retry.className = 'primary-btn r3d-back-btn';
      retry.dataset.r3dRetry = '1';
      retry.textContent = '重新加载';
      retry.addEventListener('click', () => startRace3D(mode, stage, opts));
      inner.appendChild(retry);
      const back = document.createElement('button');
      back.className = 'ghost-btn r3d-back-btn';
      back.textContent = '返回主控台';
      back.addEventListener('click', () => showScreen('title'));
      inner.appendChild(back);
    }
  }
}



function startChampionship(stage) {
  const words = getWordsByStage(stage);
  if (!words.length) {
    toast(`第 ${stage} 关词库尚未开放`);
    return;
  }
  audio.stopMusic();
  prepareRun();
  S.mode = 'championship';
  S.stage = stage;
  S.N = Math.min(15, words.length);
  S.reachMilestones = [
    Math.max(1, Math.round(S.N / 3)),
    Math.max(2, Math.round((S.N * 2) / 3)),
    S.N,
  ];
  S.queue = drawStageWords(stage, S.N, new Set(store.data.knownWords || [])).map((word) => ({ word, primary: true, review: false }));
  S.N = S.queue.length;
  audio.preloadWords(S.queue.map((q) => q.word.en));
  const meta = getStageMeta(stage);
  bg.setZone(Math.ceil(stage / 10));
  dom.pitBtn.classList.add('hidden');
  dom.raceExitBtn.classList.remove('hidden');
  dom.modeTag.textContent = `第 ${stage} 关 · ${meta.title}`;
  renderLapDots();
  showScreen('race');
  raceCar.enterStage(dom.stage);
  audio.startMusic();
  nextQuestion();
}

async function startEndless() {
  audio.stopMusic();
  prepareRun();
  S.mode = 'endless';
  S.N = 0;
  // 扩展词库后台加载，不阻塞首题：首题发音必须留在点击手势同步段内
  // （iOS TTS 解锁），await 之后再发音第一个单词会被静默丢弃。
  if (!isExtendedVocabLoaded()) {
    loadExtendedVocab().catch(() => { /* 基础词库足够起步，失败静默 */ });
  }
  bg.setZone(1);
  dom.pitBtn.classList.remove('hidden');
  dom.raceExitBtn.classList.add('hidden');
  dom.modeTag.textContent = '⚡ 无尽测速台 · Tier 1 起步';
  renderLapDots();
  showScreen('race');
  raceCar.enterStage(dom.stage);
  audio.startMusic();
  nextQuestion();
}

function startOverdrive() {
  audio.stopMusic();
  const keepScore = S.score;
  const keepEnergy = S.energyEarnedRun;
  const keepTips = [...S.milestoneTipsRun];
  prepareRun({ resetScore: false });
  S.score = keepScore;
  S.energyEarnedRun = keepEnergy;
  S.milestoneTipsRun = keepTips;
  S.mode = 'overdrive';
  S.N = 0;
  S.overdriveLeft = OVERDRIVE_MS;
  dom.pitBtn.classList.add('hidden');
  dom.raceExitBtn.classList.add('hidden');
  dom.modeTag.textContent = '🔥 氮气狂暴加时赛 · 30 秒';
  dom.countdown.textContent = `${Math.ceil(OVERDRIVE_MS / 1000)}s`;
  dom.countdown.classList.remove('is-urgent');
  dom.countdown.classList.remove('hidden');
  renderLapDots();
  showScreen('race');
  raceCar.enterStage(dom.stage, { duration: 0.9 });
  audio.startMusic();
  nextQuestion();
}

/* ------------------------------------------------------------------ */
/* 出题（支持一词多义锁定词性与防冲突干扰项）                           */
/* ------------------------------------------------------------------ */

function reviewIndex() {
  return S.mode === 'championship' ? S.primaryDone : S.totalAnswered;
}

function addReview(word, senseIndex, dueAt, targetZh) {
  if (S.reviewActive.has(word.id)) return;
  S.reviewActive.add(word.id);
  // targetZh = 救援时提示过的确切释义文本，复现时正确选项必须用它，
  // 不能换成同一义项的另一个子释义或一词多义的另一义项。
  S.pendingReviews.push({ word, senseIndex, targetZh, dueAt });
  store.addWrong(word.id, dueAt);
}

function collectDueReviews() {
  const idx = reviewIndex();
  const due = S.pendingReviews.filter((r) => r.dueAt <= idx && r.word.id !== S.question?.word.id);
  if (!due.length) return;
  S.pendingReviews = S.pendingReviews.filter((r) => r.dueAt > idx);
  due.reverse().forEach((r) => {
    S.reviewActive.delete(r.word.id);
    S.queue.unshift({ word: r.word, senseIndex: r.senseIndex, targetZh: r.targetZh, primary: false, review: true });
  });
}

function drawFromTierBag(tier) {
  let bag = S.tierBags.get(tier);
  if (!bag || !bag.length) {
    const fresh = getWordsByTier(tier).filter((w) => !S.seenEndlessIds.has(w.id));
    if (!fresh.length) return null;
    bag = shuffle(fresh);
    S.tierBags.set(tier, bag);
  }
  while (bag.length) {
    const candidate = bag.pop();
    if (!S.seenEndlessIds.has(candidate.id)) return candidate;
  }
  return null;
}

function drawEndlessWord(targetTier) {
  const t = Math.max(1, Math.min(MAX_TIER, Math.round(targetTier) || 1));
  let word = drawFromTierBag(t);
  if (!word) {
    for (let d = 1; d < MAX_TIER && !word; d++) {
      if (t - d >= 1) word = drawFromTierBag(t - d);
      if (!word && t + d <= MAX_TIER) word = drawFromTierBag(t + d);
    }
  }
  if (!word) {
    // 全部词库已遍历完毕时才重置，并保留最近 50 题作为冷却防复现
    const cooldown = new Set(S.recentEndlessIds);
    S.seenEndlessIds = cooldown;
    S.tierBags.clear();
    word = drawFromTierBag(t) || pick(getWordsByTier(t));
  }
  if (word) {
    S.seenEndlessIds.add(word.id);
    S.recentEndlessIds.push(word.id);
    if (S.recentEndlessIds.length > 50) S.recentEndlessIds.shift();
  }
  return word;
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
    const targetTier = S.mode === 'endless' ? cat.tier : Math.min(MAX_TIER, Math.ceil(S.stage / 3) + 1);
    const word = drawEndlessWord(targetTier);
    item = { word, primary: true, review: false };
  }
  if (!item) { finishChampionship(); return; }

  S.question = makeQuestion(item.word, {
    senseIndex: typeof item.senseIndex === 'number' ? item.senseIndex : undefined,
    targetZh: item.targetZh,
  });
  S.question.item = item;
  noteQuestionShown();
  S.answered = false;
  S.waitingRescue = false;
  S.question.firstTryCorrect = false;
  S.question.dontKnow = false;
  resetVisuals();
  dom.btnDontKnow.classList.toggle('hidden', S.mode !== 'endless');
  dom.btnDontKnow.classList.remove('is-spent');
  dom.btnDontKnow.disabled = false;

  const { targetSense, isPolysemy } = S.question;
  const enText = item.word.en;
  const isExpr = targetSense.pos === 'phr.' || targetSense.pos === 'idiom' || targetSense.pos === 'slang';
  dom.wordEn.textContent = enText;
  dom.wordEn.classList.toggle('is-phrase', enText.length > 12 && enText.length <= 22);
  dom.wordEn.classList.toggle('is-long-phrase', enText.length > 22);
  const ipaText = targetSense.ipa || item.word.ipa || '';
  dom.wordIpa.textContent = ipaText;
  dom.wordIpa.classList.toggle('hidden', !ipaText);
  dom.wordPos.textContent = formatPosLabel(targetSense.pos);
  dom.wordPoly.classList.toggle('hidden', !isPolysemy);
  dom.feedback.classList.toggle('is-poly', !item.review && isPolysemy);
  dom.feedback.textContent = item.review
    ? '错题复现 · 瞄准释义一次点对！'
    : isPolysemy
      ? (isExpr
        ? `多义短语 · 请选【${ipaText || '当前语境'}】对应的正确中文`
        : `一词多义 · 请选【${formatPosLabel(targetSense.pos)}】对应的正确中文`)
      : '看英文，点中文';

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
    btn.innerHTML = `<span class="opt-index">${i + 1}</span><span class="opt-emoji">${opt.emoji}</span><span class="opt-label">${opt.zh}</span><span class="opt-pos">${formatPosLabel(opt.pos)}</span>`;
    btn.addEventListener('click', () => {
      btn.blur();
      onOptionClick(i);
    });
    dom.options.appendChild(btn);
  });

  window.addEventListener('pointermove', () => {
    dom.options.classList.remove('pointer-locked');
  }, { once: true, passive: true });

  // Reach 听牌时刻（第 1/3、2/3、冲线题前触发）
  const upcomingNumber = S.primaryDone + 1;
  if (S.mode === 'championship' && item.primary && S.reachMilestones.includes(upcomingNumber) && !S.reachTriggered.has(upcomingNumber)) {
    S.reachTriggered.add(upcomingNumber);
    triggerReach();
  }

  const comboMs = isExpr ? (enText.length > 18 || targetSense.pos === 'idiom' ? 8000 : 7000) : 5500;
  comboWin.reset(comboMs);
  computeAndApplyIntensity();
  audio.speak(item.word.en);
  updateHUD();
}

function resetVisuals() {
  dom.questionZone.classList.remove('is-fading-out');
  dom.wordCard.style.transform = '';
  dom.wordCard.style.visibility = '';
  dom.options.style.visibility = '';
  dom.wordCard.classList.remove('reach-hot');
  Array.from(dom.options.children).forEach((el) => {
    el.style.transform = '';
    el.style.visibility = '';
    el.classList.remove('is-wrong', 'is-target', 'is-correct', 'dimmed');
  });
}

function computeAndApplyIntensity() {
  const prevGear = S.gear;
  if (S.mode === 'championship') S.E = championshipE(S.primaryDone, S.N);
  else if (S.mode === 'overdrive') S.E = overdriveE(S.odK);
  else S.E = endlessE(S.lap, S.qInLap, S.combo);
  S.gear = gearFromE(S.E);
  audio.setGear(S.gear);
  if (S.screen === 'race' && S.gear > prevGear && S.combo > 0) {
    raceCar.gearUp();
  }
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

  captureReaction();
  S.answered = true;
  dom.btnDontKnow.classList.add('is-spent');
  dom.btnDontKnow.disabled = true;
  if (opt.correct) {
    S.question.firstTryCorrect = true;
    handleCorrect(btn);
  } else {
    handleWrong(btn);
  }
}

function onDontKnowClick() {
  if (S.mode !== 'endless' || !S.question || S.transitioning || S.answered || S.waitingRescue) return;
  captureReaction();
  S.answered = true;
  S.combo = 0;
  S.question.firstTryCorrect = false;
  S.question.dontKnow = true;
  dom.btnDontKnow.classList.add('is-spent');
  dom.btnDontKnow.disabled = true;

  const answerBtn = dom.options.children[S.question.answerIndex];
  if (answerBtn) answerBtn.classList.add('is-target');
  Array.from(dom.options.children).forEach((el) => {
    if (el !== answerBtn) el.classList.add('dimmed');
  });

  const answerWord = S.question.item.word;
  const targetSense = S.question.targetSense;
  const due = S.totalAnswered + randInt(3, 6);
  addReview(answerWord, S.question.senseIndex, due, targetSense.zh);

  dom.feedback.classList.remove('is-poly');
  dom.feedback.textContent = `${targetSense.emoji} [${targetSense.pos}] ${targetSense.zh} — 已记为不认识，点击亮起卡片学习并继续`;
  S.waitingRescue = true;
  updateHUD();
}

function handleCorrect(btn) {
  const item = S.question.item;
  if (item.primary) S.firstCorrect++;
  store.markKnownWord(item.word.en);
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
  Array.from(dom.options.children).forEach((el) => { if (el !== btn) el.classList.add('dimmed'); });

  if (item.review) {
    store.resolveReview(item.word.id);
    S.reviewActive.delete(item.word.id);
  }
  if (S.mode === 'overdrive') {
    const gain = overdriveScore(S.odK);
    S.extraScore += gain;
    S.score += gain;
    S.odK++;
    const ep = store.addEnergy(ECONOMY.overdrivePerHit);
    S.energyEarnedRun += ep;
    fx.floatingText(centerInStage(btn).x, centerInStage(btn).y - 20, `+${gain} · ⚡+${ep}`, '#ffd400', 28);
  }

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
  Array.from(dom.options.children).forEach((el) => {
    if (el !== btn && el !== answerBtn) el.classList.add('dimmed');
  });

  const answerWord = S.question.item.word;
  const targetSense = S.question.targetSense;
  const due = S.mode === 'championship'
    ? Math.min(S.N - 1, S.primaryDone + randInt(3, 5))
    : S.totalAnswered + randInt(3, 6);
  addReview(answerWord, S.question.senseIndex, due, targetSense.zh);

  dom.feedback.classList.remove('is-poly');
  dom.feedback.textContent = `${targetSense.emoji} [${targetSense.pos}] ${targetSense.zh} — 点亮的卡片，点击救车回正！`;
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
  dom.feedback.classList.remove('is-poly');
  dom.feedback.textContent = '救车成功！继续飞驰 →';
  if (S.question.item.review) {
    store.resolveReview(S.question.item.word.id);
    S.reviewActive.delete(S.question.item.word.id);
  }
  tweens.wait(0.62, () => { S.transitioning = false; advance(); });
}

function mergeAndBoost(answerBtn) {
  S.transitioning = true;
  const origin = centerInStage(answerBtn);
  const shotGear = S.gear;
  const flameColors = { blue: '#38bdf8', violet: '#b14cff', gold: '#ffc42e', rainbow: '#ff2bd6' };
  const nosColor = flameColors[store.equipped.flame] || '#38bdf8';
  const { roof, exhaust } = carStageAnchors();

  // 独立特效图层异步发射能量光球飞向赛车车顶/引擎盖中心，不阻塞切题节奏
  fx.sparkBurst(origin.x, origin.y, '#ffffff', 16, 0.95);
  fx.shockwave(origin.x, origin.y, nosColor, 92);
  if (shotGear >= 5) fx.shake(4.0, 0.14);
  audio.nitro();
  fx.spawnNosCan(origin, roof, () => {
    if (S.screen !== 'race') return;
    if (!S.finishing) raceCar.boost();
    audio.turbo();
    if (shotGear >= 3) fx.confetti(roof.x, roof.y, shotGear >= 5 ? 36 : 16);
    if (shotGear >= 5) fx.sideStreamers(12);
    if (shotGear >= 7) {
      fx.starRain(roof.x, roof.y - 30, 18);
      fx.fireworks(centerInStage(dom.stage).x, 120, shotGear >= 9 ? 3 : 2);
    }
    if (shotGear >= 9) fx.coinRain(centerInStage(dom.stage).x, 80, 16);
  }, nosColor, exhaust);

  // 绿色高亮反馈持续 0.25s 后淡出旧题并切入下一题（总耗时 0.33s <= 0.35s）
  const holdDur = 0.25;
  const fadeDur = 0.08;
  tweens.wait(holdDur, () => {
    if (S.screen !== 'race') return;
    dom.questionZone.classList.add('is-fading-out');
    tweens.wait(fadeDur, () => {
      if (S.screen !== 'race') return;
      S.transitioning = false;
      advance();
    });
  });
}

/* ------------------------------------------------------------------ */
/* 推进 / 能量节点 / Reach                                             */
/* ------------------------------------------------------------------ */

function advance() {
  if (S.screen !== 'race' || !S.question) return;
  const item = S.question.item;
  const firstTry = S.question.firstTryCorrect;

  if (item.primary && firstTry && S.pendingReactionMs != null) {
    S.reactionMsTotal += S.pendingReactionMs;
    S.reactionCount++;
  }
  if (item.primary) {
    S.primaryDone++;
    S.primaryAnswered++;
  }
  S.totalAnswered++;

  if (S.mode === 'endless') {
    S.qInLap++;
    const res = cat.record(firstTry, { tier: item.word.tier, dontKnow: !!S.question.dontKnow });
    S.tier = res.tier;
    S.vocabEstimate = cat.estimate();
    if (res.changed > 0) toast(`⬆ 升档！Tier ${S.tier}`);
    if (res.changed < 0) toast(`⬇ 降档 · Tier ${S.tier}（稳住节奏）`);
    if (S.totalAnswered % 10 === 0) onLapComplete();
  }

  if (S.mode === 'championship' && item.primary && S.reachMilestones.includes(S.primaryDone)) {
    grantNodeEnergy(`赛段节点 ${S.primaryDone}/${S.N}`, ECONOMY.nodeEnergy);
  }

  if (S.mode === 'championship' && S.primaryDone >= S.N && !S.queue.length) {
    if (S.finishing) return;
    S.runFinishedAt = performance.now();
    S.finishing = true;
    S.transitioning = true;
    S.answered = true;
    updateHUD();
    dom.questionZone.classList.remove('is-fading-out');
    dom.wordCard.style.visibility = 'hidden';
    dom.options.style.visibility = 'hidden';
    bg.flashFinish();
    audio.milestone();
    raceCar.boost();
    const r = dom.stage.getBoundingClientRect();
    fx.sideStreamers(20);
    fx.fireworks(r.width * 0.34, r.height * 0.24, 3);
    fx.fireworks(r.width * 0.66, r.height * 0.24, 3);
    fx.floatingText(r.width / 2, r.height * 0.42, 'FINISH!', '#ffd54a', 46);
    dom.feedback.classList.remove('is-poly');
    dom.feedback.textContent = '🏁 冲线完成！准备登台结算…';
    tweens.wait(0.32, () => {
      if (S.screen === 'race' && S.finishing) raceCar.exitStage(dom.stage, { duration: 1.1 });
    });
    tweens.wait(1.6, () => {
      if (S.screen === 'race' && S.mode === 'championship') finishChampionship();
    });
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
  grantNodeEnergy(`LAP ${S.lap} 冲线空投`, ECONOMY.lapEnergy);
  renderLapDots();
}

function grantNodeEnergy(title, amount) {
  const gain = store.addEnergy(amount);
  S.energyEarnedRun += gain;
  audio.crate();
  showAirdrop(`${title} · ⚡ +${gain} 能量点`, `当前车库能量余额：⚡ ${store.energy} EP`);
  const r = dom.stage.getBoundingClientRect();
  fx.fireworks(r.width / 2, r.height * 0.22, 2);
  fx.forge(r.width / 2, r.height * 0.3, '#35d6ff');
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
  if (S.finishing) return;
  S.overdriveLeft -= dt * 1000;
  if (S.overdriveLeft <= 0) {
    S.overdriveLeft = 0;
    S.finishing = true;
    S.transitioning = true;
    S.answered = true;
    dom.questionZone.classList.remove('is-fading-out');
    dom.wordCard.style.visibility = 'hidden';
    dom.options.style.visibility = 'hidden';
    dom.feedback.classList.remove('is-poly');
    dom.feedback.textContent = '🔥 加时冲线！正在汇总总分…';
    bg.flashFinish();
    audio.milestone();
    raceCar.exitStage(dom.stage, { duration: 1.0 });
    tweens.wait(1.05, () => {
      if (S.screen === 'race' && S.mode === 'overdrive') finishOverdrive();
    });
    return;
  }
  const secs = Math.ceil(S.overdriveLeft / 1000);
  dom.countdown.textContent = `${secs}s`;
  dom.countdown.classList.toggle('is-urgent', secs <= 5);
  if (secs <= 5 && secs !== S.lastCountdown) {
    S.lastCountdown = secs;
    audio.countdownTick(true);
  }
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */

function renderLapDots() {
  const total = S.mode === 'championship' ? S.N : 10;
  dom.lapDots.innerHTML = Array.from({ length: total }, (_, i) => `<span class="lap-dot" data-i="${i}"></span>`).join('');
}

function updateHUD() {
  dom.hudGear.textContent = S.gear;
  dom.hudCombo.textContent = S.combo;
  dom.comboFill.style.width = `${(comboWin.ratio * 100).toFixed(1)}%`;

  if (S.mode === 'endless') {
    S.vocabEstimate = cat.estimate();
    bg.setZone(Math.min(5, Math.max(1, Math.ceil(cat.tier / 2))));
    dom.meterLabel.textContent = '实时预估词汇量';
    dom.hudMeter.textContent = `${S.vocabEstimate.toLocaleString('en-US')} 词`;
    dom.modeTag.textContent = `⚡ 无尽测速台 · Tier ${cat.tier} · LAP ${S.lap + 1}`;
    dom.stageProgress.textContent = `${S.totalAnswered % 10}/10`;
  } else if (S.mode === 'overdrive') {
    dom.meterLabel.textContent = '多巴胺马力';
    dom.hudMeter.textContent = hp.display();
    dom.stageProgress.textContent = `加时得分 +${S.extraScore}`;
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
  const stageRes = store.completeStage(S.stage, stageEpInputs());
  S.lastStageRes = stageRes;
  S.energyEarnedRun += stageRes.earned;
  S.milestoneTipsRun = stageRes.newlyAvailable;

  const meta = getStageMeta(S.stage);
  const fullHouse = canUnlockOverdrive(S.firstCorrect, S.N);
  showResult({
    trophy: fullHouse ? '🏆' : '🏁',
    kicker: `STAGE ${S.stage} / ${TOTAL_STAGES} COMPLETE`,
    title: fullHouse ? '大满贯冲线！' : '赛段通关',
    sub: `第 ${S.stage} 关 · ${meta.title}（${epBreakdownText(stageRes)}）`,
    accuracyBase: S.N,
  });
}

function exitChampionship() {
  if (S.screen !== 'race' || S.mode !== 'championship' || S.finishing) return;
  S.finishing = true;
  S.transitioning = true;
  S.answered = true;
  S.mode = null;
  S.question = null;
  tweens.clear();
  fx.clear();
  comboWin.cancel();
  endReach(false, true);
  audio.stopMusic();
  audio.setReach(false);
  audio.stopSpeech();
  dom.airdrop.classList.add('hidden');
  dom.countdown.classList.add('hidden');
  dom.countdown.classList.remove('is-urgent');
  dom.btnDontKnow.classList.add('hidden');
  dom.raceExitBtn.classList.add('hidden');
  raceCar.resetTrackMotion();
  showScreen('title');
}

function exitAndFinishEndless() {
  if (S.screen !== 'race' || S.mode !== 'endless' || S.finishing) return;
  S.finishing = true;
  S.transitioning = true;
  S.answered = true;
  dom.questionZone.classList.remove('is-fading-out');
  dom.wordCard.style.visibility = 'hidden';
  dom.options.style.visibility = 'hidden';
  dom.btnDontKnow.classList.add('hidden');
  dom.feedback.classList.remove('is-poly');
  dom.feedback.textContent = '⛽ 进站冲线！正在生成测速报告…';
  audio.turbo();
  raceCar.exitStage(dom.stage, { duration: 0.9 });
  tweens.wait(0.95, () => {
    if (S.screen === 'race' && S.mode === 'endless') finishEndless();
  });
}

function finishEndless() {
  if (S.screen === 'result') return;
  S.resultFrom = 'endless';
  showResult({
    trophy: '⚡',
    kicker: 'ENDLESS DYNO REPORT',
    title: '进站结算',
    sub: `完成 ${S.lap} 个赛段 · 抵达 Tier ${cat.tier} · 置信度 ${cat.confidence}%（±${cat.errorMargin} 词）`,
    accuracyBase: S.primaryAnswered,
  });
}

function finishOverdrive() {
  S.resultFrom = 'overdrive';
  showResult({
    trophy: '🔥',
    kicker: 'OVERDRIVE COMPLETE',
    title: '加时赛结束',
    sub: `加时得分 +${S.extraScore} · 已并入本关总成绩`,
    accuracyBase: S.totalAnswered,
  });
}

function showResult({ trophy, kicker, title, sub, accuracyBase }) {
  endReach(false, true);
  audio.stopMusic();
  audio.setReach(false);
  audio.stopSpeech();
  dom.countdown.classList.add('hidden');
  dom.countdown.classList.remove('is-urgent');
  dom.airdrop.classList.add('hidden');

  S.elapsed = S.runStartedAt
    ? Math.max(0, (S.runFinishedAt || performance.now()) - S.runStartedAt)
    : performance.now() - S.startTime;
  const answered = Math.max(1, accuracyBase || S.totalAnswered || 1);
  const accuracy = Math.round((S.firstCorrect / answered) * 100);
  S.vocabEstimate = S.mode === 'endless'
    ? cat.estimate()
    : Math.max(store.data.bestVocab, Math.round(900 + S.stage * 35 + S.firstCorrect * 42));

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

  const chips = [`<span class="unlock-chip">⚡ 本局获得 +${S.energyEarnedRun} EP（车库余额 ${store.energy} EP）</span>`];
  if (S.resultFrom === 'championship' && S.lastStageRes) {
    chips.push(`<span class="unlock-chip">🧮 结算 EP：${epBreakdownText(S.lastStageRes)}</span>`);
  }
  for (const item of S.milestoneTipsRun) {
    chips.push(`<span class="unlock-chip gold">🔓 已达第 ${item.unlockStage} 关门槛：${item.name}（车库可耗能解锁）</span>`);
  }
  dom.resultUnlocks.innerHTML = chips.join('');

  const canOverdrive = S.resultFrom === 'championship'
    && S.extraScore === 0
    && canUnlockOverdrive(S.firstCorrect, S.N);
  dom.btnOverdrive.classList.toggle('hidden', !canOverdrive);

  const showNext = (S.resultFrom === 'championship' || S.resultFrom === 'overdrive') && isStageReady(S.stage + 1);
  dom.btnNextStage.classList.toggle('hidden', !showNext);
  if (showNext) {
    const nextMeta = getStageMeta(S.stage + 1);
    dom.btnNextStage.textContent = `下一关 · 第 ${nextMeta.stage} 关（${nextMeta.title}）→`;
  }

  store.recordResult({ vocab: S.vocabEstimate, hp: hp.value, score: S.score, questions: S.totalAnswered });
  showScreen('result');
  refreshTitle();
}

/* ------------------------------------------------------------------ */
/* 传奇车库（Asphalt 展厅主页 + 车辆/零件子界面 + 双轨解锁实时预览）   */
/* ------------------------------------------------------------------ */

const GARAGE_CATEGORIES = [
  { id: 'car',        en: 'CARS',        name: '传奇座驾',    icon: '🏎️', hint: '点击已拥有座驾立即出战；点击未解锁座驾仅展台预览，点「购买」按钮消耗 EP 解锁' },
  { id: 'paint',      en: 'PAINT',       name: '专属涂装',    icon: '🎨', hint: '改颜色免费：调色板任意选色立即装车；只有流光涂装与专属皮肤需要 EP 解锁' },
  { id: 'flame',      en: 'NITRO FLAME', name: '专属尾焰',    icon: '🔥', hint: '尾焰按车独立解锁，仅燃油/混动车有尾焰，纯电车无尾焰；点击预览，EP 足够时点「购买」解锁装车' },
  { id: 'showroom3d', en: '3D SHOWROOM', name: '3D 殿堂展厅', icon: '💎', isShowroom3D: true, hint: '360° 自由拖拽检视合金车模清漆光影、双层鹅颈尾翼与动态氮气尾焰' },
];

let garage3dInstance = null;
let garage3dLoadingPromise = null;
let garage3dControlsBound = false;
let garage3dModelsMeta = null;

function syncShowroom3DLightingUI(scale) {
  const pct = Math.round((Number(scale) || 1.0) * 100);
  if (dom.s3dLightingRange) dom.s3dLightingRange.value = String(pct);
  if (dom.s3dLightingVal) dom.s3dLightingVal.textContent = `${pct}%`;
}

function renderShowroom3DModelList(modelsMap) {
  if (!dom.s3dModelListItems || !modelsMap) return;
  const entries = Object.values(modelsMap).sort((a, b) => {
    const carA = CAR_BY_MODEL_ID[a.id];
    const carB = CAR_BY_MODEL_ID[b.id];
    if (carA && carB) return compareCarsByRarity(carA, carB);
    return carA ? -1 : carB ? 1 : 0;
  });
  if (dom.s3dModelListCount) dom.s3dModelListCount.textContent = String(entries.length);
  dom.s3dModelListItems.innerHTML = entries.map((m) => {
    const car = CAR_BY_MODEL_ID[m.id];
    const haystack = car ? carSearchHaystack(car) + normalizeCarSearch(` ${m.name} ${m.code || ''}`) : normalizeCarSearch(`${m.name} ${m.code || ''} ${m.id}`);
    return `
    <button type="button" class="s3d-list-item" role="option" aria-selected="false" data-s3d-model="${m.id}" data-search="${haystack}" style="--dot-color:${m.accentHex || '#00e5ff'}">
      <span class="s3d-item-dot" aria-hidden="true"></span>
      <span class="s3d-item-body">
        <span class="s3d-item-name">${m.name}</span>
        <span class="s3d-item-rarity">${m.rarityLabel || ''}</span>
      </span>
    </button>
  `;
  }).join('');
  applyShowroomCarSearch();
}

/* 展厅搜车：与车库同一套中英文别名匹配，过滤左侧车型列表 */
function applyShowroomCarSearch() {
  const query = normalizeCarSearch(S.showroomCarQuery);
  dom.s3dCarSearchClear?.classList.toggle('hidden', !S.showroomCarQuery);
  const items = [...(dom.s3dModelListItems?.querySelectorAll('[data-s3d-model]') || [])];
  let visible = 0;
  for (const item of items) {
    const show = !query || (item.dataset.search || '').includes(query);
    item.classList.toggle('hidden', !show);
    if (show) visible++;
  }
  if (dom.s3dModelListCount) {
    dom.s3dModelListCount.textContent = query ? `${visible}/${items.length}` : String(items.length);
  }
  if (dom.s3dSearchEmpty) {
    const empty = Boolean(query && items.length && visible === 0);
    dom.s3dSearchEmpty.classList.toggle('hidden', !empty);
    if (empty) dom.s3dSearchEmpty.textContent = `没找到「${S.showroomCarQuery.trim()}」，换个中文或英文名试试`;
  }
  return visible;
}

/**
 * 展厅涂装条：原厂 + 车库 13 款涂装。点选仅展厅预览（不改 equipped/存档），
 * 进展厅时默认选中当前装备（或车库预览中）的涂装；已装备款带 ● 标记。
 */
function renderShowroomPaintDock(modelId) {
  const wrap = $('#s3d-paint-btns');
  if (!wrap) return;
  const car = CAR_BY_MODEL_ID[modelId];
  const paints = car ? getCarPaints(car.id) : PARTS.paint;
  const custom = car ? store.carCustomOf(car.id) : null;
  const customHex = custom ? customPaintHex(custom.paint) : null;
  wrap.innerHTML = `<label class="s3d-paint-btn s3d-palette-btn" title="调色板自选色 · 免费（展厅预览，去车库专属涂装装车）">
      <span class="s3d-swatch" style="background:${customHex || 'conic-gradient(#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)'}" aria-hidden="true"></span>调色板${customHex ? ' ●' : ''}
      <input type="color" class="s3d-palette-input" value="${customHex || '#ff7a18'}" aria-label="调色板选色">
    </label>` + paints.map((p) => {
    const equipped = custom && custom.paint === p.id;
    const owned = !custom || custom.paints.includes(p.id);
    const label = p.id === 'factory' ? '原厂' : p.name;
    return `<button type="button" class="s3d-paint-btn" data-s3d-paint="${p.id}"
      title="${p.name}${equipped ? '（当前已装备）' : owned ? '（展厅预览，去车库专属涂装装车）' : `（未解锁 ⚡${p.cost} EP，展厅预览）`}">
      <span class="s3d-swatch" style="background:${swatchStyle(p.color)}" aria-hidden="true"></span>${label}${equipped ? ' ●' : owned ? '' : ' 🔒'}
    </button>`;
  }).join('');
  const paletteInput = wrap.querySelector('.s3d-palette-input');
  if (paletteInput) {
    paletteInput.addEventListener('input', () => {
      const id = makeCustomPaintId(paletteInput.value);
      if (!id) return;
      wrap.querySelectorAll('[data-s3d-paint]').forEach((b) => b.classList.remove('active'));
      paletteInput.closest('.s3d-palette-btn')?.classList.add('active');
      const sw = paletteInput.closest('.s3d-palette-btn')?.querySelector('.s3d-swatch');
      if (sw) sw.style.background = paletteInput.value;
      if (garage3dInstance) garage3dInstance.setPaint(id);
    });
  }
}

function syncShowroom3DUI(modelId, paintId) {
  if (!dom.garageShowroom3d) return;
  renderShowroomPaintDock(modelId);
  const meta = garage3dModelsMeta && garage3dModelsMeta[modelId];
  if (meta) {
    if (dom.s3dModelCode) dom.s3dModelCode.textContent = meta.code;
    if (dom.s3dModelRarity) dom.s3dModelRarity.textContent = meta.rarityLabel;
    if (dom.s3dModelName) dom.s3dModelName.textContent = meta.name;
    if (dom.s3dModelHint) {
      dom.s3dModelHint.textContent = meta.paintNote ? `${meta.hint} · ${meta.paintNote}` : meta.hint;
    }
  }
  const isCollapsed = dom.s3dModelList?.classList.contains('is-collapsed');
  dom.garageShowroom3d.querySelectorAll('[data-s3d-model]').forEach((b) => {
    const active = b.dataset.s3dModel === modelId;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
    if (active && !isCollapsed && !b.classList.contains('hidden')) {
      b.scrollIntoView({ block: 'nearest' });
    }
  });

  const supportsPaint = meta?.supportsPaint !== false;
  const supportsSpoiler = meta?.supportsSpoilerToggle !== false;
  const spoilerLockReason = meta?.spoilerLockReason || '原厂固定式尾翼';
  const paintGroup = dom.garageShowroom3d.querySelector('[data-s3d-paint-group]');
  if (paintGroup) paintGroup.classList.toggle('is-locked-group', !supportsPaint);

  const paletteBtn = dom.garageShowroom3d.querySelector('.s3d-palette-btn');
  if (paletteBtn) paletteBtn.classList.toggle('active', Boolean(customPaintHex(paintId)));
  dom.garageShowroom3d.querySelectorAll('[data-s3d-paint]').forEach((b) => {
    const isFactory = b.dataset.s3dPaint === 'factory';
    b.disabled = !supportsPaint && !isFactory;
    b.classList.toggle('active', Boolean(paintId) && b.dataset.s3dPaint === paintId);
    if (b.classList.contains('active')) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  const spoilerBtn = dom.garageShowroom3d.querySelector('[data-s3d-toggle="spoiler"]');
  if (spoilerBtn) {
    spoilerBtn.disabled = !supportsSpoiler;
    spoilerBtn.title = supportsSpoiler ? '' : spoilerLockReason;
  }
}

function bindShowroom3DControls() {
  if (garage3dControlsBound || !dom.garageShowroom3d) return;
  garage3dControlsBound = true;

  if (dom.s3dModelList && dom.s3dModelListToggle) {
    const setListCollapsed = (collapsed) => {
      dom.s3dModelList.classList.toggle('is-collapsed', collapsed);
      dom.s3dModelListToggle.setAttribute('aria-expanded', String(!collapsed));
    };
    if (window.innerWidth <= 680) {
      setListCollapsed(true);
    }
    dom.s3dModelListToggle.addEventListener('click', () => {
      setListCollapsed(!dom.s3dModelList.classList.contains('is-collapsed'));
    });
    if (dom.s3dCarSearchInput) {
      if (dom.s3dCarSearchInput.value !== S.showroomCarQuery) dom.s3dCarSearchInput.value = S.showroomCarQuery;
      dom.s3dCarSearchInput.addEventListener('input', () => {
        S.showroomCarQuery = dom.s3dCarSearchInput.value;
        applyShowroomCarSearch();
      });
      dom.s3dCarSearchInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        S.showroomCarQuery = '';
        dom.s3dCarSearchInput.value = '';
        applyShowroomCarSearch();
      });
    }
    dom.s3dCarSearchClear?.addEventListener('click', () => {
      S.showroomCarQuery = '';
      if (dom.s3dCarSearchInput) dom.s3dCarSearchInput.value = '';
      applyShowroomCarSearch();
      dom.s3dCarSearchInput?.focus();
    });
    if (dom.s3dModelListItems) {
      dom.s3dModelListItems.addEventListener('click', (e) => {
        const btn = e.target instanceof Element ? e.target.closest('[data-s3d-model]') : null;
        if (!btn) return;
        const targetModel = btn.dataset.s3dModel;
        S.showroom3dModel = targetModel;
        // 切车显示该车自己的已装备涂装/尾焰（每车独立）
        const targetCar = CAR_BY_MODEL_ID[targetModel];
        const custom = targetCar ? store.carCustomOf(targetCar.id) : null;
        const currentPaint = custom ? custom.paint : 'factory';
        if (garage3dInstance) {
          garage3dInstance.setPaint(currentPaint);
          garage3dInstance.setFlame(custom ? custom.flame : 'blue');
          garage3dInstance.setModel(targetModel);
        }
        syncShowroom3DUI(targetModel, currentPaint);
        if (window.innerWidth <= 680) {
          setListCollapsed(true);
        }
        audio.combo(3);
      });
    }
  }

  const paintBtnsWrap = $('#s3d-paint-btns');
  if (paintBtnsWrap) {
    paintBtnsWrap.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-s3d-paint]') : null;
      if (!btn || btn.disabled) return;
      paintBtnsWrap.querySelectorAll('[data-s3d-paint]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (garage3dInstance) garage3dInstance.setPaint(btn.dataset.s3dPaint);
      audio.combo(2);
    });
  }
  const camBtns = dom.garageShowroom3d.querySelectorAll('[data-s3d-cam]');
  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      camBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (garage3dInstance) garage3dInstance.setCameraPreset(btn.dataset.s3dCam);
    });
  });

  dom.garage3dViewport.addEventListener('pointerdown', () => {
    camBtns.forEach((b) => b.classList.remove('active'));
  });

  if (dom.s3dLightingRange) {
    dom.s3dLightingRange.addEventListener('input', (e) => {
      const pct = Number(e.target.value) || 100;
      if (dom.s3dLightingVal) dom.s3dLightingVal.textContent = `${pct}%`;
      if (garage3dInstance) garage3dInstance.setLighting(pct / 100);
    });
  }
  if (dom.s3dLightingReset) {
    dom.s3dLightingReset.addEventListener('click', () => {
      if (garage3dInstance) garage3dInstance.resetLighting();
    });
  }

  dom.garageShowroom3d.querySelectorAll('[data-s3d-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      if (!garage3dInstance) return;
      const kind = btn.dataset.s3dToggle;
      if (kind === 'spoiler') garage3dInstance.setSpoilerVisible(next);
      else if (kind === 'flame') garage3dInstance.setFlameVisible(next);
      else if (kind === 'spin') {
        garage3dInstance.setWheelSpinning(next);
        if (next) audio.nitro();
      } else if (kind === 'autorotate') {
        garage3dInstance.setAutoRotate(next);
      }
    });
  });
}

async function enterShowroom3D() {
  dom.garageBack.textContent = '← 返回车库';
  dom.garageKicker.textContent = 'GARAGE · 3D SHOWROOM';
  dom.garageTitle.textContent = '3D 殿堂展厅';
  dom.garageStage.classList.add('hidden');
  dom.garageHub.classList.add('hidden');
  dom.garageSub.classList.add('hidden');
  dom.garageShowroom3d.classList.remove('hidden');

  bindShowroom3DControls();
  renderShowroomPaintDock();

  const targetModel = S.showroom3dModel || 'nio-ep9';
  // 进展厅立即反映当前装备（从车库预览跳转时带上预览中的涂装/尾焰）
  const activeCfg = S.previewConfig || store.equipped;
  const targetCar = CAR_BY_MODEL_ID[targetModel];
  const custom = targetCar ? store.carCustomOf(targetCar.id) : null;
  const previewingThis = activeCfg.car === targetCar?.id;
  const paint = previewingThis ? (activeCfg.paint || custom?.paint || 'factory') : (custom?.paint || 'factory');
  const flame = previewingThis ? (activeCfg.flame || custom?.flame || 'blue') : (custom?.flame || 'blue');

  if (garage3dInstance) {
    dom.garage3dLoading.classList.add('hidden');
    garage3dInstance.setPaint(paint);
    garage3dInstance.setFlame(flame);
    if (garage3dInstance.state.model !== targetModel) {
      garage3dInstance.setModel(targetModel);
    }
    syncShowroom3DUI(targetModel, paint);
    syncShowroom3DLightingUI(garage3dInstance.state.lighting);
    garage3dInstance.resume();
    requestAnimationFrame(() => garage3dInstance && garage3dInstance.resize());
    return;
  }

  if (garage3dLoadingPromise) return;
  dom.garage3dLoading.classList.remove('hidden');

  garage3dLoadingPromise = import('./car-3d-prototype.js?v=72')
    .then(({ HypercarGarage3D, SHOWROOM_MODELS }) => {
      garage3dModelsMeta = SHOWROOM_MODELS;
      renderShowroom3DModelList(SHOWROOM_MODELS);
      garage3dInstance = new HypercarGarage3D(dom.garage3dViewport, {
        model: targetModel,
        paint,
        flame,
        spoilerVisible: true,
        flameVisible: true,
        wheelSpinning: false,
        autoRotate: true,
        onLightingChange: (scale) => syncShowroom3DLightingUI(scale),
        onModelLoadingChange: (loading, loadingModelId, err) => {
          if (!dom.garage3dLoading) return;
          if (err) {
            dom.garage3dLoading.innerHTML = '<span>3D 模型加载失败，请稍后重试</span>';
            dom.garage3dLoading.classList.remove('hidden');
            return;
          }
          if (loading) {
            const label = SHOWROOM_MODELS[loadingModelId]?.name || '3D 车模';
            dom.garage3dLoading.innerHTML = `<span class="showroom-spinner" aria-hidden="true"></span><span>正在加载 ${label} 高精 3D 模型……</span>`;
            dom.garage3dLoading.classList.remove('hidden');
          } else {
            dom.garage3dLoading.classList.add('hidden');
          }
        },
      });
      window.garage3D = garage3dInstance;
      syncShowroom3DUI(targetModel, paint);
      if (!SHOWROOM_MODELS[targetModel]?.isGlb) {
        dom.garage3dLoading.classList.add('hidden');
      }
      if (S.screen !== 'garage' || S.garageView !== 'showroom3d') {
        garage3dInstance.pause();
      } else {
        requestAnimationFrame(() => garage3dInstance && garage3dInstance.resize());
      }
    })
    .catch((err) => {
      console.error('3D 展厅加载失败:', err);
      dom.garage3dLoading.innerHTML = '<span>3D 渲染引擎加载受阻，请检查网络连接后重试</span>';
    })
    .finally(() => {
      garage3dLoadingPromise = null;
    });
}

function leaveShowroom3D() {
  if (dom.garageShowroom3d) dom.garageShowroom3d.classList.add('hidden');
  if (garage3dInstance) garage3dInstance.pause();
}

function rarityBadge(rarityKey) {
  const r = RARITIES[rarityKey] || RARITIES.common;
  return `<span class="rarity-pill rarity-${r.id}">${r.label}</span>`;
}

function swatchStyle(color) {
  if (!color) return '';
  return color === 'rainbow'
    ? 'linear-gradient(135deg,#ff4d6d,#ff9e00,#7cff3f,#00bbf9,#9b5de5)'
    : color;
}

function formatLockLabel(status, isEquipped, equipWord = '点击出战') {
  if (isEquipped) return `● ${equipWord === '装车' ? '当前已装备' : '当前出战中'}`;
  if (status.owned) return `${equipWord} →`;
  if (status.canUnlock) return `🔓 ⚡${status.meta.cost} EP`;
  return `🔒 ⚡${status.meta.cost} EP（还差 ${status.meta.cost - store.energy}）`;
}

/* 车库/展厅显示顺序：稀有度升序（普通→稀有→史诗→传奇），同档按解锁关卡、EP。
   仅显示排序，不改 CARS 原序与任何 id/解锁/EP/存档。 */
const RARITY_ORDER = { common: 0, rare: 1, epic: 2, legendary: 3 };
function compareCarsByRarity(a, b) {
  return (RARITY_ORDER[a.rarity] ?? 0) - (RARITY_ORDER[b.rarity] ?? 0)
    || (a.unlockStage || 0) - (b.unlockStage || 0)
    || (a.cost || 0) - (b.cost || 0);
}
const CARS_BY_RARITY = [...CARS].sort(compareCarsByRarity);
/* 展厅 modelId → 对应车库座驾（取其稀有度/解锁排序键） */
const CAR_BY_MODEL_ID = {};
for (const car of CARS) {
  const modelId = CAR_3D_MODELS[car.id]?.modelId;
  if (modelId) CAR_BY_MODEL_ID[modelId] = car;
}

function getCategoryList(catId, carId) {
  if (catId === 'car') return CARS_BY_RARITY;
  if (catId === 'paint') return getCarPaints(carId || store.equipped.car);
  if (catId === 'flame') return getCarFlames(carId || store.equipped.car);
  return PARTS[catId] || [];
}
function activeGarageCarId() {
  return (S.previewConfig || store.equipped).car;
}

/* 狂野飙车式车卡快照：51 辆 3D 模型影棚快照（data URI，懒加载模块，
   进车库才拉，不拖慢主页；未到货时卡面先显示影棚蓝占位） */
let carCardSnaps = null;
let carCardSnapsPromise = null;
function ensureCarCardSnaps() {
  if (carCardSnaps) return Promise.resolve(carCardSnaps);
  if (carCardSnapsPromise) return carCardSnapsPromise;
  carCardSnapsPromise = import('./car-card-snaps.js?v=10')
    .then((m) => {
      carCardSnaps = m.CAR_CARD_SNAPS;
      if (S.screen === 'garage' && (S.garageView === 'hub' || S.garageView === 'car')) renderGarage();
    })
    .catch(() => { carCardSnapsPromise = null; });
  return carCardSnapsPromise;
}
const CAR_CARD_STARS = { common: 2, rare: 3, epic: 4, legendary: 5 };
function carCardStars(rarity) {
  const n = CAR_CARD_STARS[rarity] || 2;
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}
function carCardClass(car) {
  const speed = CAR_3D_MODELS[car.id]?.topSpeed || 0;
  if (car.rarity === 'legendary') return speed >= 400 ? 'S' : 'A';
  if (car.rarity === 'epic') return 'B';
  if (car.rarity === 'rare') return 'C';
  return 'D';
}

function isPreviewingUnowned() {
  if (!S.previewConfig) return false;
  return ['car', 'paint', 'spoiler', 'wheels', 'flame'].some(
    (k) => S.previewConfig[k] && S.previewConfig[k] !== store.equipped[k]
  );
}

function openPurchaseModal(cat, id, meta) {
  const catMeta = GARAGE_CATEGORIES.find((c) => c.id === cat);
  const rarity = RARITIES[meta.rarity] || RARITIES.common;
  const cost = meta.cost;
  const remain = store.energy - cost;

  S.pendingPurchase = { cat, id, carId: activeGarageCarId() };
  dom.purchaseModalTitle.textContent = `确认购买【${meta.name}】？`;
  dom.purchaseModalDesc.innerHTML = `${catMeta ? catMeta.name : '车库改装'} · <strong>${rarity.label}</strong>${meta.desc ? ` — ${meta.desc}` : ''}。确认后将永久解锁并立即装车。`;
  dom.purchaseModalSummary.textContent = `消耗 ⚡${cost.toLocaleString('en-US')} EP · 当前余额 ⚡${store.energy.toLocaleString('en-US')} EP · 购买后剩余 ⚡${remain.toLocaleString('en-US')} EP`;
  dom.purchaseModal.classList.remove('hidden');
  dom.btnPurchaseConfirm.focus();
}

function handleGarageItemAction(cat, id) {
  const carId = cat === 'car' ? id : activeGarageCarId();
  const status = store.inspectItem(cat, id, carId);
  if (!status.meta) return;

  // 1. 已拥有：直接装车出战
  if (status.owned) {
    store.equip(cat, id, carId);
    S.previewConfig = { ...store.equipped };
    if (cat === 'paint' || cat === 'flame') {
      // 装到预览车（可能未出战）：预览配置同步该车新装备
      S.previewConfig = { ...S.previewConfig, car: carId, [cat]: id,
        paint: cat === 'paint' ? id : store.carCustomOf(carId).paint,
        flame: cat === 'flame' ? id : store.carCustomOf(carId).flame };
    }
    if (garage3dInstance && cat === 'paint') garage3dInstance.setPaint(id);
    if (garage3dInstance && cat === 'flame') garage3dInstance.setFlame(id);
    raceCar.setConfig(store.equipped);
    syncCar3DDisplay({ burst: true });
    audio.nitro();
    renderGarage();
    toast(`${status.meta.name} 已装车生效！`);
    return;
  }

  // 2. 未拥有：先装上展台实时预览（切车时带该车自己的涂装/尾焰）
  S.previewConfig = cat === 'car'
    ? { ...(S.previewConfig || store.equipped), car: id,
        paint: store.carCustomOf(id).paint, flame: store.carCustomOf(id).flame }
    : { ...(S.previewConfig || store.equipped), [cat]: id };
  syncCar3DDisplay({ burst: true });
  audio.combo(3);
  renderGarage();

  // 3. 能量点充足：仅展台预览，提示用户点击卡片上的「购买」按钮解锁
  if (status.canUnlock) {
    toast(`🔍 展台预览中 · 点击卡片「购买」按钮可消耗 ⚡${status.meta.cost} EP 解锁`);
    return;
  }

  // 4. 能量点不足：提示所需与差额
  toast(`🔍 展台预览中 · 需要 ⚡${status.meta.cost} EP，还差 ⚡${status.meta.cost - store.energy} EP`);
}

function handleGarageBuyAction(cat, id) {
  const status = store.inspectItem(cat, id, cat === 'car' ? id : activeGarageCarId());
  if (!status.meta || !status.canUnlock) return;

  S.previewConfig = { ...(S.previewConfig || store.equipped), [cat]: id };
  renderGarage();
  openPurchaseModal(cat, id, status.meta);
}

function renderGarageStageInfo() {
  const activeCfg = S.previewConfig || store.equipped;
  const carMeta = CARS.find((c) => c.id === activeCfg.car) || CARS[0];
  dom.garageCarEn.textContent = carMeta.en;
  dom.garageCarName.textContent = carMeta.name;
  dom.garageCarDesc.textContent = carMeta.desc;
  dom.garageCarRarity.innerHTML = rarityBadge(carMeta.rarity);
  dom.garagePreviewFlag.classList.toggle('hidden', !isPreviewingUnowned());
  if (dom.btnGarageView3d) {
    dom.btnGarageView3d.classList.toggle('hidden', !carMeta.has3D);
  }
}

function renderGarageHub() {
  dom.garageBack.textContent = '← 返回主控台';
  dom.garageKicker.textContent = 'UNITE GARAGE';
  dom.garageTitle.textContent = '传奇车库';
  dom.garageHub.classList.remove('hidden');
  dom.garageSub.classList.add('hidden');

  dom.garageHubGrid.innerHTML = GARAGE_CATEGORIES.map((cat) => {
    if (cat.isShowroom3D) {
      const artMarkup = renderHubCategoryArt('showroom3d');
      return `<button type="button" class="hub-card is-showroom3d" data-garage-cat="${cat.id}">
        <div class="hub-card-art">${artMarkup}</div>
        <div class="hub-card-main">
          <div class="hub-card-top">
            <span class="hub-icon">${cat.icon}</span>
            <div class="hub-badges">
              <span class="hub-3d-badge">360° 实时光影</span>
              <span class="hub-count">3D 专馆</span>
            </div>
          </div>
          <div class="hub-title-en">${cat.en}</div>
          <div class="hub-title-cn">${cat.name}</div>
        </div>
        <div class="hub-card-foot">
          <span class="hub-current"><span class="swatch-sm" style="background:linear-gradient(135deg,#4d79d6,#0ea5e9,#94a3b8)"></span>51 款 3D 传奇展车 · Mustang RTR / Nevera R / 499P 等</span>
          <span class="hub-enter">进入鉴赏 →</span>
        </div>
      </button>`;
    }

    const list = getCategoryList(cat.id, store.equipped.car);
    let ownedCount = 0;
    let unlockableCount = 0;
    for (const item of list) {
      const st = store.inspectItem(cat.id, item.id, store.equipped.car);
      if (st.owned) ownedCount++;
      else if (st.canUnlock) unlockableCount++;
    }
    const equippedId = store.equipped[cat.id];
    const equippedMeta = list.find((it) => it.id === equippedId)
      || (cat.id === 'paint' && customPaintHex(equippedId)
        ? { name: `自选颜色 ${customPaintHex(equippedId).toUpperCase()}`, color: customPaintHex(equippedId) }
        : list[0]);
    const swatch = equippedMeta && equippedMeta.color
      ? `<span class="swatch-sm" style="background:${swatchStyle(equippedMeta.color)}"></span>`
      : '';
    const unlockBadge = unlockableCount > 0
      ? `<span class="hub-unlock-dot">可解锁 ${unlockableCount}</span>`
      : '';
    const extraCls = cat.id === 'car' ? 'is-cars' : `is-${cat.id}`;
    const equippedSnap = cat.id === 'car' ? carCardSnaps?.[store.equipped.car] : null;
    const artMarkup = equippedSnap
      ? `<img class="hub-card-snap" src="${equippedSnap}" alt="" decoding="async">`
      : renderHubCategoryArt(cat.id, {
        unlockedPaintIds: store.carCustomOf(store.equipped.car).paints || [],
        equippedFlameId: store.equipped.flame || 'blue',
      });

    return `<button type="button" class="hub-card ${extraCls}" data-garage-cat="${cat.id}">
      <div class="hub-card-art">${artMarkup}</div>
      <div class="hub-card-main">
        <div class="hub-card-top">
          <span class="hub-icon">${cat.icon}</span>
          <div class="hub-badges">
            ${unlockBadge}
            <span class="hub-count">${cat.id === 'paint' ? '调色板免费' : list.length ? `${ownedCount} / ${list.length}` : '纯电无尾焰'}</span>
          </div>
        </div>
        <div class="hub-title-en">${cat.en}</div>
        <div class="hub-title-cn">${cat.name}</div>
      </div>
      <div class="hub-card-foot">
        <span class="hub-current">${swatch}${equippedMeta ? equippedMeta.name : (cat.id === 'flame' && isElectricCar(store.equipped.car) ? '纯电车 · 无尾焰' : '')}</span>
        <span class="hub-enter">进入选择 →</span>
      </div>
    </button>`;
  }).join('');

  dom.garageHubGrid.querySelectorAll('[data-garage-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      S.garageView = btn.dataset.garageCat;
      S.previewConfig = { ...store.equipped };
      // 进 3D 展厅先展示当前座驾（带装备涂装/尾焰），无 3D 模型时保留上次展车
      if (S.garageView === 'showroom3d' && CAR_3D_MODELS[store.equipped.car]) {
        S.showroom3dModel = CAR_3D_MODELS[store.equipped.car].modelId;
      }
      renderGarage();
      dom.garageSubGrid.scrollTop = 0;
    });
  });
}


/* 调色板（免费任意选色）：HSL 滑杆 + 系统取色器，拖动实时预览、松手装车存档 */
function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: Math.round(((h * 60) + 360) % 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
function renderPaletteCard(carId) {
  const equippedPaint = store.carCustomOf(carId).paint;
  const hex = customPaintHex(equippedPaint) || '#ff7a18';
  const { h, s, l } = hexToHsl(hex);
  const isEquipped = Boolean(customPaintHex(equippedPaint));
  return `<div class="garage-item-card palette-card ${isEquipped ? 'equipped' : ''}" data-palette-card>
    <div>
      <div class="item-top"><span class="item-en">COLOR PALETTE</span><span class="rarity-pill rarity-common">免费</span></div>
      <div class="item-title-row"><span class="palette-swatch" data-palette-swatch style="background:${hex}"></span><span class="item-name">调色板 · 任意颜色</span></div>
      <div class="palette-controls">
        <label class="palette-row"><span>色相</span><input type="range" min="0" max="360" value="${h}" data-palette-h class="palette-hue" aria-label="色相"></label>
        <label class="palette-row"><span>饱和</span><input type="range" min="0" max="100" value="${s}" data-palette-s aria-label="饱和度"></label>
        <label class="palette-row"><span>明度</span><input type="range" min="0" max="100" value="${l}" data-palette-l aria-label="明度"></label>
        <div class="palette-foot">
          <label class="palette-picker">🎨 取色器<input type="color" value="${hex}" data-palette-color aria-label="系统取色器"></label>
          <span class="palette-hex" data-palette-hex>${hex.toUpperCase()}</span>
          <span class="item-state" data-palette-state>${isEquipped ? '● 当前已装备' : '拖动选色 · 免费装车'}</span>
        </div>
      </div>
    </div>
  </div>`;
}
function bindPaletteControls(carId) {
  const card = dom.garageSubGrid.querySelector('[data-palette-card]');
  if (!card) return;
  const hEl = card.querySelector('[data-palette-h]');
  const sEl = card.querySelector('[data-palette-s]');
  const lEl = card.querySelector('[data-palette-l]');
  const colorEl = card.querySelector('[data-palette-color]');
  const swatch = card.querySelector('[data-palette-swatch]');
  const hexEl = card.querySelector('[data-palette-hex]');
  const stateEl = card.querySelector('[data-palette-state]');
  const paintTracks = () => {
    const h = Number(hEl.value);
    sEl.style.background = `linear-gradient(90deg, ${hslToHex(h, 0, 50)}, ${hslToHex(h, 100, 50)})`;
    lEl.style.background = `linear-gradient(90deg, #000, ${hslToHex(h, Number(sEl.value), 50)}, #fff)`;
  };
  const preview = (hex) => {
    const id = makeCustomPaintId(hex);
    if (!id) return;
    swatch.style.background = hex;
    hexEl.textContent = hex.toUpperCase();
    S.previewConfig = { ...(S.previewConfig || store.equipped), car: carId, paint: id,
      flame: store.carCustomOf(carId).flame };
    syncCar3DDisplay();
    if (garage3dInstance) garage3dInstance.setPaint(id);
  };
  const commit = (hex) => {
    const id = makeCustomPaintId(hex);
    if (!id) return;
    store.equip('paint', id, carId); // 自选色免费，equip 直接生效并存档
    S.previewConfig = { ...store.equipped, car: carId, paint: id, flame: store.carCustomOf(carId).flame };
    raceCar.setConfig(store.equipped);
    card.classList.add('equipped');
    stateEl.textContent = '● 当前已装备';
    dom.garageSubGrid.querySelectorAll('[data-cat="paint"]').forEach((el) => el.classList.remove('equipped'));
  };
  const fromSliders = () => hslToHex(Number(hEl.value), Number(sEl.value), Number(lEl.value));
  for (const el of [hEl, sEl, lEl]) {
    el.addEventListener('input', () => { paintTracks(); const hex = fromSliders(); colorEl.value = hex; preview(hex); });
    el.addEventListener('change', () => commit(fromSliders()));
  }
  colorEl.addEventListener('input', () => {
    const { h, s, l } = hexToHsl(colorEl.value);
    hEl.value = h; sEl.value = s; lEl.value = l; paintTracks(); preview(colorEl.value);
  });
  colorEl.addEventListener('change', () => commit(colorEl.value));
  paintTracks();
}

/* 搜车：中文名/英文名/车型 id/品牌中英别名一起匹配，忽略大小写、空格、标点与重音 */
const CAR_SEARCH_ALIASES = [
  ['帕加尼', 'pagani'], ['法拉利', 'ferrari'], ['兰博基尼', 'lamborghini'],
  ['奔驰', 'mercedes benz'], ['科尼塞格', 'koenigsegg'], ['柯尼塞格', 'koenigsegg'],
  ['迈凯伦', 'mclaren'], ['保时捷', 'porsche'], ['路特斯', 'lotus'],
  ['玛莎拉蒂', 'maserati'], ['丰田', 'toyota'], ['标致', 'peugeot'],
  ['红旗', 'hongqi'], ['阿斯顿马丁', 'aston martin'], ['宾利', 'bentley'],
  ['凯迪拉克', 'cadillac'], ['法拉第未来', 'faraday future'], ['道奇', 'dodge'],
  ['我的世界', 'minecraft'], ['矿车', 'minecart'], ['仰望', 'yangwang'],
  ['蔚来', 'nio'], ['布加迪', 'bugatti'], ['福特', 'ford'], ['马自达', 'mazda'],
  ['特斯拉', 'tesla'], ['日产', 'nissan'], ['大众', 'volkswagen'],
  ['阿波罗', 'apollo'], ['乐高', 'lego'], ['莱肯', 'lykan'],
  ['宾尼法利纳', 'pininfarina'], ['野马', 'mustang'], ['挑战者', 'challenger'],
  ['塞纳', 'senna'],
];
function normalizeCarSearch(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '');
}
function carSearchHaystack(car) {
  let text = `${car.name} ${car.en} ${car.id}`;
  for (const [cn, en] of CAR_SEARCH_ALIASES) {
    if (text.includes(cn)) text += ` ${en}`;
    if (normalizeCarSearch(text).includes(normalizeCarSearch(en))) text += ` ${cn}`;
  }
  return normalizeCarSearch(text);
}
function applyGarageCarSearch() {
  const query = normalizeCarSearch(S.garageCarQuery);
  dom.garageCarSearchClear?.classList.toggle('hidden', !S.garageCarQuery);
  const cards = [...dom.garageSubGrid.querySelectorAll('[data-cat="car"]')];
  let visible = 0;
  for (const card of cards) {
    const show = !query || (card.dataset.search || '').includes(query);
    card.classList.toggle('hidden', !show);
    if (show) visible++;
  }
  let empty = dom.garageSubGrid.querySelector('.garage-search-empty');
  if (query && visible === 0) {
    if (!empty) {
      empty = document.createElement('div');
      empty.className = 'garage-search-empty';
      dom.garageSubGrid.appendChild(empty);
    }
    empty.textContent = `没找到「${S.garageCarQuery.trim()}」，换个中文或英文名试试`;
    empty.classList.remove('hidden');
  } else if (empty) {
    empty.classList.add('hidden');
  }
  if (S.garageView === 'car') {
    const owned = CARS.filter((c) => store.inspectItem('car', c.id).owned).length;
    dom.garageSubCount.textContent = query
      ? `找到 ${visible} / ${cards.length} 辆`
      : `已解锁 ${owned} / ${cards.length}`;
  }
  return visible;
}

function renderGarageSub(catId) {
  const catMeta = GARAGE_CATEGORIES.find((c) => c.id === catId) || GARAGE_CATEGORIES[0];
  const activeCfg = S.previewConfig || store.equipped;
  const list = getCategoryList(catId, activeCfg.car);
  const ownedCount = list.filter((it) => store.inspectItem(catId, it.id, activeCfg.car).owned).length;

  dom.garageBack.textContent = '← 返回车库';
  dom.garageKicker.textContent = `GARAGE · ${catMeta.en}`;
  dom.garageTitle.textContent = catMeta.name;
  const activeCarMeta = CARS.find((c) => c.id === activeCfg.car);
  dom.garageSubHint.textContent = (catId === 'paint' || catId === 'flame')
    ? `${activeCarMeta ? activeCarMeta.name : ''} 专属 · ${catMeta.hint}` : catMeta.hint;
  dom.garageSubCount.textContent = catId === 'paint'
    ? `颜色免费 · 涂装已解锁 ${ownedCount} / ${list.length}`
    : `已解锁 ${ownedCount} / ${list.length}`;
  dom.garageHub.classList.add('hidden');
  dom.garageSub.classList.remove('hidden');
  dom.garageCarSearch?.classList.toggle('hidden', catId !== 'car');
  if (catId === 'car' && dom.garageCarSearchInput && dom.garageCarSearchInput.value !== S.garageCarQuery) {
    dom.garageCarSearchInput.value = S.garageCarQuery;
  }

  if (catId === 'car') {
    dom.garageSubGrid.innerHTML = list.map((c) => {
      const status = store.inspectItem('car', c.id);
      const equipped = store.equipped.car === c.id;
      const previewing = activeCfg.car === c.id && !equipped;
      const stateCls = equipped ? 'equipped' : status.owned ? '' : status.canUnlock ? 'unlockable' : 'locked';
      const buyBtn = status.canUnlock
        ? `<button type="button" class="item-buy-btn" data-buy-cat="car" data-buy-id="${c.id}">购买</button>`
        : '';
      const snap = carCardSnaps?.[c.id];
      const topSpeed = CAR_3D_MODELS[c.id]?.topSpeed;
      return `<div role="button" tabindex="0" class="garage-item-card car-card ${stateCls} ${previewing ? 'previewing' : ''}" data-cat="car" data-id="${c.id}" data-search="${carSearchHaystack(c)}">
        <div class="car-card-art rarity-${c.rarity} ${status.owned ? '' : 'has-blueprint'}">
          ${snap ? `<img class="car-card-img" src="${snap}" alt="${c.name}" loading="lazy" decoding="async">` : '<div class="car-card-img car-card-placeholder"></div>'}
          <span class="car-card-stars" title="${(RARITIES[c.rarity] || RARITIES.common).label}">${carCardStars(c.rarity)}</span>
          <span class="car-card-class class-${carCardClass(c)}">${carCardClass(c)}</span>
          ${topSpeed ? `<span class="car-card-rank"><em>RANK</em><strong>${topSpeed}</strong><small>km/h</small></span>` : ''}
          ${equipped ? '<span class="car-card-flag is-equipped">出战中</span>' : previewing ? '<span class="car-card-flag">预览中</span>' : ''}
          ${!status.owned ? `<span class="car-card-blueprint ${status.canUnlock ? 'is-ready' : ''}"><span class="bp-fill" style="width:${Math.min(100, Math.round(store.energy / Math.max(1, status.meta.cost) * 100))}%"></span><span class="bp-label">${status.canUnlock ? '🔓 蓝图集齐 · 可解锁' : `🔒 蓝图 ⚡${store.energy}/${status.meta.cost} EP`}</span></span>` : ''}
        </div>
        <div class="car-card-body">
          <div class="item-top">
            <span class="item-en">${c.en}</span>
            ${rarityBadge(c.rarity)}
          </div>
          <div class="item-title-row">
            <span class="item-name">${c.name}</span>
          </div>
          <div class="item-desc">${c.desc}</div>
        </div>
        <div class="item-footer">
          <span class="item-state">${formatLockLabel(status, equipped, '点击出战')}</span>
          <div class="item-footer-actions">${buyBtn}</div>
        </div>
      </div>`;
    }).join('');
  } else if (catId === 'flame' && !list.length) {
    dom.garageSubGrid.innerHTML = `<div class="garage-item-card locked"><div>
      <div class="item-top"><span class="item-en">NITRO FLAME</span></div>
      <div class="item-title-row"><span class="item-name">⚡ 纯电车无尾焰</span></div>
      <div class="item-desc">${activeCarMeta ? activeCarMeta.name : ''} 是纯电驱动，没有排气尾焰；氮气加速时只有电光辉光。</div>
    </div></div>`;
  } else {
    dom.garageSubGrid.innerHTML = (catId === 'paint' ? renderPaletteCard(activeCfg.car) : '') + list.map((p) => {
      const status = store.inspectItem(catId, p.id, activeCfg.car);
      const equipped = store.carCustomOf(activeCfg.car)[catId] === p.id;
      const previewing = activeCfg[catId] === p.id && !equipped;
      const stateCls = equipped ? 'equipped' : status.owned ? '' : status.canUnlock ? 'unlockable' : 'locked';
      const miniIcon = renderPartMiniIcon(catId, p);
      const buyBtn = status.canUnlock
        ? `<button type="button" class="item-buy-btn" data-buy-cat="${catId}" data-buy-id="${p.id}">购买</button>`
        : '';
      return `<div role="button" tabindex="0" class="garage-item-card ${stateCls} ${previewing ? 'previewing' : ''}" data-cat="${catId}" data-id="${p.id}">
        <div>
          <div class="item-top">
            <span class="item-en">${catMeta.en}</span>
            ${rarityBadge(p.rarity)}
          </div>
          <div class="item-title-row">
            ${miniIcon}
            <span class="item-name">${p.name}</span>
          </div>
        </div>
        <div class="item-footer">
          <span class="item-state">${formatLockLabel(status, equipped, '装车')}</span>
          ${buyBtn}
        </div>
      </div>`;
    }).join('');
  }

  dom.garageSubGrid.querySelectorAll('[data-cat]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('.item-buy-btn')) return;
      handleGarageItemAction(el.dataset.cat, el.dataset.id);
    });
    el.addEventListener('keydown', (e) => {
      if (e.target instanceof Element && e.target.closest('.item-buy-btn')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleGarageItemAction(el.dataset.cat, el.dataset.id);
      }
    });
  });

  if (catId === 'car') applyGarageCarSearch();
  if (catId === 'paint') bindPaletteControls(activeCfg.car);
  dom.garageSubGrid.querySelectorAll('[data-buy-cat]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleGarageBuyAction(btn.dataset.buyCat, btn.dataset.buyId);
    });
  });
}

function renderGarage() {
  dom.garageEnergy.textContent = store.energy.toLocaleString('en-US');
  dom.garageMilestone.textContent = store.clearedCount;

  if (S.garageView === 'showroom3d') {
    disposeCar3DDisplay();
    enterShowroom3D();
    return;
  }

  leaveShowroom3D();
  if (S.garageView === 'hub' || S.garageView === 'car') ensureCarCardSnaps();
  dom.garageStage.classList.remove('hidden');
  syncCar3DDisplay();
  renderGarageStageInfo();

  if (S.garageView === 'hub') {
    renderGarageHub();
  } else {
    renderGarageSub(S.garageView);
  }
}

/* ------------------------------------------------------------------ */

init();
