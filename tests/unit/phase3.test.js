import { describe, it, expect } from 'vitest';
import { LevelState } from '../../src/systems/LevelState.js';
import { Camera } from '../../src/engine/Camera.js';
import { TILE } from '../../src/engine/constants.js';
import { T } from '../../src/engine/Tiles.js';
import { validateLevel, LEVELS } from '../../src/systems/LevelManager.js';
import { analyzeReachability } from '../../src/systems/Reachability.js';
import { newProfile } from '../../src/systems/SaveSystem.js';
import { completeLevel, isWorldCleared, worldsCleared, worldProgress } from '../../src/systems/Progress.js';
import { DT, controls, flatArena, testLevel } from './helpers.js';

function steps(lv, n, ctl = controls()) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    lv.step(DT, typeof ctl === 'function' ? ctl(i) : ctl);
    for (const e of lv.drainEvents()) seen.push(e);
  }
  return seen;
}

/** Step until an event of `type` happens (or give up after `max` steps). */
function until(lv, type, max = 900, ctl = controls()) {
  for (let i = 0; i < max; i++) {
    lv.step(DT, ctl);
    const evs = lv.drainEvents();
    const hit = evs.find((e) => e.type === type);
    if (hit) return hit;
  }
  return null;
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

// ---------------------------------------------------------------- terrain
describe('Phase 3 terrain', () => {
  it('standing on thorns hurts Rishi and bounces him off them', () => {
    const lv = new LevelState(testLevel(flatArena((r) => (r[10] = '#'.repeat(10) + 'xxxx' + '#'.repeat(26))), [{ type: 'spawn', x: 3, y: 9 }]));
    stand(lv, 11, 9);
    const evs = steps(lv, 2).map((e) => e.type);
    expect(evs).toContain('hurt');
    expect(lv.player.hearts).toBe(lv.player.maxHearts - 1);
    expect(lv.player.vy).toBeLessThan(-200);
    expect(lv.player.onGround).toBe(false);
  });

  it('touching thorns from the side hurts and pushes Rishi away', () => {
    const lv = new LevelState(testLevel(flatArena((r) => (r[9] = '.'.repeat(12) + 'x' + '.'.repeat(27))), [{ type: 'spawn', x: 3, y: 9 }]));
    stand(lv, 10, 9);
    const evs = steps(lv, 60, controls({ right: true })).map((e) => e.type);
    expect(evs).toContain('hurt');
    expect(lv.player.hearts).toBe(lv.player.maxHearts - 1); // invulnerable after the first hit
  });

  it('the shine star makes thorns harmless (Rishi still bounces off)', () => {
    const lv = new LevelState(testLevel(flatArena((r) => (r[10] = '#'.repeat(10) + 'xxxx' + '#'.repeat(26))), [{ type: 'spawn', x: 3, y: 9 }]));
    lv.player.starT = 5;
    stand(lv, 11, 9);
    const evs = steps(lv, 2).map((e) => e.type);
    expect(evs).not.toContain('hurt');
    expect(lv.player.hearts).toBe(lv.player.maxHearts);
    expect(lv.player.vy).toBeLessThan(0);
  });

  it('canopy leaves are one-way: jump up through them and land on top', () => {
    const lv = new LevelState(testLevel(flatArena((r) => (r[7] = '.'.repeat(8) + '~~~~~~' + '.'.repeat(26))), [{ type: 'spawn', x: 3, y: 9 }]));
    stand(lv, 10, 9);
    steps(lv, 60, (i) => controls({ jump: true, jumpPressed: i === 0 }));
    steps(lv, 30);
    expect(lv.player.onGround).toBe(true);
    expect(lv.player.bottom).toBe(7 * TILE);
  });

  it('tree trunks are scenery: Rishi walks straight through them', () => {
    const lv = new LevelState(testLevel(flatArena((r) => (r[9] = '.'.repeat(12) + 'tt' + '.'.repeat(26))), [{ type: 'spawn', x: 3, y: 9 }]));
    stand(lv, 10, 9);
    steps(lv, 60, controls({ right: true }));
    expect(lv.player.x).toBeGreaterThan(15 * TILE);
  });
});

// ------------------------------------------------------------------- boss
/** 50 x 14 test keep: gates at columns 4 and 45, a safe ledge, the boss. */
function keep() {
  const rows = [];
  for (let y = 0; y < 14; y++) {
    let r = '.'.repeat(50).split('');
    if (y >= 12) r = r.map(() => '#');
    if (y <= 7) {
      r[4] = 'S';
      r[45] = 'S';
    } else if (y <= 11) {
      r[4] = '!';
      r[45] = '|';
    }
    if (y === 5) for (let x = 14; x <= 18; x++) r[x] = '='; // above the boss's leap
    rows.push(r.join(''));
  }
  const ents = [
    { type: 'spawn', x: 2, y: 11 },
    { type: 'boss', kind: 'thornhorn', x: 36, y: 11 },
    { type: 'goal', x: 47, y: 11 },
  ];
  return new LevelState({ ...testLevel(rows, ents), id: '1-4', arena: { x: 4, w: 42, trigger: 10 } });
}

function startFight(lv) {
  stand(lv, 12, 11);
  const evs = steps(lv, 1);
  return evs;
}

/** Park Rishi on the high ledge, out of the boss's way. */
function park(lv) {
  stand(lv, 16, 4);
  lv.player.invulnT = 0;
}

/** Drop Rishi onto the boss's back. */
function stomp(lv) {
  const p = lv.player;
  const b = lv.boss;
  p.x = b.cx - p.w / 2;
  p.y = b.y - p.h - 4;
  p.prevX = p.x;
  p.prevY = p.y;
  p.vy = 120;
  p.vx = 0;
  p.onGround = false;
  return steps(lv, 4);
}

describe('World 1 boss: Thornhorn', () => {
  it('sleeps until Rishi passes the trigger; then the gate shuts and the camera locks to the arena', () => {
    const lv = keep();
    expect(lv.bossFight).toBe('idle');
    steps(lv, 30);
    expect(lv.boss.state).toBe('sleep');
    expect(lv.map.get(4, 10)).toBe(T.GATE_OPEN);
    expect(lv.roomAt(lv.player.cx).id).toBe('main');
    const evs = startFight(lv).map((e) => e.type);
    expect(evs).toContain('bossstart');
    expect(lv.bossFight).toBe('active');
    expect(lv.boss.state).toBe('intro');
    for (let y = 8; y <= 11; y++) expect(lv.map.isSolid(4, y)).toBe(true); // entrance shut
    expect(lv.roomAt(lv.player.cx)).toEqual(lv.arena);
    expect(lv.arena.x0).toBe(4 * TILE);
    expect(lv.arena.x1).toBe(46 * TILE);
  });

  it('winds up, charges, slams into the wall and is left dizzy (stunned)', () => {
    const lv = keep();
    startFight(lv);
    park(lv);
    const states = new Set();
    let bonk = null;
    for (let i = 0; i < 900 && !bonk; i++) {
      lv.step(DT, controls());
      states.add(lv.boss.state);
      bonk = lv.drainEvents().find((e) => e.type === 'bossbonk');
    }
    expect(bonk).toBeTruthy();
    expect([...states]).toEqual(expect.arrayContaining(['intro', 'walk', 'windup', 'charge', 'stunned']));
    expect(lv.boss.state).toBe('stunned');
    expect(lv.boss.hp).toBe(3);
  });

  it('a stomp is one hit, Rishi bounces, and the reeling boss cannot be hit again at once', () => {
    const lv = keep();
    startFight(lv);
    park(lv);
    expect(until(lv, 'bossbonk')).toBeTruthy();
    const evs = stomp(lv).map((e) => e.type);
    expect(evs).toContain('bosshit');
    expect(lv.boss.hp).toBe(2);
    expect(lv.boss.state).toBe('hurt');
    expect(lv.player.vy).toBeLessThan(0);
    expect(lv.player.hearts).toBe(lv.player.maxHearts);
    stomp(lv);
    expect(lv.boss.hp).toBe(2); // still reeling: no second hit
  });

  it('touching the boss anywhere but its back hurts Rishi', () => {
    const lv = keep();
    startFight(lv);
    until(lv, 'never', 130); // through the intro roar
    expect(lv.boss.dangerous).toBe(true);
    const b = lv.boss;
    stand(lv, Math.floor(b.cx / TILE), 11);
    const evs = steps(lv, 2).map((e) => e.type);
    expect(evs).toContain('hurt');
    expect(b.hp).toBe(3);
  });

  it('every 4 sparks count as one hit (3 sparks only chip it)', () => {
    const lv = keep();
    startFight(lv);
    park(lv);
    until(lv, 'never', 130);
    const b = lv.boss;
    const shoot = () => {
      lv.spawnProjectile('spark', b.cx, b.y + b.h / 2, 0, 0);
      return steps(lv, 2).map((e) => e.type);
    };
    for (let i = 0; i < 3; i++) expect(shoot()).toContain('bosschip');
    expect(b.hp).toBe(3);
    expect(b.sparkHits).toBe(3);
    expect(shoot()).toContain('bosshit');
    expect(b.hp).toBe(2);
    expect(b.sparkHits).toBe(0);
  });

  it('touching it with the shine star counts as a hit', () => {
    const lv = keep();
    startFight(lv);
    until(lv, 'never', 130);
    const b = lv.boss;
    lv.player.starT = 5;
    stand(lv, Math.floor(b.cx / TILE), 11);
    const evs = steps(lv, 2).map((e) => e.type);
    expect(evs).toContain('bosshit');
    expect(evs).not.toContain('hurt');
    expect(b.hp).toBe(2);
  });

  it('once hurt it starts leaping; the landing sends two shockwaves that hurt and that sparks cannot stop', () => {
    const lv = keep();
    startFight(lv);
    park(lv);
    until(lv, 'bossbonk');
    stomp(lv);
    expect(lv.boss.hp).toBe(2);
    park(lv);
    const quake = until(lv, 'bossquake', 900);
    expect(quake).toBeTruthy();
    const waves = lv.projectiles.filter((q) => q.alive && q.kind === 'wave');
    expect(waves).toHaveLength(2);
    expect(Math.sign(waves[0].vx)).toBe(-Math.sign(waves[1].vx));
    // a spark fizzles against a wave
    const w = waves[0];
    lv.spawnProjectile('spark', w.cx, w.y + w.h / 2, 0, 0);
    steps(lv, 1);
    expect(w.alive).toBe(true);
    // a wave reaching Rishi hurts him
    stand(lv, Math.floor((w.cx + w.vx * 0.05) / TILE), 11);
    const hearts = lv.player.hearts;
    steps(lv, 20);
    expect(lv.player.hearts).toBeLessThan(hearts);
  });

  it('three stomps beat it: it falls away, the gates open, the camera unlocks, and the goal can be reached', () => {
    const lv = keep();
    startFight(lv);
    lv.player.invulnT = 9999; // only the stomps matter here
    let hits = 0;
    for (let guard = 0; guard < 6000 && lv.boss.alive; guard++) {
      if (lv.boss.vulnerable && (lv.boss.state === 'stunned' || lv.boss.state === 'walk')) {
        const evs = stomp(lv).map((e) => e.type);
        if (evs.includes('bosshit') || evs.includes('bossdefeat')) hits++;
      } else steps(lv, 1);
    }
    expect(hits).toBe(3);
    expect(lv.boss.state).toBe('defeated');
    expect(lv.projectiles.filter((q) => q.alive && !q.friendly)).toHaveLength(0);
    expect(until(lv, 'bossdefeated', 400)).toBeTruthy();
    expect(lv.bossFight).toBe('won');
    expect(lv.map.countTiles(T.GATE)).toBe(0);
    expect(lv.roomAt(lv.player.cx).id).toBe('main');
    stand(lv, 47, 11);
    steps(lv, 1);
    expect(lv.status).toBe('complete');
  });

  it('the goal behind the exit gate cannot be reached while the boss lives', () => {
    const lv = keep();
    startFight(lv);
    park(lv);
    lv.player.invulnT = 9999;
    stand(lv, 43, 11);
    steps(lv, 120, controls({ right: true }));
    expect(lv.player.x + lv.player.w).toBeLessThanOrEqual(45 * TILE + 0.01);
    expect(lv.status).toBe('playing');
  });
});

// ------------------------------------------- fairness: play it for real
/**
 * A scripted player that only presses buttons (no teleports, no powers):
 * keeps its distance, jumps over charges and shockwaves, and stomps the boss
 * while it is dizzy. If this simple bot wins, the fight is fair for plain Rishi.
 */
function playBossWithInputOnly() {
  const lv = new LevelState(LEVELS['1-4'], { checkpointId: 'keep' });
  const p = lv.player;
  let jumpHold = 0;
  const log = [];
  for (let f = 0; f < 60 * 120; f++) {
    const b = lv.boss;
    const c = controls();
    if (lv.bossFight !== 'active' || !b.alive) {
      c.right = true; // walk in / walk to the goal
    } else {
      const dx = b.cx - p.cx;
      const dist = Math.abs(dx);
      const toward = Math.sign(dx) || 1;
      let jump = false;
      let dir = 0;
      const waveNear = lv.projectiles.some((q) => q.alive && q.kind === 'wave' && Math.abs(q.cx - p.cx) < 46 && Math.sign(q.vx) === Math.sign(p.cx - q.cx));
      const a = lv.arena;
      const roomBehind = toward > 0 ? p.x - a.x0 - 16 : a.x1 - 16 - (p.x + p.w);
      if (b.state === 'stunned') {
        dir = !p.onGround && dist < 4 ? 0 : toward;
        if (dist < 44 && p.onGround) jump = true;
      } else if (b.state === 'charge') {
        const coming = Math.sign(b.vx) === Math.sign(p.cx - b.cx);
        if (coming && dist < 75) jump = true;
      } else {
        // keep a safe distance; if cornered, hop over it
        if (dist < 110) dir = -toward;
        if (roomBehind < 24 && dist < 70 && b.onGround) {
          dir = toward;
          jump = true;
        }
      }
      if (!p.onGround && b.state !== 'stunned' && b.state !== 'charge' && dist < 60) dir = roomBehind < 24 ? toward : -toward;
      if (waveNear && p.onGround) jump = true;
      if (jump && p.onGround) jumpHold = 40;
      c.left = dir < 0;
      c.right = dir > 0;
      c.run = true;
      c.jump = jumpHold > 0;
      c.jumpPressed = jumpHold === 40;
      if (jumpHold > 0) jumpHold--;
    }
    lv.step(DT, c);
    for (const e of lv.drainEvents()) if (['bosshit', 'bossdefeat', 'hurt', 'death', 'goal'].includes(e.type)) log.push(`${(f / 60).toFixed(1)}s ${e.type}${e.hp !== undefined ? ' hp' + e.hp : ''} hearts=${p.hearts}`);
    if (lv.status !== 'playing') break;
  }
  return { status: lv.status, log, hp: lv.boss.hp };
}


describe('Thornhorn can be beaten with controller input only', () => {
  it('a plain Rishi (no powers) wins the real 1-4 arena fight and reaches the goal', () => {
    const r = playBossWithInputOnly();
    expect(r.log.filter((l) => l.includes('bosshit')).length).toBe(2);
    expect(r.log.some((l) => l.includes('bossdefeat'))).toBe(true);
    expect(r.status).toBe('complete');
  });
});

// --------------------------------------------------------------- camera
describe('camera glides into a boss arena', () => {
  it('moves smoothly instead of jumping when the bounds tighten', () => {
    const cam = new Camera(320, 200);
    cam.setBounds(4000, 300, 0);
    const p = { cx: 900, bottom: 250, y: 218, vx: 0, onGround: true, facing: 1 };
    cam.snapTo(p);
    const before = cam.x;
    cam.setBounds(2000, 300, 1000, true); // arena starts at x=1000
    let maxStep = 0;
    let last = cam.x;
    for (let i = 0; i < 90; i++) {
      cam.update(DT, p);
      maxStep = Math.max(maxStep, Math.abs(cam.x - last));
      last = cam.x;
    }
    expect(before).toBeLessThan(1000);
    expect(cam.x).toBe(1000);
    expect(maxStep).toBeLessThanOrEqual(6.01);
  });
});

// ----------------------------------------------------- validation & reach
describe('validator and reachability (Phase 3)', () => {
  const base = () => structuredClone(LEVELS['1-4']);

  it('the real 1-4 passes and its arena is reachable', () => {
    expect(validateLevel(base()).errors).toEqual([]);
    const r = analyzeReachability(base());
    expect(r.hasBoss).toBe(true);
    expect(r.reachedArena).toBe(true);
    expect(r.reachedGoal).toBe(true);
  });

  it('a world-ending level without a boss is an error', () => {
    const l = base();
    l.entities = l.entities.filter((e) => e.type !== 'boss');
    expect(validateLevel(l).errors.join()).toMatch(/needs a boss/);
  });

  it('a too-narrow arena, a boss outside it or a goal inside it are errors', () => {
    const l = base();
    l.arena = { ...l.arena, w: 20 };
    expect(validateLevel(l).errors.join()).toMatch(/at least 36 tiles/);
    const l2 = base();
    l2.entities.find((e) => e.type === 'boss').x = 50;
    expect(validateLevel(l2).errors.join()).toMatch(/inside its arena/);
    const l3 = base();
    l3.entities.find((e) => e.type === 'goal').x = l3.arena.x + 20;
    expect(validateLevel(l3).errors.join()).toMatch(/beyond the arena exit/);
  });

  it('unknown boss kinds and stray gates are errors', () => {
    const l = base();
    l.entities.find((e) => e.type === 'boss').kind = 'dragon';
    expect(validateLevel(l).errors.join()).toMatch(/unknown boss kind/);
    const l2 = structuredClone(LEVELS['1-1']);
    l2.rows[5] = '|' + l2.rows[5].slice(1);
    expect(validateLevel(l2).errors.join()).toMatch(/gates are only for boss arenas/);
  });

  it('reachability never routes Rishi over thorns', () => {
    const rows = [];
    for (let y = 0; y < 14; y++) rows.push('.'.repeat(40));
    rows[12] = '#'.repeat(10) + 'x'.repeat(12) + '#'.repeat(18); // 12 tiles of bramble: too wide to jump
    rows[13] = '#'.repeat(40);
    const level = testLevel(rows, [{ type: 'spawn', x: 2, y: 11 }, { type: 'goal', x: 35, y: 11 }]);
    expect(analyzeReachability(level).reachedGoal).toBe(false);
    rows[12] = '#'.repeat(10) + 'xxx' + '#'.repeat(27); // 3 tiles: a jump clears it
    expect(analyzeReachability(testLevel(rows, level.entities)).reachedGoal).toBe(true);
  });
});

// ------------------------------------------------------------ progression
describe('world progression', () => {
  it('beating the boss level clears the world and unlocks the next world', () => {
    const p = newProfile(1);
    for (const id of ['1-1', '1-2', '1-3']) completeLevel(p, id, 60, { coins: 0, score: 0, lives: 5 }, 0);
    expect(worldProgress(p, 1)).toBe(3);
    expect(isWorldCleared(p, 1)).toBe(false);
    expect(p.unlockedLevels).toContain('1-4');
    const r = completeLevel(p, '1-4', 90, { coins: 0, score: 0, lives: 5 }, 0);
    expect(r.next).toBe('2-1');
    expect(p.unlockedLevels).toContain('2-1');
    expect(isWorldCleared(p, 1)).toBe(true);
    expect(worldsCleared(p)).toEqual([1]);
    expect(worldProgress(p, 1)).toBe(4);
    expect(p.currentLevel).toBe('2-1');
    expect(p.currentWorld).toBe(2);
  });

  it('all of World 1 is built and in order', () => {
    for (const id of ['1-1', '1-2', '1-3', '1-4']) expect(LEVELS[id]).toBeTruthy();
    expect(LEVELS['1-4'].entities.some((e) => e.type === 'boss')).toBe(true);
  });
});
