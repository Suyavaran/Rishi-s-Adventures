import { START_LIVES, MAX_LIVES, PLAYER_PHYSICS } from '../engine/constants.js';
import { POWER_FORMS } from '../entities/Rishi.js';

/**
 * Save games.
 *
 * - Three independent slots + global settings + small meta record.
 * - Stored in IndexedDB (fallback: localStorage, then memory).
 * - Every record is versioned and checksummed. Before each write the previous
 *   good copy is kept as "<key>.bak"; a corrupted primary falls back to it.
 * - Export / import as JSON files with strict validation.
 *
 * iPhone note: Safari may evict website storage after a period without use,
 * and "Add to Home Screen" apps have separate storage from Safari tabs.
 * Exported JSON backups are the only fully reliable copy.
 */

export const SAVE_VERSION = 1;
export const SLOT_COUNT = 3;
export const SAVE_FORMAT = 'rishis-adventure-save';
const LEVEL_ID_RE = /^[1-8]-[1-4]$/;
const MAX_IMPORT_BYTES = 256 * 1024;

export function defaultSettings() {
  return {
    musicVolume: 0.6,
    sfxVolume: 0.8,
    controlSize: 1,
    controlOpacity: 0.6,
    alwaysRun: false,
    // Phase 5 options
    assist: false, // falls into pits or lava cost a heart, not a life
    screenShake: true,
    reduceFlashing: false,
    effects: 'auto', // 'auto' | 'full' | 'low'
    showFps: false,
  };
}

export const EFFECTS_LEVELS = ['auto', 'full', 'low'];

export function newProfile(slot, now = new Date()) {
  const iso = now.toISOString();
  return {
    version: SAVE_VERSION,
    slot,
    createdAt: iso,
    updatedAt: iso,
    currentWorld: 1,
    currentLevel: '1-1',
    completedLevels: {},
    unlockedLevels: ['1-1'],
    checkpoint: null,
    lives: START_LIVES,
    coins: 0,
    score: 0,
    abilities: { maxHearts: PLAYER_PHYSICS.maxHearts, powerup: null },
    playTime: 0,
    gameComplete: false, // King Magmaw beaten (the ending has been seen)
  };
}

