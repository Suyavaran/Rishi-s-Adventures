import { describe, it, expect } from 'vitest';
import { LevelState } from '../../src/systems/LevelState.js';
import { TILE, PLAYER_PHYSICS as P } from '../../src/engine/constants.js';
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
const level = (rows, extra = {}, ents = spawn) =>
  Array.isArray(extra) ? new LevelState(testLevel(rows, extra)) : new LevelState({ ...testLevel(rows, ents), ...extra });

// ---------------------------------------------------------------- water
describe('Phase 4: swimming and currents', () => {
  const pool = () => level(flatArena(), { water: [{ x: 0, y: 2, w: 40, h: 8 }] });

  it('Rishi sinks slowly in water and each JUMP press is a swim stroke upward', () => {
    const lv = pool();
    stand(lv, 10, 6);
    lv.player.onGround = false;
    steps(lv, 30);
    expect(lv.player.swimming).toBe(true);
    expect(lv.player.vy).toBeLessThanOrEqual(P.swimMaxSink + 0.01);
    const y0 = lv.player.y;
    const evs = steps(lv, 20, (i) => controls({ jump: true, jumpPressed: i === 0 })).map((e) => e.type);
    expect(evs).toContain('swim');
    expect(lv.player.y).toBeLessThan(y0 - 8);
  });

  it('swimming is slower than walking', () => {
    const lv = pool();
    stand(lv, 10, 6);
    lv.player.onGround = false;
    steps(lv, 60, controls({ right: true, run: true }));
    expect(Math.abs(lv.player.vx)).toBeLessThanOrEqual(P.swimRunSpeed + 0.01);
  });

  it('jumping at the surface leaps out of the water onto a ledge', () => {
    // pool from row 4 down; ledge at row 3 (top surface y=48) to the right
    const lv = level(
      flatArena((r) => {
        r[3] = '.'.repeat(20) + '#'.repeat(20);
        for (let y = 4; y < 10; y++) r[y] = '.'.repeat(20) + '#'.repeat(20);
      }),
      { water: [{ x: 0, y: 4, w: 20, h: 6 }] },
    );
    stand(lv, 17, 9);
    lv.player.onGround = false;
    // swim up to the surface, then jump out towards the ledge
    let out = false;
    for (let i = 0; i < 400 && !out; i++) {
      const c = controls({ right: lv.player.y < 40, jump: true, jumpPressed: i % 12 === 0 });
      lv.step(DT, c);
      lv.drainEvents();
      if (lv.player.onGround && lv.player.x > 20 * TILE) out = true;
    }
    expect(out).toBe(true);
  });

  it('a current pushes Rishi along', () => {
    const lv = level(flatArena(), { water: [{ x: 0, y: 2, w: 40, h: 8, flow: 'right' }] });
    stand(lv, 10, 6);
    lv.player.onGround = false;
    const x0 = lv.player.x;
    steps(lv, 60);
    expect(lv.player.x - x0).toBeGreaterThan(P.currentSpeed * 0.8);
  });
});

// ---------------------------------------------------------------- ice / sand / lava
describe('Phase 4: ice, quicksand, lava', () => {
  it('ice is slippery: Rishi slides much further after letting go', () => {
    const slide = (ground) => {
      const lv = level(flatArena((r) => (r[10] = ground.repeat(40))));
      stand(lv, 5, 9);
      steps(lv, 60, controls({ right: true }));
      const x0 = lv.player.x;
      steps(lv, 90);
      return lv.player.x - x0;
    };
    const ice = slide('k');
    const dirt = slide('#');
    expect(ice).toBeGreaterThan(dirt * 4);
    expect(ice).toBeGreaterThan(48);
  });

  it('quicksand: Rishi sinks slowly, can hop out, and is lost if he sinks under', () => {
    const rows = flatArena((r) => {
      r[8] = '.'.repeat(10) + 'qqqqq' + '.'.repeat(25);
      r[9] = '.'.repeat(10) + 'qqqqq' + '.'.repeat(25);
      r[10] = '#'.repeat(10) + 'qqqqq' + '#'.repeat(25);
      r[11] = '#'.repeat(40);
    });
    const lv = level(rows);
    stand(lv, 12, 7);
    lv.player.onGround = false;
    steps(lv, 20);
    expect(lv.player.inSand).toBe(true);
    expect(lv.player.vy).toBeLessThanOrEqual(P.sandSink + 0.01);
    // keep hopping: stays alive
    steps(lv, 120, (i) => controls({ jump: true, jumpPressed: i % 20 === 0 }));
    expect(lv.status).toBe('playing');
    // stop hopping: sinks under
    const evs = steps(lv, 400).map((e) => e.type);
    expect(evs).toContain('sandsink');
    expect(['dying', 'dead']).toContain(lv.status);
  });

  it('lava is fatal on touch, even with the star', () => {
    const lv = level(flatArena((r) => (r[10] = '#'.repeat(10) + 'vvvv' + '#'.repeat(26))));
    stand(lv, 8, 9);
    lv.player.starT = 5;
    const evs = steps(lv, 60, controls({ right: true })).map((e) => e.type);
    expect(evs).toContain('lavaburn');
    expect(lv.status).toBe('dying');
  });
});

