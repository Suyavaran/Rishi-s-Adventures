import { describe, it, expect } from 'vitest';
import { LEVELS, validateLevel, nextLevelId, LEVEL_ORDER, WORLDS } from '../../src/systems/LevelManager.js';
import { analyzeReachability } from '../../src/systems/Reachability.js';
import { LevelState } from '../../src/systems/LevelState.js';

describe('level registry', () => {
  it('has 8 worlds x 4 levels in the play order', () => {
    expect(WORLDS).toHaveLength(8);
    expect(LEVEL_ORDER).toHaveLength(32);
    expect(LEVEL_ORDER[0]).toBe('1-1');
    expect(nextLevelId('1-1')).toBe('1-2');
    expect(nextLevelId('1-4')).toBe('2-1');
    expect(nextLevelId('8-4')).toBe(null);
  });
});

for (const [id, level] of Object.entries(LEVELS)) {
  describe(`level ${id}`, () => {
    it('passes static validation (spawn, goal, checkpoints, assets, geometry)', () => {
      const { errors } = validateLevel(level);
      expect(errors).toEqual([]);
    });

    it('loads into a LevelState', () => {
      const lv = new LevelState(level);
      expect(lv.player).toBeTruthy();
      expect(lv.goal).toBeTruthy();
      expect(lv.checkpoints.length).toBeGreaterThan(0);
      expect(lv.totalCoins).toBeGreaterThan(20);
      expect(lv.enemies.length).toBeGreaterThan(5);
    });

    it('goal and every checkpoint are reachable with the real physics', () => {
      const r = analyzeReachability(level);
      expect(r.reachedGoal).toBe(true);
      for (const id of r.checkpointIds) expect(r.reachedCheckpoints.has(id)).toBe(true);
      if (r.hasBoss) expect(r.reachedArena).toBe(true);
      // Coins should essentially all be reachable (allow none missing).
      expect(r.unreachedCoins).toEqual([]);
    }, 30_000);
  });
}

describe('validator catches broken levels', () => {
  const base = () => ({
    id: '1-1',
    name: 'x',
    rows: Array.from({ length: 12 }, (_, y) => (y >= 10 ? '#' : '.').repeat(40)),
    entities: [
      { type: 'spawn', x: 2, y: 9 },
      { type: 'checkpoint', id: 'a', x: 10, y: 9 },
      { type: 'goal', x: 30, y: 9 },
    ],
  });

  it('accepts the minimal valid level', () => {
    expect(validateLevel(base()).errors).toEqual([]);
  });
  it('reports a missing goal', () => {
    const l = base();
    l.entities = l.entities.filter((e) => e.type !== 'goal');
    expect(validateLevel(l).errors.join()).toMatch(/goal/);
  });
  it('reports a spawn inside terrain', () => {
    const l = base();
    l.entities[0].y = 10;
    expect(validateLevel(l).errors.join()).toMatch(/spawn/);
  });
  it('reports a floating checkpoint', () => {
    const l = base();
    l.entities[1].y = 5;
    expect(validateLevel(l).errors.join()).toMatch(/checkpoint "a".*not standing/);
  });
  it('reports unknown tiles and enemies (missing assets)', () => {
    const l = base();
    l.rows[3] = '%' + l.rows[3].slice(1);
    l.entities.push({ type: 'enemy', kind: 'dragon', x: 5, y: 9 });
    const errs = validateLevel(l).errors.join();
    expect(errs).toMatch(/unknown tile char "%"/);
    expect(errs).toMatch(/unknown enemy kind "dragon"/);
  });
  it('reports ragged rows', () => {
    const l = base();
    l.rows[2] = l.rows[2] + '..';
    expect(validateLevel(l).errors.join()).toMatch(/row 2/);
  });
  it('reachability detects an impossible gap', () => {
    const l = base();
    l.rows = l.rows.map((r, y) => (y >= 10 ? '#'.repeat(15) + '.'.repeat(12) + '#'.repeat(13) : r));
    const r = analyzeReachability(l);
    expect(r.reachedGoal).toBe(false);
  });
});