/** FNV-1a 32-bit hash, used to detect corrupted records. */
export function checksum(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const num = (v, lo, hi, dflt) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
const int = (v, lo, hi, dflt) => Math.round(num(v, lo, hi, dflt));

/** Upgrade older save structures to the current version. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const out = { ...raw };
  if (out.version === undefined) out.version = 0;
  // v0 -> v1: early prototype saves stored `level` and `world` numbers.
  if (out.version < 1) {
    if (!out.currentLevel && out.level && out.world) out.currentLevel = `${out.world}-${out.level}`;
    if (!out.unlockedLevels) out.unlockedLevels = ['1-1'];
    out.version = 1;
  }
  return out;
}

/**
 * Validate & normalise a profile object. Unknown fields are dropped, numbers
 * are clamped, level ids are checked. Returns { ok, data, errors }.
 */
export function validateProfile(raw, slot) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, data: null, errors: ['not an object'] };
  if (typeof raw.version !== 'number') errors.push('missing version');
  else if (raw.version > SAVE_VERSION) errors.push(`save is from a newer game version (${raw.version})`);
  if (raw.currentLevel !== undefined && !LEVEL_ID_RE.test(raw.currentLevel)) errors.push('invalid currentLevel');
  if (raw.unlockedLevels !== undefined && !Array.isArray(raw.unlockedLevels)) errors.push('invalid unlockedLevels');
  if (raw.completedLevels !== undefined && (typeof raw.completedLevels !== 'object' || Array.isArray(raw.completedLevels)))
    errors.push('invalid completedLevels');
  if (errors.length) return { ok: false, data: null, errors };

  const d = newProfile(slot ?? raw.slot ?? 1);
  d.createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : d.createdAt;
  d.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : d.updatedAt;
  d.currentLevel = LEVEL_ID_RE.test(raw.currentLevel) ? raw.currentLevel : '1-1';
  d.currentWorld = Number(d.currentLevel[0]);
  d.unlockedLevels = [...new Set(['1-1', ...(raw.unlockedLevels || []).filter((id) => LEVEL_ID_RE.test(id))])];
  d.completedLevels = {};
  for (const [id, rec] of Object.entries(raw.completedLevels || {})) {
    if (!LEVEL_ID_RE.test(id) || !rec || typeof rec !== 'object') continue;
    d.completedLevels[id] = {
      bestTime: num(rec.bestTime, 0, 1e6, 0),
      bestCoins: int(rec.bestCoins, 0, 9999, 0),
      clears: int(rec.clears, 0, 1e6, 1),
    };
  }
  const cp = raw.checkpoint;
  d.checkpoint =
    cp && typeof cp === 'object' && LEVEL_ID_RE.test(cp.levelId) && typeof cp.checkpointId === 'string' && cp.checkpointId.length < 64
      ? { levelId: cp.levelId, checkpointId: cp.checkpointId }
      : null;
  d.lives = int(raw.lives, 0, MAX_LIVES, START_LIVES);
  if (d.lives === 0) d.lives = START_LIVES;
  d.coins = int(raw.coins, 0, 99, 0);
  d.score = int(raw.score, 0, 99999999, 0);
  d.playTime = num(raw.playTime, 0, 1e9, 0);
  d.gameComplete = raw.gameComplete === true;
  const ab = raw.abilities && typeof raw.abilities === 'object' ? raw.abilities : {};
  d.abilities = {
    maxHearts: int(ab.maxHearts, 1, 6, PLAYER_PHYSICS.maxHearts),
    powerup: POWER_FORMS.includes(ab.powerup) ? ab.powerup : null,
  };
  return { ok: true, data: d, errors: [] };
}

export function validateSettings(raw) {
  const s = defaultSettings();
  if (!raw || typeof raw !== 'object') return s;
  s.musicVolume = num(raw.musicVolume, 0, 1, s.musicVolume);
  s.sfxVolume = num(raw.sfxVolume, 0, 1, s.sfxVolume);
  s.controlSize = num(raw.controlSize, 0.7, 1.5, s.controlSize);
  s.controlOpacity = num(raw.controlOpacity, 0.2, 1, s.controlOpacity);
  s.alwaysRun = !!raw.alwaysRun;
  s.assist = raw.assist === true;
  s.screenShake = raw.screenShake !== false;
  s.reduceFlashing = raw.reduceFlashing === true;
  s.effects = EFFECTS_LEVELS.includes(raw.effects) ? raw.effects : 'auto';
  s.showFps = raw.showFps === true;
  return s;
}

// ------------------------------------------------------------------ backends

export class MemoryBackend {
  constructor() {
    this.store = new Map();
    this.kind = 'memory';
  }
  async get(k) {
    return this.store.has(k) ? structuredClone(this.store.get(k)) : undefined;
  }
  async set(k, v) {
    this.store.set(k, structuredClone(v));
  }
  async delete(k) {
    this.store.delete(k);
  }
}

export class LocalStorageBackend {
  constructor(prefix = 'rishis-adventure:') {
    this.prefix = prefix;
    this.kind = 'localStorage';
  }
  async get(k) {
    const s = localStorage.getItem(this.prefix + k);
    return s === null ? undefined : JSON.parse(s);
  }
  async set(k, v) {
    localStorage.setItem(this.prefix + k, JSON.stringify(v));
  }
  async delete(k) {
    localStorage.removeItem(this.prefix + k);
  }
}