// ---------------------------------------------------------------- vines / bounce / wind
describe('Phase 4: vines, mushrooms, wind', () => {
  const vineRows = () =>
    flatArena((r) => {
      for (let y = 2; y < 10; y++) r[y] = '.'.repeat(10) + 'V' + '.'.repeat(29);
      r[2] = '.'.repeat(10) + 'V' + '#'.repeat(29);
    });

  it('holding JUMP grabs a vine and climbs it; JUMP + direction leaps off', () => {
    const lv = level(vineRows());
    stand(lv, 9, 9);
    // jump at the vine holding JUMP (and RIGHT until the grab)
    for (let i = 0; i < 60 && !lv.player.climbing; i++) steps(lv, 1, controls({ jump: true, jumpPressed: i === 0, right: true }));
    expect(lv.player.climbing).toBe(true);
    const y0 = lv.player.y;
    steps(lv, 30, controls({ jump: true }));
    expect(lv.player.y).toBeLessThan(y0 - 30);
    expect(lv.player.vx).toBe(0);
    // never above the top of the vine
    steps(lv, 200, controls({ jump: true }));
    expect(lv.player.y + lv.player.h * 0.4).toBeGreaterThanOrEqual(2 * TILE);
    // leap off to the right onto the ledge (row 2 top = y 32)
    steps(lv, 1, controls({ right: true, jumpPressed: true, jump: true }));
    expect(lv.player.climbing).toBe(false);
    steps(lv, 90, controls({ right: true, jump: true }));
    expect(lv.player.onGround).toBe(true);
    expect(lv.player.bottom).toBe(2 * TILE);
  });

  it('a bouncy mushroom launches Rishi, higher with JUMP held', () => {
    const peak = (held) => {
      const lv = level(flatArena((r) => (r[9] = '.'.repeat(12) + 'm' + '.'.repeat(27))));
      stand(lv, 12, 7);
      lv.player.onGround = false;
      let top = lv.player.y;
      let bounced = false;
      for (let i = 0; i < 120; i++) {
        lv.step(DT, controls({ jump: held }));
        if (lv.drainEvents().some((e) => e.type === 'bounce')) bounced = true;
        top = Math.min(top, lv.player.y);
      }
      expect(bounced).toBe(true);
      return 8 * TILE - top;
    };
    const low = peak(false);
    const high = peak(true);
    expect(low).toBeGreaterThan(4 * TILE);
    expect(high).toBeGreaterThan(low + 2 * TILE);
  });

  it('wind gusts push Rishi, with calm gaps in between', () => {
    const lv = level(flatArena(), { wind: { speed: -60, period: 4, duty: 0.5 } });
    stand(lv, 20, 9);
    expect(lv.windAt(0.1)).toBe(0);
    expect(lv.windWarning(0.1)).toBe(true);
    expect(lv.windAt(1.5)).toBe(-60);
    expect(lv.windAt(3.5)).toBe(0);
    const x0 = lv.player.x;
    steps(lv, 120); // 0..2 s: calm then gust
    expect(lv.player.x).toBeLessThan(x0 - 30);
  });
});

