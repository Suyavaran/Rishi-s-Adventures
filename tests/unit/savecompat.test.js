// Save compatibility across releases. The fixtures in tests/fixtures/saves
// were written by the save code of earlier builds (Phase 1, commit 5f391ca,
// and Phase 4, commit a907b56): the raw records a device holds in IndexedDB
// and the backup file EXPORT BACKUP produced. The current code must read
// both, keep the player's progress, and add new settings with defaults.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SaveSystem, MemoryBackend, defaultSettings } from '../../src/systems/SaveSystem.js';
import { isUnlocked } from '../../src/systems/Progress.js';

const fixture = (name) => JSON.parse(readFileSync(path.join(__dirname, '..', 'fixtures', 'saves', name), 'utf8'));

function deviceWith(store) {
  const backend = new MemoryBackend();
  for (const [k, v] of Object.entries(store)) backend.store.set(k, structuredClone(v));
  return new SaveSystem(backend);
}

for (const [name, expectLevels, cp] of [
  ['phase1.json', ['1-1'], { levelId: '1-2', checkpointId: 'mid' }],
  ['phase4.json', ['1-1', '1-2', '1-3', '1-4', '2-1'], { levelId: '2-2', checkpointId: 'mid' }],
]) {
  describe(`a save made ${fixture(name).made}`, () => {
    it('loads from the device with its progress intact', async () => {
      const saves = deviceWith(fixture(name).store);
      const r = await saves.loadSlot(1);
      expect(r.status).toBe('ok');
      expect(Object.keys(r.profile.completedLevels).sort()).toEqual(expectLevels);
      expect(r.profile.completedLevels['1-1']).toMatchObject({ bestTime: 83.4, bestCoins: 31 });
      expect(r.profile.checkpoint).toEqual(cp);
      expect(r.profile.score).toBe(48210);
      expect(r.profile.coins).toBe(37);
      expect(r.profile.lives).toBe(6);
      expect(isUnlocked(r.profile, cp.levelId)).toBe(true);
      // Phase 4 added the "game complete" flag: an old save is not complete
      expect(r.profile.gameComplete).toBe(false);
    });

    it('keeps its settings and gets the Phase 5 settings with their defaults', async () => {
      const saves = deviceWith(fixture(name).store);
      const s = await saves.loadSettings();
      expect(s.musicVolume).toBe(0.4);
      expect(s.controlSize).toBe(1.15);
      const d = defaultSettings();
      for (const k of ['assist', 'screenShake', 'reduceFlashing', 'effects', 'showFps']) expect(s[k]).toBe(d[k]);
    });

    it('its exported backup file imports into the current build', async () => {
      const saves = new SaveSystem(new MemoryBackend());
      const r = await saves.importSlot(2, fixture(name).exported);
      expect(r.ok).toBe(true);
      const loaded = await saves.loadSlot(2);
      expect(loaded.status).toBe('ok');
      expect(loaded.profile.slot).toBe(2);
      expect(loaded.profile.checkpoint).toEqual(cp);
    });

    it('saving it again with the current code keeps it readable', async () => {
      const saves = deviceWith(fixture(name).store);
      const { profile } = await saves.loadSlot(1);
      profile.score += 100;
      await saves.saveSlot(1, profile);
      const again = await saves.loadSlot(1);
      expect(again.status).toBe('ok');
      expect(again.profile.score).toBe(48310);
    });
  });
}
