import { describe, it, expect } from 'vitest';
import { LevelState } from '../../src/systems/LevelState.js';
import { TILE, PLAYER_PHYSICS as P, SCORE } from '../../src/engine/constants.js';
import { T } from '../../src/engine/Tiles.js';
import { DT, controls, flatArena, testLevel } from './helpers.js';

function arena(entities, mod) {
  const rows = flatArena(mod);
  return testLevel(rows, [
    { type: 'spawn', x: 2, y: 9 },
    { type: 'checkpoint', id: 'cp', x: 20, y: 9 },
    { type: 'goal', x: 36, y: 9 },
    ...entities,
  ]);
}

function steps(level, n, ctl = controls()) {
  for (let i = 0; i < n; i++) level.step(DT, typeof ctl === 'function' ? ctl(i) : ctl);
}

/** Drop Rishi from above onto the enemy. */
function dropOn(level, enemy, over = {}) {
  const p = level.player;
  p.x = enemy.x + enemy.w / 2 - p.w / 2;
  p.y = enemy.y - p.h - 24;
  p.prevY = p.y;
  p.vy = 200;
  p.onGround = false;
  Object.assign(p, over);
}

describe('enemies', () => {
  it('stomping a grumbug defeats it and bounces Rishi', () => {
    const lv = new LevelState(arena([{ type: 'enemy', kind: 'grumbug', x: 8, y: 9 }]));
    const e = lv.enemies[0];
    steps(lv, 1);
    dropOn(lv, e);
    let bounced = false;
    for (let i = 0; i < 20; i++) {
      lv.step(DT, controls());
      if (lv.player.vy < 0) bounced = true;
      if (e.state !== 'alive') break;
    }
    expect(e.state).toBe('squashed');
    expect(bounced || lv.player.vy < 0).toBe(true);
    expect(lv.player.hearts).toBe(P.maxHearts);
    expect(lv.stats.score).toBe(SCORE.stompChain[0]);
    expect(lv.drainEvents().some((ev) => ev.type === 'stomp')).toBe(true);
  });

  it('holding jump during a stomp gives a higher bounce', () => {
    const a = new LevelState(arena([{ type: 'enemy', kind: 'grumbug', x: 8, y: 9 }]));
    const b = new LevelState(arena([{ type: 'enemy', kind: 'grumbug', x: 8, y: 9 }]));
    for (const [lv, held] of [[a, false], [b, true]]) {
      steps(lv, 1);
      dropOn(lv, lv.enemies[0]);
      for (let i = 0; i < 20 && lv.enemies[0].alive; i++) lv.step(DT, controls({ jump: held }));
    }
    expect(b.player.vy).toBeLessThan(a.player.vy);
  });

  it('touching an enemy from the side costs a heart and grants invulnerability', () => {
    const lv = new LevelState(arena([{ type: 'enemy', kind: 'grumbug', x: 5, y: 9 }]));
    steps(lv, 90, controls({ right: true }));
    expect(lv.player.hearts).toBe(P.maxHearts - 1);
    expect(lv.player.invulnT).toBeGreaterThan(0);
    expect(lv.drainEvents().some((e) => e.type === 'hurt')).toBe(true);
    // still overlapping during invulnerability: no further damage
    const h = lv.player.hearts;
    steps(lv, 30);
    expect(lv.player.hearts).toBe(h);
  });

  it('invulnerability wears off after the configured time', () => {
    const lv = new LevelState(arena([]));
    lv.player.hurt();
    expect(lv.player.invulnerable).toBe(true);
    steps(lv, Math.ceil(P.invulnTime / DT) + 2);
    expect(lv.player.invulnerable).toBe(false);
  });

  it('losing the last heart starts the death sequence and costs a life', () => {
    const lv = new LevelState(arena([]), { stats: { coins: 0, score: 0, lives: 3 } });
    lv.player.hearts = 1;
    lv.hurtPlayer();
    expect(lv.status).toBe('dying');
    steps(lv, 200);
    expect(lv.status).toBe('dead');
    expect(lv.stats.lives).toBe(2);
  });

  it('a normal stomp on a spiky pricklet hurts Rishi; a spin jump defeats it', () => {
    const lv = new LevelState(arena([{ type: 'enemy', kind: 'pricklet', x: 8, y: 9 }]));
    steps(lv, 1);
    const e = lv.enemies[0];
    dropOn(lv, e);
    for (let i = 0; i < 10; i++) lv.step(DT, controls());
    expect(e.alive).toBe(true);
    expect(lv.player.hearts).toBe(P.maxHearts - 1);

    const lv2 = new LevelState(arena([{ type: 'enemy', kind: 'pricklet', x: 8, y: 9 }]));
    steps(lv2, 1);
    const e2 = lv2.enemies[0];
    dropOn(lv2, e2, { spinning: true });
    for (let i = 0; i < 10 && e2.alive; i++) lv2.step(DT, controls({ spin: true }));
    expect(e2.alive).toBe(false);
    expect(lv2.player.hearts).toBe(P.maxHearts);
    expect(lv2.drainEvents().some((ev) => ev.type === 'spinkill')).toBe(true);
  });

  it('walkers turn around at walls', () => {
    const lv = new LevelState(
      arena([{ type: 'enemy', kind: 'grumbug', x: 30, y: 9, dir: 1 }], (r) => {
        r[9] = '.'.repeat(33) + '#' + '.'.repeat(6);
      }),
    );
    const e = lv.enemies[0];
    e.activate(0);
    e.dir = 1;
    for (let i = 0; i < 400; i++) e.update(DT, lv.map, lv);
    expect(e.dir).toBe(-1);
  });

  it('falling into a pit kills Rishi', () => {
    const lv = new LevelState(
      arena([], (r) => {
        r[10] = '#'.repeat(6) + '.'.repeat(34);
        r[11] = '#'.repeat(6) + '.'.repeat(34);
      }),
    );
    steps(lv, 200, controls({ right: true }));
    expect(['dying', 'dead']).toContain(lv.status);
  });
});