// ---------------------------------------------------------------- enemies
describe('Phase 4: new enemies', () => {
  it('a stalactite shakes, drops when Rishi walks under it, hurts him and shatters', () => {
    const lv = level(flatArena((r) => (r[3] = '#'.repeat(40))), [...spawn, { type: 'enemy', kind: 'stalactite', x: 12, y: 4 }]);
    stand(lv, 12, 9);
    const evs = steps(lv, 120).map((e) => e.type);
    expect(evs).toContain('hurt');
    // walking past quickly: it drops behind Rishi and shatters on the floor
    const lv2 = level(flatArena((r) => (r[3] = '#'.repeat(40))), [...spawn, { type: 'enemy', kind: 'stalactite', x: 12, y: 4 }]);
    stand(lv2, 4, 9);
    const e2 = steps(lv2, 150, controls({ right: true, run: true })).map((e) => e.type);
    expect(e2).toContain('shatter');
  });

  it('a crystal bat swoops down at Rishi from the ceiling', () => {
    const lv = level(flatArena((r) => (r[3] = '#'.repeat(40))), [...spawn, { type: 'enemy', kind: 'crystalbat', x: 14, y: 4 }]);
    stand(lv, 10, 9);
    const bat = lv.enemies[0];
    const y0 = bat.y;
    steps(lv, 30);
    expect(bat.mode).not.toBe('hang');
    expect(bat.y).toBeGreaterThan(y0 + 20);
  });

  it('an ember knight needs two stomps (the first knocks its helmet off) and shrugs off sparks', () => {
    const lv = level(flatArena(), [...spawn, { type: 'enemy', kind: 'emberknight', x: 14, y: 9 }]);
    const k = lv.enemies[0];
    k.active = true;
    const drop = () => {
      const p = lv.player;
      p.x = k.cx - p.w / 2;
      p.y = k.y - p.h - 4;
      p.prevY = p.y - 2;
      p.vy = 120;
      p.onGround = false;
      return steps(lv, 2).map((e) => e.type);
    };
    expect(drop()).toContain('clank');
    expect(k.alive).toBe(true);
    expect(k.mode).toBe('bare');
    stand(lv, 30, 9); // step away while it recovers
    steps(lv, 30);
    const second = drop();
    expect(second, JSON.stringify({ k: [k.x, k.y, k.state], p: [lv.player.x, lv.player.y, lv.player.hearts] })).toContain('stomp');
    expect(k.alive).toBe(false);
    // shield: a spark fizzles on a fresh knight
    const lv2 = level(flatArena(), [...spawn, { type: 'enemy', kind: 'emberknight', x: 8, y: 9 }]);
    lv2.enemies[0].active = true;
    lv2.spawnProjectile('spark', lv2.enemies[0].cx, lv2.enemies[0].y + 6, 0, 0);
    steps(lv2, 2);
    expect(lv2.enemies[0].alive).toBe(true);
  });

  it('flame wisps and jellybells sting a normal stomp; wisps are fireproof', () => {
    for (const kind of ['flamewisp', 'jellybell']) {
      const lv = level(flatArena(), [...spawn, { type: 'enemy', kind, x: 14, y: 7 }]);
      const e = lv.enemies[0];
      e.active = true;
      e.cfg = { ...e.cfg, amp: 0, speed: 0 };
      const p = lv.player;
      p.x = e.cx - p.w / 2;
      p.y = e.y - p.h - 2;
      p.prevY = p.y - 2;
      p.vy = 150;
      p.onGround = false;
      expect(steps(lv, 2).map((q) => q.type)).toContain('hurt');
      expect(e.alive).toBe(true);
    }
    const lv = level(flatArena(), [...spawn, { type: 'enemy', kind: 'flamewisp', x: 8, y: 7 }]);
    lv.enemies[0].active = true;
    lv.spawnProjectile('spark', lv.enemies[0].cx, lv.enemies[0].y + 6, 0, 0);
    steps(lv, 2);
    expect(lv.enemies[0].alive).toBe(true);
  });
});