export class IndexedDBBackend {
  constructor(db) {
    this.db = db;
    this.kind = 'indexedDB';
  }
  static open(name = 'rishis-adventure', version = 1) {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(name, version);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(new IndexedDBBackend(req.result));
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
  }
  tx(mode, fn) {
    return new Promise((resolve, reject) => {
      const t = this.db.transaction('kv', mode);
      const store = t.objectStore('kv');
      let result;
      const req = fn(store);
      if (req) req.onsuccess = () => (result = req.result);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('transaction aborted'));
    });
  }
  get(k) {
    return this.tx('readonly', (s) => s.get(k));
  }
  set(k, v) {
    return this.tx('readwrite', (s) => s.put(v, k));
  }
  delete(k) {
    return this.tx('readwrite', (s) => s.delete(k));
  }
}

// ---------------------------------------------------------------- SaveSystem

const slotKey = (slot) => `slot${slot}`;

function assertSlot(slot) {
  if (!Number.isInteger(slot) || slot < 1 || slot > SLOT_COUNT) throw new Error(`invalid slot ${slot}`);
}

function wrap(obj) {
  const json = JSON.stringify(obj);
  return { v: SAVE_VERSION, sum: checksum(json), json };
}

function unwrap(rec) {
  if (!rec || typeof rec !== 'object' || typeof rec.json !== 'string') return { ok: false };
  if (checksum(rec.json) !== rec.sum) return { ok: false, reason: 'checksum mismatch' };
  try {
    return { ok: true, value: JSON.parse(rec.json) };
  } catch {
    return { ok: false, reason: 'invalid JSON' };
  }
}

export class SaveSystem {
  constructor(backend = new MemoryBackend()) {
    this.backend = backend;
  }

  /** Pick the best storage available in this browser. */
  static async open() {
    try {
      return new SaveSystem(await IndexedDBBackend.open());
    } catch (e) {
      try {
        const probe = '__rishi_probe__';
        localStorage.setItem(probe, '1');
        localStorage.removeItem(probe);
        return new SaveSystem(new LocalStorageBackend());
      } catch {
        return new SaveSystem(new MemoryBackend());
      }
    }
  }

  get storageKind() {
    return this.backend.kind;
  }

