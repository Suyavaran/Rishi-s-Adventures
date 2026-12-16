import { describe, it, expect } from 'vitest';
import { Rishi } from '../../src/entities/Rishi.js';
import { TILE } from '../../src/engine/constants.js';
import { moveBody, rectHitsSolid } from '../../src/engine/Collision.js';
import { DT, mapOf, controls, runSteps, flatArena } from './helpers.js';

const GROUND_Y = 10 * TILE;

describe('terrain collision', () => {
  it('lands on the ground and stays exactly on top of it', () => {
    const map = mapOf(flatArena());
    const p = Rishi.atFeet(5 * TILE, 2 * TILE);
    runSteps(p, map, 120, controls());
    expect(p.onGround).toBe(true);
    expect(p.bottom).toBe(GROUND_Y);
    expect(p.vy).toBe(0);
  });

  it('never falls through the ground at terminal velocity', () => {
    const rows = [];
    for (let y = 0; y < 40; y++) rows.push('.'.repeat(10));
    rows.push('#'.repeat(10));
    const map = mapOf(rows);
    const p = new Rishi(40, 0);
    runSteps(p, map, 300, controls());
    expect(p.bottom).toBe(40 * TILE);
    expect(p.onGround).toBe(true);
  });

  it('stops at walls (both directions)', () => {
    const rows = flatArena((r) => {
      for (let y = 6; y < 10; y++) r[y] = '#' + '.'.repeat(15) + '#' + '.'.repeat(23);
    });
    const map = mapOf(rows);
    const p = Rishi.atFeet(8 * TILE, GROUND_Y);
    p.onGround = true;
    runSteps(p, map, 120, controls({ right: true, run: true }));
    expect(p.x + p.w).toBe(16 * TILE);
    expect(p.vx).toBe(0);
    runSteps(p, map, 180, controls({ left: true, run: true }));
    expect(p.x).toBe(1 * TILE);
  });

  it('cannot walk off the left/right edge of the level', () => {
    const map = mapOf(flatArena());
    const p = Rishi.atFeet(2 * TILE, GROUND_Y);
    p.onGround = true;
    runSteps(p, map, 120, controls({ left: true, run: true }));
    expect(p.x).toBe(0);
  });

  it('bonks on ceilings and reports the tile that was hit', () => {
    const rows = flatArena((r) => {
      r[6] = '.'.repeat(5) + 'B' + '.'.repeat(34);
    });
    const map = mapOf(rows);
    const p = Rishi.atFeet(5 * TILE + 8, GROUND_Y);
    p.onGround = true;
    let hit = null;
    for (let i = 0; i < 30 && !hit; i++) {
      p.update(DT, controls({ jumpPressed: i === 0, jump: true }), map, []);
      if (p.hitCeiling) hit = p.ceilingTile;
    }
    expect(hit).toEqual({ tx: 5, ty: 6 });
    expect(p.y).toBe(7 * TILE);
    expect(p.vy).toBeGreaterThanOrEqual(0);
  });

  it('corner correction slides around a block edge clipped by a few pixels', () => {
    const rows = flatArena((r) => {
      r[6] = '.'.repeat(5) + 'S' + '.'.repeat(34);
    });
    const map = mapOf(rows);
    // Rishi overlaps the block's right edge by 3px.
    const p = Rishi.atFeet(6 * TILE - 3 + 7, GROUND_Y);
    p.onGround = true;
    let bonk = false;
    for (let i = 0; i < 30; i++) {
      p.update(DT, controls({ jumpPressed: i === 0, jump: true }), map, []);
      if (p.hitCeiling) bonk = true;
    }
    expect(bonk).toBe(false);
    expect(p.x).toBeGreaterThanOrEqual(6 * TILE);
  });

  it('one-way platforms: pass through from below, stand on from above', () => {
    const rows = flatArena((r) => {
      r[7] = '.'.repeat(3) + '======' + '.'.repeat(31);
    });
    const map = mapOf(rows);
    const p = Rishi.atFeet(5 * TILE, GROUND_Y);
    p.onGround = true;
    let passedAbove = false;
    for (let i = 0; i < 120; i++) {
      p.update(DT, controls({ jumpPressed: i === 0, jump: true }), map, []);
      if (p.bottom < 7 * TILE) passedAbove = true;
    }
    expect(passedAbove).toBe(true);
    expect(p.onGround).toBe(true);
    expect(p.bottom).toBe(7 * TILE);
  });

  it('hidden blocks are invisible from the side and above, solid from below', () => {
    const rows = flatArena((r) => {
      r[7] = '.'.repeat(5) + 'i' + '.'.repeat(34);
    });
    const map = mapOf(rows);
    // walking through its row from the side: no collision
    const body = { x: 3 * TILE, y: 7 * TILE, w: 14, h: 14, vx: 300, vy: 0 };
    moveBody(body, map, 0.1);
    expect(body.hitWall).toBe(0);
    // from below: blocked
    const p = Rishi.atFeet(5 * TILE + 8, GROUND_Y);
    p.onGround = true;
    let hit = null;
    for (let i = 0; i < 30 && !hit; i++) {
      p.update(DT, controls({ jumpPressed: i === 0, jump: true }), map, []);
      if (p.hitCeiling) hit = p.ceilingTile;
    }
    expect(hit).toEqual({ tx: 5, ty: 7 });
  });

  it('rectHitsSolid detects overlap with terrain', () => {
    const map = mapOf(flatArena());
    expect(rectHitsSolid(map, 10, GROUND_Y - 4, 10, 10)).toBe(true);
    expect(rectHitsSolid(map, 10, GROUND_Y - 10, 10, 10)).toBe(false);
  });
});