// ---------------------------------------------------------------- traps
describe('Phase 4: traps', () => {
  it('a spinner turns and its spiked balls hurt Rishi', () => {
    const lv = level(flatArena((r) => (r[6] = '.'.repeat(14) + 'S' + '.'.repeat(25))), [...spawn, { type: 'trap', kind: 'spinner', x: 14, y: 6, length: 4, speed: 2 }]);
    stand(lv, 14, 9);
    const evs = steps(lv, 240).map((e) => e.type);
    expect(evs).toContain('hurt');
  });

  it('a crusher slams down when Rishi is under it, and can be stood on', () => {
    const lv = level(flatArena(), [...spawn, { type: 'trap', kind: 'crusher', x: 14, y: 2 }]);
    stand(lv, 14, 9);
    const evs = steps(lv, 90).map((e) => e.type);
    expect(evs).toContain('crush');
    expect(evs).toContain('hurt');
    // standing on top of the resting crusher is safe
    const lv2 = level(flatArena(), [...spawn, { type: 'trap', kind: 'crusher', x: 14, y: 8 }]);
    const c = lv2.traps[0];
    const p = lv2.player;
    p.x = c.x + 8;
    p.y = c.y - p.h - 6;
    p.onGround = false;
    const e2 = steps(lv2, 60).map((e) => e.type);
    expect(e2).not.toContain('hurt');
    expect(p.onGround).toBe(true);
    expect(p.bottom).toBe(c.y);
  });

  it('a flame jet only hurts while it is firing', () => {
    const lv = level(flatArena((r) => (r[10] = '#'.repeat(14) + 'S' + '#'.repeat(25))), [...spawn, { type: 'trap', kind: 'flamejet', x: 14, y: 10, length: 3, on: 1, off: 1, phase: 0 }]);
    const jet = lv.traps[0];
    stand(lv, 14, 9);
    expect(jet.jetState).toBe('off');
    expect(steps(lv, 20).map((e) => e.type)).not.toContain('hurt');
    expect(steps(lv, 70).map((e) => e.type)).toContain('hurt');
  });

  it('a lava bubble leaps out of the lava and falls back', () => {
    const lv = level(flatArena((r) => (r[10] = '#'.repeat(10) + 'vvvv' + '#'.repeat(26))), [...spawn, { type: 'trap', kind: 'lavabubble', x: 12, y: 10, height: 4, every: 1 }]);
    const b = lv.traps[0];
    let top = b.y;
    for (let i = 0; i < 120; i++) {
      lv.step(DT, controls());
      top = Math.min(top, b.y);
    }
    expect(b.baseY - top).toBeGreaterThan(3.5 * TILE);
  });
});

// ---------------------------------------------------------------- reachability
import { analyzeReachability } from '../../src/systems/Reachability.js';
import { validateLevel } from '../../src/systems/LevelManager.js';

