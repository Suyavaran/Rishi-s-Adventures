import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { LevelState } from '../../src/systems/LevelState.js';
import { TILE } from '../../src/engine/constants.js';
import { QualityMonitor, DOWN_AFTER, UP_AFTER } from '../../src/engine/Quality.js';
import { SONGS, compileSong, variationFor, fillDrum } from '../../src/engine/music.js';
import { defaultSettings, validateSettings, EFFECTS_LEVELS } from '../../src/systems/SaveSystem.js';
import { Rishi } from '../../src/entities/Rishi.js';
import { MenuList } from '../../src/ui/Menu.js';
import { ParticleSystem } from '../../src/systems/ParticleSystem.js';
import { levelMetrics, worldCurve } from '../../src/systems/Difficulty.js';
import { DT, controls, flatArena, testLevel } from './helpers.js';

function steps(lv, n, ctl = controls()) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    lv.step(DT, typeof ctl === 'function' ? ctl(i) : ctl);
    for (const e of lv.drainEvents()) seen.push(e);
  }
  return seen;
}

function stand(lv, tx, ty) {
  const p = lv.player;
  p.x = tx * TILE + TILE / 2 - p.w / 2;
  p.y = (ty + 1) * TILE - p.h;
  p.prevX = p.x;
  p.prevY = p.y;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
}

const spawn = [{ type: 'spawn', x: 2, y: 9 }];

// ---------------------------------------------------------------- assist mode
describe('Phase 5: assist mode', () => {
  // ground with a pit at columns 14..19
  const pitRows = () =>
    flatArena((r) => {
      r[10] = '#'.repeat(14) + '.'.repeat(6) + '#'.repeat(20);
      r[11] = '#'.repeat(14) + '.'.repeat(6) + '#'.repeat(20);
    });

  it('without assist, a pit is a lost life as before', () => {
    const lv = new LevelState(testLevel(pitRows(), spawn), { hearts: 3 });
    stand(lv, 16, 2);
    lv.player.onGround = false;
    const evs = steps(lv, 120).map((e) => e.type);
    expect(evs).toContain('death');
    expect(lv.status).toBe('dying');
  });

  it('with assist, a pit costs one heart and puts Rishi back on firm ground', () => {
    const lv = new LevelState(testLevel(pitRows(), spawn), { hearts: 3, assist: true });
    lv.player.hearts = 3;
    stand(lv, 8, 9);
    steps(lv, 10); // stands still: this spot is remembered
    const safeX = lv.player.x;
    stand(lv, 16, 2);
    lv.player.onGround = false;
    const evs = steps(lv, 120).map((e) => e.type);
    expect(evs).toContain('rescue');
    expect(evs).not.toContain('death');
    expect(lv.status).toBe('playing');
    expect(lv.player.hearts).toBe(2);
    expect(lv.player.x).toBe(safeX);
    expect(lv.player.invulnerable).toBe(true);
    expect(lv.stats.lives).toBe(5);
  });

  it('with assist, a power form absorbs the fall instead of a heart', () => {
    const lv = new LevelState(testLevel(pitRows(), spawn), { hearts: 3, assist: true, power: 'growth' });
    lv.player.hearts = 3;
    stand(lv, 16, 2);
    lv.player.onGround = false;
    const evs = steps(lv, 120);
    const r = evs.find((e) => e.type === 'rescue');
    expect(r && r.result).toBe('powerdown');
    expect(lv.player.power).toBe(null);
    expect(lv.player.hearts).toBe(3);
  });

  it('with assist, the last heart still means a real death', () => {
    const lv = new LevelState(testLevel(pitRows(), spawn), { assist: true });
    lv.player.hearts = 1;
    stand(lv, 16, 2);
    lv.player.onGround = false;
    const evs = steps(lv, 120).map((e) => e.type);
    expect(evs).toContain('death');
    expect(lv.status).toBe('dying');
  });

  it('with assist, lava and quicksand rescue too; the remembered spot is never next to a hazard', () => {
    const lavaRows = flatArena((r) => (r[10] = '#'.repeat(10) + 'vvvv' + '#'.repeat(26)));
    const lv = new LevelState(testLevel(lavaRows, spawn), { assist: true });
    lv.player.hearts = 3;
    stand(lv, 5, 9);
    steps(lv, 5);
    const safeX = lv.player.x;
    // walk right into the lava (and stop once rescued); the edge tile next to
    // it is never remembered
    const evs = [];
    for (let i = 0; i < 120 && !evs.includes('rescue'); i++) evs.push(...steps(lv, 1, controls({ right: true })).map((e) => e.type));
    expect(evs).toContain('lavaburn');
    expect(evs).toContain('rescue');
    expect(lv.status).toBe('playing');
    expect(lv.player.hearts).toBe(2);
    expect(lv.safeSpot.x + lv.player.w).toBeLessThan(10 * TILE - TILE);
    expect(lv.player.x).toBeGreaterThanOrEqual(safeX);

    const sandRows = flatArena((r) => {
      r[8] = '.'.repeat(10) + 'qqqqq' + '.'.repeat(25);
      r[9] = '.'.repeat(10) + 'qqqqq' + '.'.repeat(25);
      r[10] = '#'.repeat(10) + 'qqqqq' + '#'.repeat(25);
    });
    const lv2 = new LevelState(testLevel(sandRows, spawn), { assist: true });
    lv2.player.hearts = 3;
    stand(lv2, 4, 9);
    steps(lv2, 5);
    stand(lv2, 12, 7);
    lv2.player.onGround = false;
    const evs2 = steps(lv2, 500).map((e) => e.type);
    expect(evs2).toContain('sandsink');
    expect(evs2).toContain('rescue');
    expect(lv2.status).toBe('playing');
    expect(lv2.player.inSand).toBe(false);
  });
});

