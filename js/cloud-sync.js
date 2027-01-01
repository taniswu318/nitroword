/**
 * cloud-sync.js — GitHub Secret Gist 多设备云端存档管理器
 *
 * 架构约定：
 *   1. 全家共用同一个 GitHub 私有（Secret）Gist
 *   2. 每台设备独占一个独立文件：`nitroword-dev-<deviceId>.json`
 *   3. PATCH /gists/:id 仅更新指定文件，不会影响其他设备的存档文件
 *   4. 支持配对链接 `#nw-sync=<base64url>` 一键在 iPad / 安卓平板绑定或恢复
 */

import { migrateProfile } from './store.js?v=36';

const CONFIG_KEY = 'nitroword.v1.cloudConfig';
const FILE_PREFIX = 'nitroword-dev-';
const FILE_SUFFIX = '.json';
const GIST_DESCRIPTION = 'NitroWord · 极速词力 多设备云端存档';
const ENVELOPE_FORMAT = 'nitroword-cloud-save';
const ENVELOPE_VERSION = 1;
const PAIRING_HASH_PREFIX = '#nw-sync=';
const API_BASE = 'https://api.github.com';
const DEBOUNCE_MS = 2500;
const FAST_DEBOUNCE_MS = 300;
const VISIBLE_SYNC_THROTTLE_MS = 15000;
const KEEPALIVE_MAX_BYTES = 50 * 1024;

function randomId(len = 4) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function sanitizeDeviceId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned || `dev-${randomId(4)}`;
}

