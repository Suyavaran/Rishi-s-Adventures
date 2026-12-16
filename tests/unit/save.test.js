import { describe, it, expect, beforeEach } from 'vitest';
import {
  SaveSystem,
  MemoryBackend,
  newProfile,
  validateProfile,
  migrate,
  checksum,
  SAVE_VERSION,
  SAVE_FORMAT,
} from '../../src/systems/SaveSystem.js';
import { completeLevel, recordCheckpoint, gameOver, startLevel } from '../../src/systems/Progress.js';

let saves;
beforeEach(() => {
  saves = new SaveSystem(new MemoryBackend());
});

describe('save serialization & restoration', () => {
  it('round-trips a profile through a slot', async () => {
    const p = newProfile(1);
    p.score = 12345;
    p.coins = 42;
    p.lives = 7;
    p.checkpoint = { levelId: '1-1', checkpointId: 'mid' };
    p.completedLevels['1-1'] = { bestTime: 61.5, bestCoins: 30, clears: 1 };
    p.unlockedLevels.push('1-2');
    await saves.saveSlot(1, p);
    const r = await saves.loadSlot(1);
    expect(r.status).toBe('ok');
    expect(r.profile.score).toBe(12345);
    expect(r.profile.coins).toBe(42);
    expect(r.profile.lives).toBe(7);
    expect(r.profile.checkpoint).toEqual({ levelId: '1-1', checkpointId: 'mid' });
    expect(r.profile.completedLevels['1-1'].bestTime).toBe(61.5);
    expect(r.profile.unlockedLevels).toEqual(['1-1', '1-2']);
    expect(r.profile.version).toBe(SAVE_VERSION);
  });

  it('empty slots report empty', async () => {
    expect((await saves.loadSlot(2)).status).toBe('empty');
  });

  it('remembers the last used slot (for Continue)', async () => {
    await saves.saveSlot(2, newProfile(2));
    expect((await saves.getMeta()).lastSlot).toBe(2);
    await saves.deleteSlot(2);
    expect((await saves.getMeta()).lastSlot).toBe(null);
  });

  it('rejects invalid slot numbers', async () => {
    await expect(saves.loadSlot(0)).rejects.toThrow();
    await expect(saves.saveSlot(4, newProfile(4))).rejects.toThrow();
  });
});

describe('slot isolation', () => {
  it('writing one slot never changes another', async () => {
    const a = newProfile(1);
    a.score = 100;
    const b = newProfile(2);
    b.score = 200;
    await saves.saveSlot(1, a);
    await saves.saveSlot(2, b);
    a.score = 999;
    await saves.saveSlot(1, a);
    expect((await saves.loadSlot(1)).profile.score).toBe(999);
    expect((await saves.loadSlot(2)).profile.score).toBe(200);
    expect((await saves.loadSlot(3)).status).toBe('empty');
    await saves.deleteSlot(1);
    expect((await saves.loadSlot(1)).status).toBe('empty');
    expect((await saves.loadSlot(2)).profile.score).toBe(200);
  });

  it('the stored slot number always matches the slot', async () => {
    const p = newProfile(3);
    await saves.saveSlot(1, p);
    expect((await saves.loadSlot(1)).profile.slot).toBe(1);
  });

  it('firstEmptySlot finds a free slot so New Game does not overwrite', async () => {
    await saves.saveSlot(1, newProfile(1));
    expect(await saves.firstEmptySlot()).toBe(2);
    await saves.saveSlot(2, newProfile(2));
    await saves.saveSlot(3, newProfile(3));
    expect(await saves.firstEmptySlot()).toBe(null);
  });
});

describe('corruption handling', () => {
  it('detects a tampered record and recovers from the backup copy', async () => {
    const p = newProfile(1);
    p.score = 10;
    await saves.saveSlot(1, p);
    p.score = 20;
    await saves.saveSlot(1, p);
    const rec = await saves.backend.get('slot1');
    rec.json = rec.json.replace('"score":20', '"score":2000000');
    await saves.backend.set('slot1', rec);
    const r = await saves.loadSlot(1);
    expect(r.status).toBe('recovered');
    expect(r.profile.score).toBe(10);
  });

  it('reports corrupt when no backup is usable', async () => {
    await saves.backend.set('slot1', { v: 1, sum: 'nope', json: '{broken' });
    const r = await saves.loadSlot(1);
    expect(r.status).toBe('corrupt');
    expect(r.profile).toBe(null);
  });

  it('refuses to save an invalid profile', async () => {
    await expect(saves.saveSlot(1, { version: 1, currentLevel: '9-9' })).rejects.toThrow(/invalid/);
  });
});

describe('validation & migration', () => {
  it('clamps out-of-range numbers and drops bad level ids', () => {
    const v = validateProfile({
      version: 1,
      currentLevel: '1-1',
      lives: 5000,
      coins: -3,
      score: 'lots',
      unlockedLevels: ['1-1', '1-2', 'hack', '9-9'],
      completedLevels: { '1-1': { bestTime: 50 }, bogus: {} },
      extra: 'dropped',
    });
    expect(v.ok).toBe(true);
    expect(v.data.lives).toBe(99);
    expect(v.data.coins).toBe(0);
    expect(v.data.score).toBe(0);
    expect(v.data.unlockedLevels).toEqual(['1-1', '1-2']);
    expect(Object.keys(v.data.completedLevels)).toEqual(['1-1']);
    expect(v.data.extra).toBeUndefined();
  });

  it('rejects saves from a newer version', () => {
    expect(validateProfile({ version: SAVE_VERSION + 1 }).ok).toBe(false);
  });

  it('migrates a version-0 prototype save', () => {
    const m = migrate({ world: 1, level: 1, score: 5 });
    expect(m.version).toBe(1);
    expect(validateProfile(m).ok).toBe(true);
    expect(validateProfile(m).data.currentLevel).toBe('1-1');
  });

  it('checksum is stable and sensitive', () => {
    expect(checksum('abc')).toBe(checksum('abc'));
    expect(checksum('abc')).not.toBe(checksum('abd'));
  });
});