describe('collectibles and blocks', () => {
  it('collects coins on overlap', () => {
    const lv = new LevelState(
      arena([], (r) => {
        r[9] = '.'.repeat(5) + 'ooo' + '.'.repeat(32);
      }),
    );
    steps(lv, 90, controls({ right: true }));
    expect(lv.stats.coins).toBe(3);
    expect(lv.coinsThisLevel).toBe(3);
    expect(lv.map.countTiles(T.COIN)).toBe(0);
  });

  it('100 coins give an extra life', () => {
    const lv = new LevelState(arena([]), { stats: { coins: 99, score: 0, lives: 3 } });
    lv.addCoins(1);
    expect(lv.stats.coins).toBe(0);
    expect(lv.stats.lives).toBe(4);
  });

  it('hitting a gem block gives a coin and turns it into a used block', () => {
    const lv = new LevelState(
      arena([], (r) => {
        r[6] = '.'.repeat(2) + '?' + '.'.repeat(37);
      }),
    );
    for (let i = 0; i < 40; i++) lv.step(DT, controls({ jumpPressed: i === 0, jump: true }));
    expect(lv.stats.coins).toBe(1);
    expect(lv.map.get(2, 6)).toBe(T.USED);
  });

  it('bricks break when hit from below', () => {
    const lv = new LevelState(
      arena([], (r) => {
        r[6] = '.'.repeat(2) + 'B' + '.'.repeat(37);
      }),
    );
    for (let i = 0; i < 40; i++) lv.step(DT, controls({ jumpPressed: i === 0, jump: true }));
    expect(lv.map.get(2, 6)).toBe(T.EMPTY);
    expect(lv.drainEvents().some((e) => e.type === 'break')).toBe(true);
  });

  it('heart blocks release a heart that restores health', () => {
    const lv = new LevelState(
      arena([], (r) => {
        r[6] = '.'.repeat(2) + 'H' + '.'.repeat(37);
      }),
    );
    lv.player.hearts = 1;
    lv.player.x = 2 * TILE - 4; // centre just left of the block centre: the heart drifts right
    for (let i = 0; i < 40; i++) lv.step(DT, controls({ jumpPressed: i === 0, jump: true }));
    expect(lv.items.length).toBe(1);
    expect(lv.items[0].dir).toBe(1);
    // chase it
    for (let i = 0; i < 400 && lv.player.hearts < 2; i++) lv.step(DT, controls({ right: i > 60 }));
    expect(lv.player.hearts).toBe(2);
  });
});

describe('checkpoints & goal', () => {
  it('touching a checkpoint activates it and refills hearts', () => {
    const lv = new LevelState(arena([]));
    lv.player.hearts = 1;
    lv.player.x = 20 * TILE;
    lv.step(DT, controls());
    expect(lv.activeCheckpoint).toBe('cp');
    expect(lv.player.hearts).toBe(P.maxHearts);
    const ev = lv.drainEvents().find((e) => e.type === 'checkpoint');
    expect(ev.id).toBe('cp');
  });

  it('respawning from a checkpoint places Rishi at the checkpoint', () => {
    const lv = new LevelState(arena([]), { checkpointId: 'cp' });
    expect(Math.floor(lv.player.cx / TILE)).toBe(21);
    expect(lv.checkpoints[0].active).toBe(true);
    expect(lv.activeCheckpoint).toBe('cp');
  });

  it('reaching the goal completes the level', () => {
    const lv = new LevelState(arena([]));
    lv.player.x = 36 * TILE;
    lv.step(DT, controls());
    expect(lv.status).toBe('complete');
    expect(lv.player.victory).toBe(true);
    steps(lv, 400);
    expect(lv.status).toBe('finished');
  });
});