  /** Ask the browser not to evict our storage (best effort; Safari 17+). */
  async requestPersistence() {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
        if (await navigator.storage.persisted()) return true;
        return await navigator.storage.persist();
      }
    } catch {
      /* ignore */
    }
    return false;
  }

  /**
   * Load a slot. Returns { status, profile, error? } where status is
   * 'empty' | 'ok' | 'recovered' (primary corrupt, backup used) | 'corrupt'.
   */
  async loadSlot(slot) {
    assertSlot(slot);
    const key = slotKey(slot);
    let rec;
    try {
      rec = await this.backend.get(key);
    } catch (e) {
      return { status: 'corrupt', profile: null, error: String(e) };
    }
    if (rec === undefined) return { status: 'empty', profile: null };
    const primary = this._decode(rec, slot);
    if (primary.ok) return { status: 'ok', profile: primary.data };
    const bak = await this.backend.get(key + '.bak').catch(() => undefined);
    if (bak !== undefined) {
      const b = this._decode(bak, slot);
      if (b.ok) return { status: 'recovered', profile: b.data, error: primary.error };
    }
    return { status: 'corrupt', profile: null, error: primary.error };
  }

  _decode(rec, slot) {
    const u = unwrap(rec);
    if (!u.ok) return { ok: false, error: u.reason || 'unreadable record' };
    const v = validateProfile(migrate(u.value), slot);
    if (!v.ok) return { ok: false, error: v.errors.join('; ') };
    return { ok: true, data: v.data };
  }

  async saveSlot(slot, profile) {
    assertSlot(slot);
    const v = validateProfile(migrate({ ...profile, slot }), slot);
    if (!v.ok) throw new Error('refusing to save invalid profile: ' + v.errors.join('; '));
    const data = v.data;
    data.updatedAt = new Date().toISOString();
    const key = slotKey(slot);
    const prev = await this.backend.get(key).catch(() => undefined);
    if (prev !== undefined && unwrap(prev).ok) await this.backend.set(key + '.bak', prev);
    await this.backend.set(key, wrap(data));
    await this.setMeta({ lastSlot: slot });
    return data;
  }

  async deleteSlot(slot) {
    assertSlot(slot);
    await this.backend.delete(slotKey(slot));
    await this.backend.delete(slotKey(slot) + '.bak');
    const meta = await this.getMeta();
    if (meta.lastSlot === slot) await this.setMeta({ lastSlot: null });
  }

  /** Summaries for the slot picker. */
  async listSlots() {
    const out = [];
    for (let s = 1; s <= SLOT_COUNT; s++) {
      const r = await this.loadSlot(s);
      out.push({ slot: s, status: r.status, profile: r.profile });
    }
    return out;
  }

  async firstEmptySlot() {
    for (const s of await this.listSlots()) if (s.status === 'empty') return s.slot;
    return null;
  }

  async getMeta() {
    const rec = await this.backend.get('meta').catch(() => undefined);
    const u = unwrap(rec);
    const m = u.ok && u.value && typeof u.value === 'object' ? u.value : {};
    return { lastSlot: Number.isInteger(m.lastSlot) && m.lastSlot >= 1 && m.lastSlot <= SLOT_COUNT ? m.lastSlot : null };
  }

  async setMeta(patch) {
    const m = { ...(await this.getMeta()), ...patch };
    await this.backend.set('meta', wrap(m));
  }

  async loadSettings() {
    const rec = await this.backend.get('settings').catch(() => undefined);
    const u = unwrap(rec);
    return validateSettings(u.ok ? u.value : null);
  }

  async saveSettings(settings) {
    const s = validateSettings(settings);
    await this.backend.set('settings', wrap(s));
    return s;
  }

  /** JSON text for a downloadable backup of one slot. */
  async exportSlot(slot) {
    const r = await this.loadSlot(slot);
    if (!r.profile) throw new Error(r.status === 'empty' ? 'slot is empty' : 'slot is corrupted');
    const payload = {
      format: SAVE_FORMAT,
      formatVersion: SAVE_VERSION,
      game: "Rishi's Adventure",
      exportedAt: new Date().toISOString(),
      profile: r.profile,
      settings: await this.loadSettings(),
    };
    payload.checksum = checksum(JSON.stringify(payload.profile));
    return JSON.stringify(payload, null, 2);
  }

  /** Parse + validate a backup file's text without writing anything. */
  static parseBackup(text) {
    if (typeof text !== 'string') return { ok: false, error: 'not a text file' };
    if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'file is too large' };
    let obj;
    try {
      obj = JSON.parse(text);
    } catch {
      return { ok: false, error: 'file is not valid JSON' };
    }
    if (!obj || obj.format !== SAVE_FORMAT) return { ok: false, error: "not a Rishi's Adventure save file" };
    if (typeof obj.formatVersion !== 'number' || obj.formatVersion > SAVE_VERSION)
      return { ok: false, error: 'save file is from a newer version of the game' };
    if (obj.checksum && obj.checksum !== checksum(JSON.stringify(obj.profile))) return { ok: false, error: 'save file is damaged (checksum)' };
    const v = validateProfile(migrate(obj.profile));
    if (!v.ok) return { ok: false, error: 'save data invalid: ' + v.errors.join('; ') };
    return { ok: true, profile: v.data, settings: obj.settings ? validateSettings(obj.settings) : null };
  }

  async importSlot(slot, text) {
    assertSlot(slot);
    const parsed = SaveSystem.parseBackup(text);
    if (!parsed.ok) return parsed;
    const saved = await this.saveSlot(slot, { ...parsed.profile, slot });
    return { ok: true, profile: saved };
  }
}