// ---------------------------------------------------------------- difficulty curve
describe('Phase 5: difficulty curve', () => {
  const root = path.join(__dirname, '..', '..', 'src', 'levels');
  const all = [];
  for (const world of readdirSync(root).sort()) {
    for (const f of readdirSync(path.join(root, world)).filter((x) => x.endsWith('.json')).sort()) {
      all.push(levelMetrics(JSON.parse(readFileSync(path.join(root, world, f), 'utf8'))));
    }
  }
  const curve = worldCurve(all);
  const score = (id) => all.find((m) => m.id === id).score;

  it('measures gaps, hazards and checkpoint spacing from level data', () => {
    const rows = flatArena((r) => {
      r[10] = '#'.repeat(10) + '.'.repeat(5) + '#'.repeat(10) + 'xxx' + '#'.repeat(12);
      r[11] = '#'.repeat(10) + '.'.repeat(5) + '#'.repeat(40 - 15);
    });
    const m = levelMetrics(testLevel(rows, [...spawn, { type: 'enemy', kind: 'grumbug', x: 20, y: 9 }, { type: 'goal', x: 38, y: 9 }]));
    expect(m.pits).toBe(1);
    expect(m.maxGap).toBe(5);
    expect(m.hazardDensity).toBeCloseTo((3 * 100) / 40);
    expect(m.enemyDensity).toBeCloseTo(100 / 40);
    expect(m.maxStretch).toBe(36);
  });

  it('has a score for all 32 levels and a mean for all 8 worlds', () => {
    expect(all).toHaveLength(32);
    expect(curve.map((c) => c.world)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('rises across the worlds: world 1 easiest, world 8 hardest, no world much easier than the one before', () => {
    const means = curve.map((c) => c.mean);
    expect(Math.min(...means)).toBe(means[0]);
    expect(Math.max(...means)).toBe(means[7]);
    expect(means[6]).toBeGreaterThan(means[5]);
    // a new world may open a little gentler while its new mechanic is learnt
    for (let i = 1; i < means.length; i++) expect(means[i]).toBeGreaterThan(means[i - 1] - 2);
  });

  it('within each world the third stage is not easier than the first', () => {
    for (let w = 1; w <= 8; w++) expect(score(`${w}-3`)).toBeGreaterThan(score(`${w}-1`) - 1.5);
  });

  it('every level keeps checkpoints within reach of each other', () => {
    for (const m of all) expect(m.maxStretch).toBeLessThanOrEqual(m.vertical ? 30 : 120);
  });
});

// ---------------------------------------------------------------- effects quality
describe('Phase 5: QualityMonitor', () => {
  it('auto mode drops to low effects after sustained slow frames and recovers later', () => {
    const q = new QualityMonitor('auto');
    expect(q.low).toBe(false);
    for (let t = 0; t < DOWN_AFTER - 0.5; t += 1 / 30) q.sample(1 / 30);
    expect(q.low).toBe(false);
    for (let t = 0; t < 1; t += 1 / 30) q.sample(1 / 30);
    expect(q.low).toBe(true);
    for (let t = 0; t < UP_AFTER - 1; t += 1 / 60) q.sample(1 / 60);
    expect(q.low).toBe(true);
    for (let t = 0; t < 2; t += 1 / 60) q.sample(1 / 60);
    expect(q.low).toBe(false);
  });

  it('ignores long pauses and obeys the fixed modes', () => {
    const q = new QualityMonitor('auto');
    for (let i = 0; i < 20; i++) q.sample(0.5);
    expect(q.low).toBe(false);
    q.setMode('low');
    expect(q.low).toBe(true);
    q.setMode('full');
    for (let t = 0; t < 10; t += 1 / 20) q.sample(1 / 20);
    expect(q.low).toBe(false);
  });
});

// ---------------------------------------------------------------- music
describe('Phase 5: music variation', () => {
  it('every song compiles with events indexed by step and bars of stepsPerBar', () => {
    for (const [name, song] of Object.entries(SONGS)) {
      const c = compileSong(song);
      expect(c.stepsPerBar, name).toBe(song.stepsPerBeat * 4);
      for (const tr of c.tracks) {
        expect(tr.byStep).toHaveLength(tr.length);
        const n = tr.byStep.reduce((a, b) => a + b.length, 0);
        expect(n, name).toBe(tr.events.length);
      }
    }
  });

  it('long bass notes carry a bounce (root, then octave) of the same total length', () => {
    const c = compileSong(SONGS.meadow);
    const bass = c.tracks.find((t) => t.inst === 'bass');
    const long = bass.events.filter((e) => e.len >= 2);
    expect(long.length).toBeGreaterThan(0);
    for (const e of long) {
      expect(e.bounce[0].midi).toBe(e.midi);
      expect(e.bounce[1].midi).toBe(e.midi + 12);
      expect(e.bounce[0].len + e.bounce[1].len).toBe(e.len);
    }
  });

  it('looping songs vary every second pass; jingles never do', () => {
    expect(variationFor(SONGS.meadow, 0)).toBe(false);
    expect(variationFor(SONGS.meadow, 1)).toBe(true);
    expect(variationFor(SONGS.meadow, 2)).toBe(false);
    const jingle = Object.values(SONGS).find((s) => !s.loop);
    expect(variationFor(jingle, 1)).toBe(false);
    expect(['k', 's']).toContain(fillDrum(0));
    expect(fillDrum(8)).toBe(fillDrum(0));
  });

  it('has the new world map and ending tunes', () => {
    expect(SONGS.map && SONGS.map.loop).toBeTruthy();
    expect(SONGS.ending).toBeTruthy();
  });
});

// ---------------------------------------------------------------- settings
describe('Phase 5: settings', () => {
  it('defaults: assist off, shake on, normal flashing, auto effects, no FPS', () => {
    const s = defaultSettings();
    expect(s).toMatchObject({ assist: false, screenShake: true, reduceFlashing: false, effects: 'auto', showFps: false });
  });

  it('validates the new fields and keeps old saves working', () => {
    const s = validateSettings({ assist: true, screenShake: false, reduceFlashing: true, effects: 'low', showFps: true });
    expect(s).toMatchObject({ assist: true, screenShake: false, reduceFlashing: true, effects: 'low', showFps: true });
    const bad = validateSettings({ assist: 'yes', screenShake: 0, effects: 'ultra', showFps: 1 });
    expect(bad).toMatchObject({ assist: false, screenShake: true, effects: 'auto', showFps: false });
    // a Phase 4 save has none of these fields
    expect(validateSettings({ musicVolume: 0.3 })).toMatchObject({ musicVolume: 0.3, assist: false, effects: 'auto' });
    expect(EFFECTS_LEVELS).toEqual(['auto', 'full', 'low']);
  });
});

// ---------------------------------------------------------------- animation
describe('Phase 5: Rishi body shape', () => {
  it('stretches on take-off, squashes on a hard landing, breathes when idle', () => {
    const p = Rishi.atFeet(100, 200);
    p.onGround = false;
    p.stretchT = 0.14;
    let s = p.bodyShape();
    expect(s.dh).toBeGreaterThan(0);
    expect(s.dw).toBeLessThan(0);

    p.stretchT = 0;
    p.onGround = true;
    p.squashT = 0.12;
    p.squashK = 1;
    s = p.bodyShape();
    expect(s.dh).toBeLessThan(0);
    expect(s.dw).toBeGreaterThan(0);

    p.squashT = 0;
    p.idleT = 0;
    expect(p.bodyShape().breathe).toBe(0);
    const seen = new Set();
    for (let t = 0.7; t < 3; t += 0.1) {
      p.idleT = t;
      seen.add(p.bodyShape().breathe);
    }
    expect([...seen].sort()).toEqual([0, 1]);
  });

  it('waves at the player after standing still for a while', () => {
    const p = Rishi.atFeet(100, 200);
    p.onGround = true;
    p.idleT = 2;
    expect(p.animationFrame().frame).not.toBe('victory');
    p.idleT = 6.5;
    expect(p.animationFrame().frame).toBe('victory');
  });
});

// ---------------------------------------------------------------- menus
describe('Phase 5: scrolling menus', () => {
  // a do-nothing 2D context, and a document that hands out canvases using it
  // (the bitmap font builds its glyph atlas on a canvas)
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ width: 0, data: new Uint8ClampedArray(4) })), set: (t, k, v) => ((t[k] = v), true) });
  beforeAll(() => {
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  });
  afterAll(() => {
    delete globalThis.document;
  });
  const items = (n) => Array.from({ length: n }, (_, i) => ({ label: `ITEM ${i}`, onSelect() {} }));

  it('shows maxRows rows and scrolls to keep the selection in view', () => {
    const m = new MenuList(items(12), { maxRows: 5 });
    expect(m.visibleRows).toBe(5);
    m.render(ctx, 0, 0);
    expect(m.rects.map((r) => r.i)).toEqual([0, 1, 2, 3, 4]);
    for (let i = 0; i < 7; i++) m.move(1);
    m.render(ctx, 0, 0);
    expect(m.index).toBe(7);
    expect(m.rects.map((r) => r.i)).toEqual([3, 4, 5, 6, 7]);
    m.move(-1);
    m.move(-1);
    m.move(-1);
    m.move(-1);
    m.move(-1);
    m.render(ctx, 0, 0);
    expect(m.rects[0].i).toBe(2);
  });

  it('a short list does not scroll; hint space only when a row has a hint', () => {
    const m = new MenuList(items(3), { maxRows: 5 });
    expect(m.visibleRows).toBe(3);
    expect(m.hintSpace).toBe(0);
    const h = new MenuList([{ label: 'A', hint: 'HELP' }, { label: 'B' }]);
    expect(h.hintSpace).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- particles
describe('Phase 5: particles', () => {
  const alive = (ps) => ps.pool.filter((p) => p.alive);

  it('new effects spawn their own kinds', () => {
    const ps = new ParticleSystem();
    ps.splash(10, 10);
    ps.bubble(10, 10);
    ps.confetti(10, 10, 6);
    ps.ring(10, 10);
    ps.ember(10, 10);
    const kinds = new Set(alive(ps).map((p) => p.kind));
    for (const k of ['drop', 'bubble', 'confetti', 'ring', 'ember']) expect(kinds.has(k), k).toBe(true);
  });

  it('low effects mode spawns about half the decorative particles but every score text', () => {
    const full = new ParticleSystem();
    const low = new ParticleSystem();
    low.low = true;
    full.confetti(0, 0, 20);
    low.confetti(0, 0, 20);
    expect(alive(low).length).toBe(Math.ceil(alive(full).length / 2));
    low.text(0, 0, '100');
    low.text(0, 0, '200');
    expect(alive(low).filter((p) => p.kind === 'text')).toHaveLength(2);
  });

  it('particles expire', () => {
    const ps = new ParticleSystem();
    ps.landing(0, 0, true);
    expect(alive(ps).length).toBeGreaterThan(0);
    for (let i = 0; i < 300; i++) ps.update(1 / 60);
    expect(alive(ps)).toHaveLength(0);
  });
});