describe('export & import', () => {
  it('exports a backup that imports into another slot', async () => {
    const p = newProfile(1);
    p.score = 4242;
    p.checkpoint = { levelId: '1-1', checkpointId: 'mid' };
    await saves.saveSlot(1, p);
    const text = await saves.exportSlot(1);
    const obj = JSON.parse(text);
    expect(obj.format).toBe(SAVE_FORMAT);
    const r = await saves.importSlot(3, text);
    expect(r.ok).toBe(true);
    const loaded = await saves.loadSlot(3);
    expect(loaded.profile.score).toBe(4242);
    expect(loaded.profile.slot).toBe(3);
    expect(loaded.profile.checkpoint.checkpointId).toBe('mid');
  });

  it('rejects junk, foreign and damaged files', () => {
    expect(SaveSystem.parseBackup('not json').ok).toBe(false);
    expect(SaveSystem.parseBackup('{"format":"other"}').ok).toBe(false);
    const good = { format: SAVE_FORMAT, formatVersion: 1, profile: newProfile(1) };
    good.checksum = checksum(JSON.stringify(good.profile));
    expect(SaveSystem.parseBackup(JSON.stringify(good)).ok).toBe(true);
    good.profile.score = 999;
    expect(SaveSystem.parseBackup(JSON.stringify(good)).error).toMatch(/checksum/);
    expect(SaveSystem.parseBackup('x'.repeat(300 * 1024)).ok).toBe(false);
  });

  it('a failed import leaves the target slot untouched', async () => {
    const p = newProfile(2);
    p.score = 77;
    await saves.saveSlot(2, p);
    const r = await saves.importSlot(2, '{"format":"nope"}');
    expect(r.ok).toBe(false);
    expect((await saves.loadSlot(2)).profile.score).toBe(77);
  });
});

describe('settings', () => {
  it('stores and clamps settings', async () => {
    await saves.saveSettings({ musicVolume: 3, sfxVolume: 0.5, controlSize: 9, controlOpacity: 0.4, alwaysRun: 1 });
    const s = await saves.loadSettings();
    expect(s.musicVolume).toBe(1);
    expect(s.sfxVolume).toBe(0.5);
    expect(s.controlSize).toBe(1.5);
    expect(s.alwaysRun).toBe(true);
  });
});

describe('progression (level transitions)', () => {
  it('completing 1-1 unlocks 1-2, records best time, clears the checkpoint', () => {
    const p = newProfile(1);
    recordCheckpoint(p, '1-1', 'mid', { coins: 5, score: 100, lives: 5 });
    expect(p.checkpoint).toEqual({ levelId: '1-1', checkpointId: 'mid' });
    const r = completeLevel(p, '1-1', 80.123, { coins: 20, score: 5000, lives: 5 }, 20);
    expect(r.next).toBe('1-2');
    expect(p.unlockedLevels).toContain('1-2');
    expect(p.completedLevels['1-1'].bestTime).toBe(80.12);
    expect(p.checkpoint).toBe(null);
    expect(p.currentLevel).toBe('1-2');
    expect(p.score).toBe(5000);
    completeLevel(p, '1-1', 90, { coins: 0, score: 6000, lives: 5 }, 3);
    expect(p.completedLevels['1-1'].bestTime).toBe(80.12);
    expect(p.completedLevels['1-1'].bestCoins).toBe(20);
    expect(p.completedLevels['1-1'].clears).toBe(2);
  });

  it('completing the last level of a world unlocks the next world', () => {
    const p = newProfile(1);
    const r = completeLevel(p, '1-4', 100, null);
    expect(r.next).toBe('2-1');
    expect(p.unlockedLevels).toContain('2-1');
    expect(p.currentWorld).toBe(2);
  });

  it('game over resets lives and the checkpoint', () => {
    const p = newProfile(1);
    p.lives = 0;
    p.checkpoint = { levelId: '1-1', checkpointId: 'mid' };
    gameOver(p);
    expect(p.lives).toBe(5);
    expect(p.checkpoint).toBe(null);
  });

  it('starting a different level drops a checkpoint from another level', () => {
    const p = newProfile(1);
    p.checkpoint = { levelId: '1-1', checkpointId: 'mid' };
    startLevel(p, '1-1');
    expect(p.checkpoint).not.toBe(null);
    startLevel(p, '1-2');
    expect(p.checkpoint).toBe(null);
  });
});

describe('game completion flag (Phase 4 ending)', () => {
  it('a new profile is not complete; the flag survives a save round-trip', async () => {
    const p = newProfile(1);
    expect(p.gameComplete).toBe(false);
    p.gameComplete = true;
    await saves.saveSlot(1, p);
    const back = await saves.loadSlot(1);
    expect(back.status).toBe('ok');
    expect(back.profile.gameComplete).toBe(true);
  });

  it('only a real boolean true marks the game complete', () => {
    for (const bad of ['yes', 1, null, undefined, {}]) {
      const v = validateProfile({ ...newProfile(1), gameComplete: bad });
      expect(v.ok).toBe(true);
      expect(v.data.gameComplete).toBe(false);
    }
  });
});