export function normalizeDeviceLabel(label) {
  return String(label || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function deviceProgressScore(dev) {
  const s = (dev && dev.summary) || {};
  return (
    (Number(s.clearedCount) || 0) * 10000
    + (Number(s.unlockedCarsCount) > 1 ? (Number(s.unlockedCarsCount) - 1) * 500 : 0)
    + (Number(s.knownWordCount) || 0) * 100
    + (Number(s.energy) || 0)
  );
}

function sortCandidatesByProgress(list) {
  return list.slice().sort((a, b) => {
    const diff = deviceProgressScore(b) - deviceProgressScore(a);
    if (diff !== 0) return diff;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

export function detectDeviceDefaults(nav = globalThis.navigator) {
  const ua = (nav && nav.userAgent) || '';
  const maxTouch = (nav && Number(nav.maxTouchPoints)) || 0;
  const screenW = (globalThis.screen && Math.min(globalThis.screen.width || 0, globalThis.screen.height || 0)) || 0;
  const innerW = (globalThis.innerWidth || 0);

  let prefix = 'dev';
  let label = '我的设备';
  let platform = '设备';

  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1)) {
    prefix = 'ipad';
    label = 'iPad';
    platform = 'iPad';
  } else if (/iPhone|iPod/i.test(ua)) {
    prefix = 'iphone';
    label = 'iPhone';
    platform = 'iPhone';
  } else if (/Android/i.test(ua)) {
    const isTablet = /tablet|pad/i.test(ua) || !/Mobile/i.test(ua) || screenW >= 600 || innerW >= 700;
    prefix = 'android';
    label = isTablet ? '安卓平板' : '安卓设备';
    platform = isTablet ? '安卓平板' : '安卓手机';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    prefix = 'mac';
    label = 'Mac 电脑';
    platform = 'Mac';
  } else if (/Windows/i.test(ua)) {
    prefix = 'win';
    label = 'Windows 电脑';
    platform = 'Windows';
  }

  return {
    deviceId: `${prefix}-${randomId(4)}`,
    deviceLabel: label,
    platform,
  };
}

export function buildDeviceFilename(deviceId) {
  return `${FILE_PREFIX}${sanitizeDeviceId(deviceId)}${FILE_SUFFIX}`;
}

export function parseDeviceFilename(filename) {
  if (typeof filename !== 'string') return null;
  if (!filename.startsWith(FILE_PREFIX) || !filename.endsWith(FILE_SUFFIX)) return null;
  const id = filename.slice(FILE_PREFIX.length, filename.length - FILE_SUFFIX.length);
  return id ? id : null;
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str) {
  const normalized = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

export function encodePairingPayload(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodePairingPayload(str) {
  try {
    const bytes = base64UrlToBytes(str);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.token !== 'string' || !parsed.token.trim()) return null;
    return {
      token: parsed.token.trim(),
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId.trim() : '',
      deviceId: typeof parsed.deviceId === 'string' && parsed.deviceId.trim()
        ? sanitizeDeviceId(parsed.deviceId)
        : '',
      deviceLabel: typeof parsed.deviceLabel === 'string' ? parsed.deviceLabel.trim().slice(0, 24) : '',
    };
  } catch {
    return null;
  }
}

export function mergeProfiles(localRaw, remoteRaw) {
  const local = migrateProfile(localRaw);
  const remote = migrateProfile(remoteRaw);
  const localNewer = (local.updatedAt || 0) >= (remote.updatedAt || 0);
  const preferred = localNewer ? local : remote;

  const knownWords = Array.from(new Set([...(local.knownWords || []), ...(remote.knownWords || [])]));
  const clearedStages = Array.from(new Set([...(local.clearedStages || []), ...(remote.clearedStages || [])])).sort((a, b) => a - b);
  const unlockedCars = Array.from(new Set([...(local.unlockedCars || []), ...(remote.unlockedCars || [])]));

  const unlockedParts = {};
  for (const cat of ['paint', 'spoiler', 'wheels', 'flame']) {
    unlockedParts[cat] = Array.from(new Set([
      ...((local.unlockedParts && local.unlockedParts[cat]) || []),
      ...((remote.unlockedParts && remote.unlockedParts[cat]) || []),
    ]));
  }

  // 每车涂装/尾焰：解锁取并集，装备取较新存档
  const carCustom = {};
  for (const carId of new Set([...Object.keys(local.carCustom || {}), ...Object.keys(remote.carCustom || {})])) {
    const a = (local.carCustom || {})[carId] || {};
    const b = (remote.carCustom || {})[carId] || {};
    const pref = localNewer ? a : b;
    carCustom[carId] = {
      paint: pref.paint || 'factory',
      flame: pref.flame || 'blue',
      paints: Array.from(new Set(['factory', ...(a.paints || []), ...(b.paints || [])])),
      flames: Array.from(new Set(['blue', ...(a.flames || []), ...(b.flames || [])])),
    };
  }

  const stageStars = {};
  const allStageKeys = new Set([
    ...Object.keys(local.stageStars || {}),
    ...Object.keys(remote.stageStars || {}),
  ]);
  for (const key of allStageKeys) {
    const a = Number((local.stageStars || {})[key]) || 0;
    const b = Number((remote.stageStars || {})[key]) || 0;
    const maxStar = Math.max(a, b);
    if (maxStar > 0) stageStars[key] = maxStar;
  }

  const wrongMap = new Map();
  for (const entry of [...(remote.wrongPool || []), ...(local.wrongPool || [])]) {
    if (!entry || typeof entry.id !== 'string') continue;
    const prev = wrongMap.get(entry.id);
    if (!prev) {
      wrongMap.set(entry.id, {
        id: entry.id,
        dueAt: Number(entry.dueAt) || 0,
        misses: Number(entry.misses) || 1,
      });
    } else {
      prev.dueAt = Math.max(prev.dueAt, Number(entry.dueAt) || 0);
      prev.misses = Math.max(prev.misses, Number(entry.misses) || 1);
    }
  }

  return migrateProfile({
    ...preferred,
    bestVocab: Math.max(local.bestVocab || 0, remote.bestVocab || 0),
    bestHP: Math.max(local.bestHP || 100, remote.bestHP || 100),
    bestScore: Math.max(local.bestScore || 0, remote.bestScore || 0),
    totalQuestions: Math.max(local.totalQuestions || 0, remote.totalQuestions || 0),
    knownWords,
    clearedStages,
    stageStars,
    unlockedCars,
    unlockedParts,
    carCustom,
    energy: preferred.energy,
    equipped: preferred.equipped,
    settings: preferred.settings,
    wrongPool: Array.from(wrongMap.values()),
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0, Date.now()),
  });
}

function translateHttpError(status) {
  if (status === 401) return 'Token 无效或已过期，请检查 GitHub Token';
  if (status === 403) return 'Token 缺少 gist 权限或触发 API 限流，请稍后重试';
  if (status === 404) return '找不到对应 Gist，请检查 Gist ID 或留空自动匹配';
  if (status === 422) return 'Gist 请求参数无效，请检查设备配置';
  return `GitHub 云端响应异常（HTTP ${status}）`;
}

function loadConfigFromStorage() {
  const defaults = detectDeviceDefaults();
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) {
      return {
        token: '',
        gistId: '',
        deviceId: defaults.deviceId,
        deviceLabel: defaults.deviceLabel,
        platform: defaults.platform,
        autoSync: true,
        slotBound: true,
        lastSyncAt: 0,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId.trim() : '',
      deviceId: typeof parsed.deviceId === 'string' && parsed.deviceId.trim()
        ? sanitizeDeviceId(parsed.deviceId)
        : defaults.deviceId,
      deviceLabel: typeof parsed.deviceLabel === 'string' && parsed.deviceLabel.trim()
        ? parsed.deviceLabel.trim().slice(0, 24)
        : defaults.deviceLabel,
      platform: typeof parsed.platform === 'string' && parsed.platform.trim()
        ? parsed.platform.trim()
        : defaults.platform,
      autoSync: parsed.autoSync !== false,
      slotBound: parsed.slotBound !== false,
      lastSyncAt: Number(parsed.lastSyncAt) || 0,
    };
  } catch {
    return {
      token: '',
      gistId: '',
      deviceId: defaults.deviceId,
      deviceLabel: defaults.deviceLabel,
      platform: defaults.platform,
      autoSync: true,
      slotBound: true,
      lastSyncAt: 0,
    };
  }
}

export class CloudSyncManager {
  constructor(store) {
    this.store = store;
    this.config = loadConfigFromStorage();
    this.status = this.isConfigured ? 'idle' : 'off'; // off | idle | syncing | ok | pending | error
    this.statusMessage = this.isConfigured ? '已绑定云端存档' : '未开启云端同步';
    this.lastError = '';
    this.dirty = false;
    this.pendingReset = false;
    this.pendingSlotChoice = null;
    this.remoteDevices = [];
    this.onProfileApplied = null;

    this._listeners = new Set();
    this._debounceTimer = null;
    this._queue = Promise.resolve();
    this._lastVisiblePullAt = 0;
    this._lifecycleBound = false;

    this._unsubscribeStore = this.store.onSave((data, meta) => {
      this._handleLocalSave(data, meta);
    });
  }

  get isConfigured() {
    return Boolean(this.config.token && this.config.gistId);
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const listener of this._listeners) {
      try {
        listener(snap);
      } catch (err) {
        console.warn('[CloudSync] listener 异常：', err);
      }
    }
  }

  getSnapshot() {
    return {
      configured: this.isConfigured,
      status: this.status,
      statusMessage: this.statusMessage,
      lastError: this.lastError,
      dirty: this.dirty,
      config: {
        gistId: this.config.gistId,
        hasToken: Boolean(this.config.token),
        deviceId: this.config.deviceId,
        deviceLabel: this.config.deviceLabel,
        platform: this.config.platform,
        autoSync: this.config.autoSync,
        slotBound: this.config.slotBound !== false,
        lastSyncAt: this.config.lastSyncAt,
      },
      pendingSlotChoice: this.pendingSlotChoice,
      remoteDevices: this.remoteDevices.slice(),
    };
  }

  _saveConfig() {
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(this.config));
    } catch (err) {
      console.warn('[CloudSync] 配置保存失败：', err);
    }
  }

  _setStatus(status, message, error = '') {
    this.status = status;
    this.statusMessage = message;
    this.lastError = error;
    this._emit();
  }

  _enqueue(task) {
    const next = this._queue.then(task, task);
    this._queue = next.catch(() => {});
    return next;
  }

  _buildHeaders(token, hasJsonBody = false) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${token}`,
    };
    if (hasJsonBody) headers['Content-Type'] = 'application/json';
    return headers;
  }

  async _githubFetch(path, { method = 'GET', token = this.config.token, body = null, keepalive = false } = {}) {
    const hasBody = body !== null && (method === 'POST' || method === 'PATCH');
    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        method,
        cache: 'no-store',
        keepalive,
        headers: this._buildHeaders(token, hasBody),
        body: hasBody ? body : undefined,
      });
    } catch {
      const err = new Error('网络异常，进度已安全保存在本地');
      err.code = 'network';
      throw err;
    }

    if (!res.ok) {
      const err = new Error(translateHttpError(res.status));
      err.status = res.status;
      throw err;
    }

    if (res.status === 204) return null;
    return res.json();
  }

  _buildEnvelope(profile = this.store.exportProfile()) {
    const ts = profile.updatedAt > 0 ? profile.updatedAt : Date.now();
    profile.updatedAt = ts;
    return {
      format: ENVELOPE_FORMAT,
      version: ENVELOPE_VERSION,
      deviceId: this.config.deviceId,
      deviceLabel: this.config.deviceLabel || this.config.platform || '我的设备',
      platform: this.config.platform || '设备',
      updatedAt: ts,
      profile,
    };
  }

  async _parseGistDevices(gist) {
    const files = (gist && gist.files && typeof gist.files === 'object') ? gist.files : {};
    const entries = [];

    for (const [filename, fileObj] of Object.entries(files)) {
      const parsedId = parseDeviceFilename(filename);
      if (!parsedId || !fileObj) continue;

      let content = fileObj.content;
      if (fileObj.truncated && fileObj.raw_url) {
        try {
          const rawRes = await fetch(fileObj.raw_url, { cache: 'no-store' });
          if (rawRes.ok) content = await rawRes.text();
        } catch {
          // 跳过拉取失败的截断文件，避免阻断其他设备
        }
      }
      if (typeof content !== 'string' || !content.trim()) continue;

      try {
        const json = JSON.parse(content);
        const isEnvelope = json && json.format === ENVELOPE_FORMAT && json.profile && typeof json.profile === 'object';
        const profile = migrateProfile(isEnvelope ? json.profile : json);
        const deviceId = isEnvelope && json.deviceId ? sanitizeDeviceId(json.deviceId) : parsedId;
        const deviceLabel = isEnvelope && json.deviceLabel
          ? String(json.deviceLabel).trim().slice(0, 24)
          : deviceId;
        const platform = isEnvelope && json.platform ? String(json.platform).trim() : '设备';
        const updatedAt = isEnvelope
          ? Math.max(Number(json.updatedAt) || 0, profile.updatedAt || 0)
          : (profile.updatedAt || 0);
        if (!profile.updatedAt && updatedAt > 0) profile.updatedAt = updatedAt;

        entries.push({
          filename,
          deviceId,
          deviceLabel,
          platform,
          updatedAt,
          profile,
          summary: {
            clearedCount: (profile.clearedStages || []).length,
            knownWordCount: (profile.knownWords || []).length,
            bestVocab: profile.bestVocab || 0,
            energy: profile.energy || 0,
            unlockedCarsCount: (profile.unlockedCars || []).length,
          },
        });
      } catch {
        // 忽略损坏文件
      }
    }

    entries.sort((a, b) => {
      if (a.deviceId === this.config.deviceId && b.deviceId !== this.config.deviceId) return -1;
      if (b.deviceId === this.config.deviceId && a.deviceId !== this.config.deviceId) return 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    return entries;
  }

  async _fetchGist(gistId = this.config.gistId, token = this.config.token) {
    return this._githubFetch(`/gists/${encodeURIComponent(gistId)}`, { method: 'GET', token });
  }

  async _discoverExistingGist(token) {
    const gists = await this._githubFetch('/gists?per_page=30', { method: 'GET', token });
    if (!Array.isArray(gists)) return null;
    for (const gist of gists) {
      if (!gist || !gist.id) continue;
      const fileNames = gist.files ? Object.keys(gist.files) : [];
      const hasDeviceFile = fileNames.some((name) => Boolean(parseDeviceFilename(name)));
      if (hasDeviceFile || gist.description === GIST_DESCRIPTION) {
        return gist;
      }
    }
    return null;
  }

  async _createSecretGist(token) {
    const filename = buildDeviceFilename(this.config.deviceId);
    const envelope = this._buildEnvelope();
    const payload = JSON.stringify({
      description: GIST_DESCRIPTION,
      public: false,
      files: {
        [filename]: {
          content: JSON.stringify(envelope, null, 2),
        },
      },
    });
    return this._githubFetch('/gists', { method: 'POST', token, body: payload });
  }

  async _pushCurrentFile({ keepalive = false, token = this.config.token, gistId = this.config.gistId } = {}) {
    const filename = buildDeviceFilename(this.config.deviceId);
    const envelope = this._buildEnvelope();
    const body = JSON.stringify({
      files: {
        [filename]: {
          content: JSON.stringify(envelope, null, 2),
        },
      },
    });
    const useKeepalive = keepalive && body.length < KEEPALIVE_MAX_BYTES;
    const updatedGist = await this._githubFetch(`/gists/${encodeURIComponent(gistId)}`, {
      method: 'PATCH',
      token,
      body,
      keepalive: useKeepalive,
    });
    if (updatedGist && updatedGist.files) {
      this.remoteDevices = await this._parseGistDevices(updatedGist);
    }
    this.dirty = false;
    this.pendingReset = false;
    this.config.lastSyncAt = Date.now();
    this._saveConfig();
    return envelope;
  }

  _handleLocalSave(_data, meta = {}) {
    this.dirty = true;
    if (meta.reason === 'reset') {
      this.pendingReset = true;
    }
    if (!this.isConfigured || !this.config.autoSync || this.config.slotBound === false) {
      if (this.isConfigured) {
        this._setStatus('pending', this.config.slotBound === false ? '请先选择要绑定的设备存档' : '有未同步变更');
      }
      return;
    }

    this._setStatus('pending', '等待自动上传…');
    if (this._debounceTimer) clearTimeout(this._debounceTimer);
    const delay = (meta.reason === 'reset' || meta.reason === 'import') ? FAST_DEBOUNCE_MS : DEBOUNCE_MS;
    this._debounceTimer = setTimeout(() => {
      this._debounceTimer = null;
      this.syncNow();
    }, delay);
  }

  _applyRemoteProfile(profile) {
    this.store.importProfile(profile, { silent: true, preserveUpdatedAt: true, reason: 'cloud-pull' });
    this.dirty = false;
    this.pendingReset = false;
    if (typeof this.onProfileApplied === 'function') {
      this.onProfileApplied(this.store.data);
    }
  }

  async connect({ token, gistId = '', deviceLabel, deviceId } = {}) {
    return this._enqueue(async () => {
      const cleanToken = String(token || '').trim();
      if (!cleanToken) {
        const msg = '请先输入 GitHub Token';
        this._setStatus(this.isConfigured ? 'error' : 'off', msg, msg);
        return { ok: false, error: msg };
      }

      if (deviceId && String(deviceId).trim()) {
        this.config.deviceId = sanitizeDeviceId(deviceId);
      }
      if (typeof deviceLabel === 'string' && deviceLabel.trim()) {
        this.config.deviceLabel = deviceLabel.trim().slice(0, 24);
      }

      let cleanGistId = String(gistId || '').trim();
      let created = false;
      this._setStatus('syncing', '正在连接 GitHub Gist…');

      try {
        let gist = null;
        if (cleanGistId) {
          gist = await this._fetchGist(cleanGistId, cleanToken);
        } else {
          const found = await this._discoverExistingGist(cleanToken);
          if (found) {
            cleanGistId = found.id;
            gist = await this._fetchGist(cleanGistId, cleanToken);
          } else {
            gist = await this._createSecretGist(cleanToken);
            cleanGistId = gist.id;
            created = true;
          }
        }

        this.config.token = cleanToken;
        this.config.gistId = cleanGistId;
        this.config.autoSync = true;
        this._saveConfig();

        this.remoteDevices = await this._parseGistDevices(gist);
        let action = created ? 'created' : 'connected';

        if (created) {
          this.config.slotBound = true;
          this.pendingSlotChoice = null;
          this.dirty = false;
          this.pendingReset = false;
          this.config.lastSyncAt = Date.now();
          this._saveConfig();
          this._setStatus('ok', '已新建私有云存档并上传本机进度');
        } else {
          const exactId = this.remoteDevices.find((d) => d.deviceId === this.config.deviceId);
          const normLabel = normalizeDeviceLabel(this.config.deviceLabel);
          const sameLabelMatches = sortCandidatesByProgress(
            this.remoteDevices.filter((d) => d.deviceId !== this.config.deviceId && normalizeDeviceLabel(d.deviceLabel) === normLabel),
          );
          const samePlatformMatches = sortCandidatesByProgress(
            this.remoteDevices.filter((d) => d.deviceId !== this.config.deviceId && d.platform && this.config.platform && d.platform === this.config.platform),
          );
          const localHasProgress = this.store.hasMeaningfulProgress();

          if (exactId) {
            this.config.slotBound = true;
            this.pendingSlotChoice = null;
            this._saveConfig();
            if (!localHasProgress && (exactId.updatedAt || 0) > 0) {
              this._applyRemoteProfile(exactId.profile);
              this.config.lastSyncAt = Date.now();
              this._saveConfig();
              action = 'pulled';
              this._setStatus('ok', `已恢复【${exactId.deviceLabel}】的云端存档`);
            } else {
              action = await this._reconcileWithGist(gist);
            }
          } else if (sameLabelMatches.length > 0 && !localHasProgress) {
            const best = sameLabelMatches[0];
            this.config.deviceId = best.deviceId;
            this.config.deviceLabel = best.deviceLabel;
            if (best.platform) this.config.platform = best.platform;
            this.config.slotBound = true;
            this.pendingSlotChoice = null;
            this.config.lastSyncAt = Date.now();
            this._saveConfig();
            this._applyRemoteProfile(best.profile);
            this._sortRemoteDevices();
            action = 'matched-existing';
            this._setStatus('ok', `已自动关联同名存档【${best.deviceLabel}】并恢复进度`);
            return {
              ok: true,
              gistId: cleanGistId,
              created: false,
              action,
              matchedDevice: best,
              remoteDevices: this.remoteDevices.slice(),
            };
          } else if (sameLabelMatches.length > 0 && localHasProgress) {
            this.config.slotBound = false;
            this._saveConfig();
            this.pendingSlotChoice = {
              reason: 'name-conflict',
              conflictDevice: sameLabelMatches[0],
              candidates: sameLabelMatches,
            };
            action = 'choose-slot';
            this._setStatus('pending', `云端已存在同名存档【${sameLabelMatches[0].deviceLabel}】，请选择合并或改名新建`);
            return {
              ok: true,
              gistId: cleanGistId,
              created: false,
              action,
              choice: this.pendingSlotChoice,
              remoteDevices: this.remoteDevices.slice(),
            };
          } else if (!localHasProgress && samePlatformMatches.length > 0) {
            this.config.slotBound = false;
            this._saveConfig();
            this.pendingSlotChoice = {
              reason: 'same-platform',
              candidates: samePlatformMatches,
            };
            action = 'choose-slot';
            this._setStatus('pending', '发现云端已有同类型设备存档，请选择绑定或新建独立存档');
            return {
              ok: true,
              gistId: cleanGistId,
              created: false,
              action,
              choice: this.pendingSlotChoice,
              remoteDevices: this.remoteDevices.slice(),
            };
          } else {
            this.config.slotBound = true;
            this.pendingSlotChoice = null;
            this._saveConfig();
            action = await this._reconcileWithGist(gist);
          }
        }

        return {
          ok: true,
          gistId: cleanGistId,
          created,
          action,
          remoteDevices: this.remoteDevices.slice(),
        };
      } catch (err) {
        const msg = err && err.message ? err.message : '连接失败，请重试';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async _reconcileWithGist(gist, { forceDirection } = {}) {
    this.remoteDevices = await this._parseGistDevices(gist);
    const remoteEntry = this.remoteDevices.find((d) => d.deviceId === this.config.deviceId);
    const localUpdatedAt = this.store.data.updatedAt || 0;
    const remoteUpdatedAt = remoteEntry ? (remoteEntry.updatedAt || 0) : 0;
    const localHasProgress = this.store.hasMeaningfulProgress();

    if (forceDirection === 'push' || !remoteEntry || this.pendingReset) {
      await this._pushCurrentFile();
      this._setStatus('ok', remoteEntry ? '已上传本机最新进度' : '已为本机创建独立云端存档');
      return 'pushed';
    }

    if (forceDirection === 'pull' || (!localHasProgress && remoteUpdatedAt > 0)) {
      this._applyRemoteProfile(remoteEntry.profile);
      this.config.lastSyncAt = Date.now();
      this._saveConfig();
      this._setStatus('ok', '已拉取本机云端最新存档');
      return 'pulled';
    }

    if (remoteUpdatedAt > localUpdatedAt) {
      if (this.dirty) {
        const merged = mergeProfiles(this.store.data, remoteEntry.profile);
        this.store.importProfile(merged, { silent: true, preserveUpdatedAt: true, reason: 'cloud-merge' });
        await this._pushCurrentFile();
        if (typeof this.onProfileApplied === 'function') {
          this.onProfileApplied(this.store.data);
        }
        this._setStatus('ok', '已智能合并双端变更并同步');
        return 'merged';
      }
      this._applyRemoteProfile(remoteEntry.profile);
      this.config.lastSyncAt = Date.now();
      this._saveConfig();
      this._setStatus('ok', '已自动同步云端较新存档');
      return 'pulled';
    }

    if (localUpdatedAt > remoteUpdatedAt || this.dirty) {
      await this._pushCurrentFile();
      this._setStatus('ok', '已同步至云端');
      return 'pushed';
    }

    this.config.lastSyncAt = Date.now();
    this._saveConfig();
    this._setStatus('ok', '云端已是最新');
    return 'noop';
  }

  _sortRemoteDevices() {
    this.remoteDevices.sort((a, b) => {
      if (a.deviceId === this.config.deviceId && b.deviceId !== this.config.deviceId) return -1;
      if (b.deviceId === this.config.deviceId && a.deviceId !== this.config.deviceId) return 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  async syncNow({ forceDirection } = {}) {
    if (!this.isConfigured) {
      return { ok: false, error: '尚未连接 GitHub Gist' };
    }
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
    }
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在同步云端存档…');
      try {
        const gist = await this._fetchGist();
        if (this.config.slotBound === false) {
          this.remoteDevices = await this._parseGistDevices(gist);
          this._setStatus('pending', '请先选择要绑定的设备存档，或确认新建独立存档');
          return {
            ok: true,
            action: 'choose-slot',
            remoteDevices: this.remoteDevices.slice(),
          };
        }
        const action = await this._reconcileWithGist(gist, { forceDirection });
        return {
          ok: true,
          action,
          remoteDevices: this.remoteDevices.slice(),
        };
      } catch (err) {
        const msg = err && err.message ? err.message : '同步失败，进度已保存在本地';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async refreshDevices() {
    if (!this.isConfigured) return { ok: false, error: '尚未连接 GitHub Gist' };
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在读取设备存档列表…');
      try {
        const gist = await this._fetchGist();
        this.remoteDevices = await this._parseGistDevices(gist);
        this._setStatus('ok', `已加载 ${this.remoteDevices.length} 个设备存档`);
        return { ok: true, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '获取列表失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async switchDeviceSlot(targetDeviceId) {
    if (!this.isConfigured) return { ok: false, error: '尚未连接 GitHub Gist' };
    const cleanId = sanitizeDeviceId(targetDeviceId);
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在切换设备存档…');
      try {
        const gist = await this._fetchGist();
        this.remoteDevices = await this._parseGistDevices(gist);
        const target = this.remoteDevices.find((d) => d.deviceId === cleanId);
        if (!target) {
          const msg = '未在云端找到该设备存档';
          this._setStatus('error', msg, msg);
          return { ok: false, error: msg };
        }
        this.config.deviceId = target.deviceId;
        this.config.deviceLabel = target.deviceLabel;
        if (target.platform) this.config.platform = target.platform;
        this.config.slotBound = true;
        this.pendingSlotChoice = null;
        this.config.lastSyncAt = Date.now();
        this._saveConfig();
        this._applyRemoteProfile(target.profile);
        this._sortRemoteDevices();
        this._setStatus('ok', `已切换为【${target.deviceLabel}】`);
        return { ok: true, device: target, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '切换失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async copyFromDeviceSlot(sourceDeviceId) {
    if (!this.isConfigured) return { ok: false, error: '尚未连接 GitHub Gist' };
    const cleanId = sanitizeDeviceId(sourceDeviceId);
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在复制进度到本机…');
      try {
        const gist = await this._fetchGist();
        this.remoteDevices = await this._parseGistDevices(gist);
        const source = this.remoteDevices.find((d) => d.deviceId === cleanId);
        if (!source) {
          const msg = '未在云端找到源设备存档';
          this._setStatus('error', msg, msg);
          return { ok: false, error: msg };
        }
        this.store.importProfile(source.profile, {
          silent: true,
          preserveUpdatedAt: false,
          reason: 'cloud-copy',
        });
        await this._pushCurrentFile();
        if (typeof this.onProfileApplied === 'function') {
          this.onProfileApplied(this.store.data);
        }
        this._setStatus('ok', `已从【${source.deviceLabel}】复制进度到本机`);
        return { ok: true, source, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '复制失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async mergeIntoDeviceSlot(targetDeviceId) {
    if (!this.isConfigured) return { ok: false, error: '尚未连接 GitHub Gist' };
    const cleanId = sanitizeDeviceId(targetDeviceId);
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在合并到已有设备存档…');
      try {
        const gist = await this._fetchGist();
        this.remoteDevices = await this._parseGistDevices(gist);
        const target = this.remoteDevices.find((d) => d.deviceId === cleanId);
        if (!target) {
          const msg = '未在云端找到目标设备存档';
          this._setStatus('error', msg, msg);
          return { ok: false, error: msg };
        }
        const merged = mergeProfiles(this.store.data, target.profile);
        this.config.deviceId = target.deviceId;
        this.config.deviceLabel = target.deviceLabel;
        if (target.platform) this.config.platform = target.platform;
        this.config.slotBound = true;
        this.pendingSlotChoice = null;
        this._saveConfig();
        this.store.importProfile(merged, {
          silent: true,
          preserveUpdatedAt: true,
          reason: 'cloud-merge',
        });
        await this._pushCurrentFile();
        this._sortRemoteDevices();
        if (typeof this.onProfileApplied === 'function') {
          this.onProfileApplied(this.store.data);
        }
        this._setStatus('ok', `已合并并绑定到【${target.deviceLabel}】`);
        return { ok: true, device: target, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '合并失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async confirmNewDeviceSlot(customLabel) {
    if (!this.isConfigured) return { ok: false, error: '尚未连接 GitHub Gist' };
    const cleaned = String(customLabel !== undefined ? customLabel : (this.config.deviceLabel || '')).trim().slice(0, 24);
    if (!cleaned) {
      return { ok: false, error: '设备名称不能为空' };
    }
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在创建独立设备存档…');
      try {
        const gist = await this._fetchGist();
        this.remoteDevices = await this._parseGistDevices(gist);
        const norm = normalizeDeviceLabel(cleaned);
        const dup = this.remoteDevices.find((d) => d.deviceId !== this.config.deviceId && normalizeDeviceLabel(d.deviceLabel) === norm);
        if (dup) {
          const msg = `云端已存在名为【${cleaned}】的设备存档，请换一个名称（例如 ${cleaned} 2）后再新建`;
          this._setStatus('pending', msg, msg);
          return { ok: false, duplicate: true, error: msg };
        }
        this.config.deviceLabel = cleaned;
        this.config.slotBound = true;
        this.pendingSlotChoice = null;
        this._saveConfig();
        await this._pushCurrentFile();
        this._sortRemoteDevices();
        this._setStatus('ok', `已创建独立设备存档【${cleaned}】`);
        return { ok: true, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '创建独立存档失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async renameDevice(newLabel) {
    const cleaned = String(newLabel || '').trim().slice(0, 24);
    if (!cleaned) return { ok: false, error: '设备名不能为空' };
    if (!this.isConfigured) {
      this.config.deviceLabel = cleaned;
      this._saveConfig();
      this._emit();
      return { ok: true, deviceLabel: cleaned };
    }
    const norm = normalizeDeviceLabel(cleaned);
    if (this.config.slotBound === false) {
      const dupLocal = this.remoteDevices.find((d) => d.deviceId !== this.config.deviceId && normalizeDeviceLabel(d.deviceLabel) === norm);
      if (dupLocal) {
        return { ok: false, duplicate: true, error: `云端已存在名为【${cleaned}】的设备存档，请换一个名称或直接切换到该设备槽` };
      }
      this.config.deviceLabel = cleaned;
      this._saveConfig();
      this._emit();
      return { ok: true, deviceLabel: cleaned };
    }
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在更新设备名称…');
      try {
        const gist = await this._fetchGist();
        this.remoteDevices = await this._parseGistDevices(gist);
        const dup = this.remoteDevices.find((d) => d.deviceId !== this.config.deviceId && normalizeDeviceLabel(d.deviceLabel) === norm);
        if (dup) {
          const msg = `云端已存在名为【${cleaned}】的设备存档，请换一个名称或直接切换到该设备槽`;
          this._setStatus('error', msg, msg);
          return { ok: false, duplicate: true, error: msg };
        }
        this.config.deviceLabel = cleaned;
        this._saveConfig();
        await this._pushCurrentFile();
        this._setStatus('ok', `已更新设备名为【${cleaned}】`);
        return { ok: true, deviceLabel: cleaned, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '设备名同步失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  async deleteDeviceSlot(targetDeviceId) {
    if (!this.isConfigured) return { ok: false, error: '尚未连接 GitHub Gist' };
    const cleanId = sanitizeDeviceId(targetDeviceId);
    if (cleanId === this.config.deviceId) {
      return { ok: false, error: '不能删除当前正在使用的设备存档' };
    }
    return this._enqueue(async () => {
      this._setStatus('syncing', '正在删除云端设备存档…');
      try {
        const gist = await this._fetchGist();
        const currentDevices = await this._parseGistDevices(gist);
        if (currentDevices.length <= 1) {
          const msg = '至少需保留 1 个设备存档，无法删除最后一个文件';
          this._setStatus('error', msg, msg);
          return { ok: false, error: msg };
        }
        const target = currentDevices.find((d) => d.deviceId === cleanId);
        if (!target) {
          this.remoteDevices = currentDevices;
          this._setStatus('ok', '该设备存档已不存在');
          return { ok: true, remoteDevices: this.remoteDevices.slice() };
        }
        const body = JSON.stringify({
          files: {
            [target.filename]: null,
          },
        });
        const updatedGist = await this._githubFetch(`/gists/${encodeURIComponent(this.config.gistId)}`, {
          method: 'PATCH',
          body,
        });
        this.remoteDevices = await this._parseGistDevices(updatedGist);
        this._setStatus('ok', `已删除【${target.deviceLabel}】的云端存档`);
        return { ok: true, remoteDevices: this.remoteDevices.slice() };
      } catch (err) {
        const msg = err && err.message ? err.message : '删除失败';
        this._setStatus('error', msg, msg);
        return { ok: false, error: msg };
      }
    });
  }

  disconnect() {
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
    }
    this.config.token = '';
    this.config.gistId = '';
    this.config.slotBound = true;
    this.config.lastSyncAt = 0;
    this.remoteDevices = [];
    this.pendingSlotChoice = null;
    this.dirty = false;
    this.pendingReset = false;
    this._saveConfig();
    this._setStatus('off', '未开启云端同步', '');
  }

  buildPairingLink({ includeDevice = false } = {}) {
    if (!this.isConfigured) return '';
    const payload = {
      token: this.config.token,
      gistId: this.config.gistId,
    };
    if (includeDevice) {
      payload.deviceId = this.config.deviceId;
      payload.deviceLabel = this.config.deviceLabel;
    }
    const base = `${globalThis.location.origin}${globalThis.location.pathname}`;
    return `${base}${PAIRING_HASH_PREFIX}${encodePairingPayload(payload)}`;
  }

  consumePairingHash() {
    const loc = globalThis.location;
    if (!loc || typeof loc.hash !== 'string') return null;
    if (!loc.hash.startsWith(PAIRING_HASH_PREFIX)) return null;
    const rawPayload = loc.hash.slice(PAIRING_HASH_PREFIX.length);
    try {
      if (globalThis.history && typeof globalThis.history.replaceState === 'function') {
        globalThis.history.replaceState(null, '', `${loc.pathname}${loc.search}`);
      }
    } catch {
      // ignore
    }
    return decodePairingPayload(rawPayload);
  }

  _flushPushKeepalive() {
    if (!this.isConfigured || !this.dirty || this.config.slotBound === false) return;
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
    }
    this._enqueue(async () => {
      try {
        await this._pushCurrentFile({ keepalive: true });
        this._setStatus('ok', '已自动同步至云端');
      } catch {
        // 下次联网或回到前台继续补传
      }
    });
  }

  bindLifecycleEvents() {
    if (this._lifecycleBound || typeof document === 'undefined' || typeof window === 'undefined') return;
    this._lifecycleBound = true;

    document.addEventListener('visibilitychange', () => {
      if (!this.isConfigured) return;
      if (document.visibilityState === 'hidden') {
        if (this.dirty) this._flushPushKeepalive();
      } else if (document.visibilityState === 'visible') {
        const now = Date.now();
        if (this.dirty || now - this._lastVisiblePullAt >= VISIBLE_SYNC_THROTTLE_MS) {
          this._lastVisiblePullAt = now;
          this.syncNow();
        }
      }
    });

    window.addEventListener('online', () => {
      if (this.isConfigured && this.dirty) {
        this.syncNow();
      }
    });

    window.addEventListener('pagehide', () => {
      if (this.isConfigured && this.dirty) {
        this._flushPushKeepalive();
      }
    });
  }
}