describe('Phase 4: reachability and validation', () => {
  const lvl = (rows, extra = {}, ents = []) => ({
    id: '2-1',
    name: 'T',
    theme: 'cave',
    music: 'cave',
    rows,
    entities: [{ type: 'spawn', x: 2, y: 9 }, { type: 'checkpoint', id: 'a', x: 4, y: 9 }, ...ents],
    ...extra,
  });

  it('a goal reachable only by swimming through an underwater tunnel is found', () => {
    // wall at col 20 blocks the surface; a tunnel under it at rows 8-9
    const rows = flatArena((r) => {
      for (let y = 0; y < 8; y++) r[y] = '.'.repeat(20) + '#' + '.'.repeat(19);
      r[10] = '#'.repeat(10) + '.'.repeat(20) + '#'.repeat(10);
      r[11] = '#'.repeat(40);
    });
    rows[11] = '#'.repeat(10) + '.'.repeat(20) + '#'.repeat(10); // bottomless without water
    const L = lvl(rows, { water: [{ x: 10, y: 5, w: 20, h: 7 }] }, [{ type: 'goal', x: 36, y: 9 }]);
    expect(analyzeReachability(L).reachedGoal).toBe(true);
    const dry = lvl(rows, {}, [{ type: 'goal', x: 36, y: 9 }]);
    expect(analyzeReachability(dry).reachedGoal).toBe(false);
  });

  it('a ledge reachable only by climbing a vine is found', () => {
    const rows = flatArena((r) => {
      r[2] = '.'.repeat(10) + 'V' + '#'.repeat(29);
      for (let y = 3; y < 10; y++) r[y] = '.'.repeat(10) + 'V' + '.'.repeat(29);
    });
    const L = lvl(rows, {}, [{ type: 'goal', x: 30, y: 1 }]);
    expect(analyzeReachability(L).reachedGoal).toBe(true);
    const bare = lvl(rows.map((r) => r.replace(/V/g, '.')), {}, [{ type: 'goal', x: 30, y: 1 }]);
    expect(analyzeReachability(bare).reachedGoal).toBe(false);
  });

  it('a bouncy mushroom makes a high ledge reachable; lava blocks a route', () => {
    const rows = flatArena((r) => {
      r[2] = '.'.repeat(16) + '#'.repeat(24);
      r[9] = '.'.repeat(13) + 'm' + '.'.repeat(26);
    });
    expect(analyzeReachability(lvl(rows, {}, [{ type: 'goal', x: 30, y: 1 }])).reachedGoal).toBe(true);
    const lava = flatArena((r) => (r[10] = '#'.repeat(10) + 'v'.repeat(12) + '#'.repeat(18)));
    expect(analyzeReachability(lvl(lava, {}, [{ type: 'goal', x: 34, y: 9 }])).reachedGoal).toBe(false);
  });

  it('the validator checks water, wind and traps', () => {
    const rows = flatArena();
    const ok = lvl(rows, { water: [{ x: 1, y: 5, w: 5, h: 4, flow: 'left' }], wind: { speed: -50, period: 4 } }, [
      { type: 'goal', x: 34, y: 9 },
      { type: 'trap', kind: 'crusher', x: 20, y: 3 },
    ]);
    expect(validateLevel(ok).errors).toEqual([]);
    const bad = lvl(rows, { water: [{ x: 38, y: 5, w: 5, h: 4, flow: 'sideways' }], wind: { speed: 'x' } }, [
      { type: 'goal', x: 34, y: 9 },
      { type: 'trap', kind: 'laser', x: 20, y: 3 },
      { type: 'trap', kind: 'lavabubble', x: 22, y: 9 },
    ]);
    const errs = validateLevel(bad).errors.join('\n');
    expect(errs).toMatch(/water rect leaves the map/);
    expect(errs).toMatch(/unknown water flow/);
    expect(errs).toMatch(/wind needs/);
    expect(errs).toMatch(/unknown trap kind "laser"/);
    expect(errs).toMatch(/must sit in lava/);
  });
});

