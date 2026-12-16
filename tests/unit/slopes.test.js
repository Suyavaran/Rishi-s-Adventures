import { describe, it, expect } from 'vitest';
import { Rishi } from '../../src/entities/Rishi.js';
import { Enemy } from '../../src/entities/Enemy.js';
import { TILE } from '../../src/engine/constants.js';
import { DT, mapOf, controls, runSteps } from './helpers.js';

/**
 * 50x12 arena, ground top at row 10 (y=160).
 *  steep hill:  '/' at cols 10-12 rising to a plateau (top y=112) at 13-15,
 *               '\' at cols 16-18 back down.
 *  gentle hill: a b a b (cols 28-31) up to y=128, plateau 32-33, c d c d down.
 */
function hillRows() {
  const W = 50;
  const g = [];
  for (let y = 0; y < 12; y++) g.push(new Array(W).fill(y >= 10 ? '#' : '.'));
  const put = (x, y, ch) => {
    g[y][x] = ch;
    for (let yy = y + 1; yy < 10; yy++) g[yy][x] = '#';
  };
  put(10, 9, '/');
  put(11, 8, '/');
  put(12, 7, '/');
  for (let x = 13; x <= 15; x++) put(x, 7, '#');
  put(16, 7, '\\');
  put(17, 8, '\\');
  put(18, 9, '\\');
  put(28, 9, 'a');
  put(29, 9, 'b');
  put(30, 8, 'a');
  put(31, 8, 'b');
  put(32, 8, '#');
  put(33, 8, '#');
  put(34, 8, 'c');
  put(35, 8, 'd');
  put(36, 9, 'c');
  put(37, 9, 'd');
  return g.map((r) => r.join(''));
}

describe('slopes', () => {
  const map = mapOf(hillRows());

  it('the test map has the expected slope surfaces', () => {
    expect(map.floorY(12 * TILE + 8, 7)).toBe(7 * TILE + 8); // middle of a 45 degree tile
    expect(map.floorY(28 * TILE + 8, 9)).toBe(9 * TILE + 12); // gentle low half
    expect(map.isStandable(10, 9)).toBe(true);
    expect(map.isSolid(10, 9)).toBe(false);
  });

  for (const run of [false, true]) {
    it(`${run ? 'runs' : 'walks'} over a steep and a gentle hill without catching, staying on the ground`, () => {
      const p = Rishi.atFeet(3 * TILE, 10 * TILE);
      p.onGround = true;
      let airborne = 0;
      let peak = Infinity;
      for (let i = 0; i < 60 * 10 && p.x < 46 * TILE; i++) {
        p.update(DT, controls({ right: true, run }), map, []);
        if (!p.onGround) airborne++;
        peak = Math.min(peak, p.bottom);
      }
      expect(p.x).toBeGreaterThan(46 * TILE); // never got stuck
      expect(airborne).toBe(0); // followed the slopes down instead of launching
      expect(peak).toBe(7 * TILE); // reached the steep plateau top exactly
      expect(p.bottom).toBe(10 * TILE);
    });
  }

  it('walks back the other way too', () => {
    const p = Rishi.atFeet(46 * TILE, 10 * TILE);
    p.onGround = true;
    let airborne = 0;
    for (let i = 0; i < 60 * 10 && p.x > 3 * TILE; i++) {
      p.update(DT, controls({ left: true, run: true }), map, []);
      if (!p.onGround) airborne++;
    }
    expect(p.x).toBeLessThan(3 * TILE);
    expect(airborne).toBe(0);
  });

  it('stands still on a slope without sliding, feet on the surface', () => {
    const fx = 11 * TILE + 8;
    const p = Rishi.atFeet(fx, map.floorY(fx, 8));
    p.onGround = true;
    runSteps(p, map, 120, controls());
    expect(p.cx).toBeCloseTo(fx, 5);
    expect(p.bottom).toBeCloseTo(map.floorY(fx, 8), 5);
    expect(p.onGround).toBe(true);
    expect(p.slope).toBe(-1);
  });

  it('climbs uphill a little slower than on flat ground', () => {
    const flat = Rishi.atFeet(40 * TILE, 10 * TILE);
    flat.onGround = true;
    runSteps(flat, map, 60, controls({ left: true, run: true }));
    const up = Rishi.atFeet(9 * TILE, 10 * TILE);
    up.onGround = true;
    runSteps(up, map, 8, controls({ right: true, run: true }));
    const speeds = [];
    for (let i = 0; i < 40; i++) {
      up.update(DT, controls({ right: true, run: true }), map, []);
      if (up.slope < 0) speeds.push(Math.abs(up.vx));
    }
    expect(speeds.length).toBeGreaterThan(0);
    expect(Math.max(...speeds)).toBeLessThan(Math.abs(flat.vx));
  });

  it('can jump off a slope', () => {
    const fx = 11 * TILE + 8;
    const p = Rishi.atFeet(fx, map.floorY(fx, 8));
    p.onGround = true;
    runSteps(p, map, 2, controls());
    p.update(DT, controls({ jump: true, jumpPressed: true }), map, []);
    runSteps(p, map, 10, controls({ jump: true }));
    expect(p.onGround).toBe(false);
    expect(p.bottom).toBeLessThan(map.floorY(fx, 8) - 30);
  });

  it('lands on a slope from a fall', () => {
    const fx = 17 * TILE + 8;
    const p = Rishi.atFeet(fx, 2 * TILE);
    runSteps(p, map, 120, controls());
    expect(p.onGround).toBe(true);
    expect(p.bottom).toBeCloseTo(map.floorY(fx, 8), 5);
  });

  it('enemies walk over hills', () => {
    const e = new Enemy('grumbug', 5, 9, { dir: 1 });
    e.active = true;
    for (let i = 0; i < 60 * 30 && e.x < 44 * TILE; i++) e.update(DT, map, null);
    expect(e.x).toBeGreaterThan(44 * TILE);
    expect(e.y + e.h).toBe(10 * TILE);
  });
});