// ---------------------------------------------------------------- bosses
describe('Phase 4: bosses of Worlds 2-8', () => {
  /** A boss arena 50 wide with a ceiling, gates at cols 4/45. */
  const arena = (kind) => {
    const rows = [];
    for (let y = 0; y < 16; y++) {
      let r = '.'.repeat(50).split('');
      if (y === 0 || y >= 14) r = r.map(() => '#');
      if (y <= 9) {
        r[4] = 'S';
        r[45] = 'S';
      } else if (y <= 13) {
        r[4] = '!';
        r[45] = '|';
      }
      rows.push(r.join(''));
    }
    const ents = [
      { type: 'spawn', x: 2, y: 13 },
      { type: 'boss', kind, x: 36, y: 13 },
      { type: 'goal', x: 47, y: 13 },
    ];
    return new LevelState({ ...testLevel(rows, ents), id: '2-4', arena: { x: 4, w: 42, trigger: 10 } });
  };
  const dropOn = (lv) => {
    const b = lv.boss;
    const p = lv.player;
    p.x = b.cx - p.w / 2;
    p.y = b.y - p.h - 4;
    p.prevY = p.y - 2;
    p.vy = 120;
    p.onGround = false;
    return steps(lv, 3).map((e) => e.type);
  };
  const REST = ['tired', 'stunned'];
  const EXPECT = {
    geodon: ['hop', 'tired'],
    kheprax: ['burrowed', 'erupt', 'tired'],
    pinchwell: ['shoot', 'hop', 'tired'],
    hootshade: ['hover', 'swoop', 'perch', 'tired'],
    frostfang: ['charge', 'stunned'],
    stormbeak: ['hover', 'swoop', 'perch', 'tired'],
    magmaw: ['charge', 'stunned', 'shoot', 'leap', 'hop'],
  };

  for (const [kind, states] of Object.entries(EXPECT)) {
    it(`${kind}: wakes, runs its moves, and is beaten by stomps in its rest windows`, () => {
      const lv = arena(kind);
      stand(lv, 12, 13);
      const evs = steps(lv, 2).map((e) => e.type);
      expect(evs).toContain('bossstart');
      const b = lv.boss;
      const seen = new Set();
      const shots = new Set();
      let hits = 0;
      for (let i = 0; i < 60 * 90 && b.alive; i++) {
        // Rishi waits safely at the side, invulnerable for the test
        const p = lv.player;
        p.invulnT = 10;
        if (REST.includes(b.state) && b.stateT > 0.2 && !b.guarded) {
          const e = dropOn(lv);
          if (e.includes('bosshit') || e.includes('bossdefeat')) hits++;
        } else {
          stand(lv, b.cx < 25 * TILE ? 40 : 8, 13);
          steps(lv, 1);
        }
        seen.add(b.state);
        for (const q of lv.projectiles) if (!q.friendly) shots.add(q.kind);
        expect(b.x).toBeGreaterThanOrEqual(lv.arena.x0 - 0.01);
        expect(b.x + b.w).toBeLessThanOrEqual(lv.arena.x1 + 0.01);
      }
      for (const s of states) expect([...seen], `${kind} should ${s}`).toContain(s);
      expect(b.alive).toBe(false);
      expect(hits).toBe(b.maxHp);
      if (b.cfg.shot || b.cfg.drop || b.cfg.rocks) expect(shots.size).toBeGreaterThan(0);
      steps(lv, 300);
      expect(lv.bossFight).toBe('won');
    });
  }

  it('stomping a guarded boss (spikes out) hurts Rishi instead', () => {
    const lv = arena('geodon');
    stand(lv, 12, 13);
    steps(lv, 2);
    const b = lv.boss;
    for (let i = 0; i < 600 && b.state !== 'walk'; i++) steps(lv, 1);
    expect(b.guarded).toBe(true);
    const hp = b.hp;
    const evs = dropOn(lv);
    expect(evs).toContain('hurt');
    expect(evs).toContain('bossguard');
    expect(b.hp).toBe(hp);
    // sparks are blocked too
    expect(b.sparkHit(0)).toBe('blocked');
  });

  it('the final boss has 5 hits and its own music', () => {
    const lv = arena('magmaw');
    expect(lv.boss.maxHp).toBe(5);
    expect(lv.boss.cfg.music).toBe('fortress');
  });
});

describe('Phase 4: all eight worlds are built', () => {
  it('32 levels, four per world, each world in its own theme with a boss finale', async () => {
    const { LEVELS, WORLDS } = await import('../../src/systems/LevelManager.js');
    expect(WORLDS).toHaveLength(8);
    expect(Object.keys(LEVELS)).toHaveLength(32);
    const themes = new Set();
    for (const w of WORLDS) {
      expect(w.levels).toHaveLength(4);
      const ts = new Set(w.levels.map((id) => LEVELS[id].theme || 'meadow'));
      expect(ts.size).toBe(1);
      themes.add([...ts][0]);
      const last = LEVELS[w.levels[3]];
      expect(last.entities.some((e) => e.type === 'boss')).toBe(true);
    }
    expect(themes.size).toBe(8);
  });

  it('the validator accepts known backdrops and rejects unknown ones', async () => {
    const { LEVELS, validateLevel } = await import('../../src/systems/LevelManager.js');
    const l = structuredClone(LEVELS['4-2']);
    expect(l.background).toBe('underwater');
    expect(validateLevel(l).errors).toEqual([]);
    l.background = 'moonbase';
    expect(validateLevel(l).errors.join()).toMatch(/background/);
  });
});
