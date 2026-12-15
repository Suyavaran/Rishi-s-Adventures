import { describe, it, expect } from 'vitest';
import { Rishi } from '../../src/entities/Rishi.js';
import { PLAYER_PHYSICS as P, TILE } from '../../src/engine/constants.js';
import { jumpApex, approach } from '../../src/engine/Physics.js';
import { DT, mapOf, controls, runSteps, flatArena } from './helpers.js';

const GROUND_Y = 10 * TILE; // top of ground in flatArena

function standing(x = 5 * TILE) {
  const p = Rishi.atFeet(x, GROUND_Y);
  p.onGround = true;
  return p;
}

describe('horizontal movement', () => {
  it('accelerates smoothly at the ground acceleration rate', () => {
    const map = mapOf(flatArena());
    const p = standing();
    runSteps(p, map, 6, controls({ right: true }));
    // 6 steps * 900 * 1/60 = 90 px/s
    expect(p.vx).toBeCloseTo(P.groundAccel * DT * 6, 5);
    expect(p.vx).toBeLessThan(P.walkSpeed);
  });

  it('caps at walking speed without RUN and running speed with RUN', () => {
    const map = mapOf(flatArena());
    const walker = standing();
    runSteps(walker, map, 60, controls({ right: true }));
    expect(walker.vx).toBe(P.walkSpeed);
    const runner = standing();
    runSteps(runner, map, 60, controls({ right: true, run: true }));
    expect(runner.vx).toBe(P.runSpeed);
  });

  it('decelerates gradually (momentum) when input is released', () => {
    const map = mapOf(flatArena());
    const p = standing();
    runSteps(p, map, 60, controls({ right: true, run: true }));
    runSteps(p, map, 5, controls());
    expect(p.vx).toBeGreaterThan(0);
    expect(p.vx).toBeLessThan(P.runSpeed);
    runSteps(p, map, 60, controls());
    expect(p.vx).toBe(0);
  });

  it('eases down from running speed when RUN is released', () => {
    const map = mapOf(flatArena());
    const p = standing();
    runSteps(p, map, 60, controls({ right: true, run: true }));
    runSteps(p, map, 2, controls({ right: true }));
    expect(p.vx).toBeGreaterThan(P.walkSpeed);
    runSteps(p, map, 60, controls({ right: true }));
    expect(p.vx).toBe(P.walkSpeed);
  });

  it('skids when reversing direction at speed and then turns around', () => {
    const map = mapOf(flatArena());
    const p = standing();
    runSteps(p, map, 60, controls({ right: true, run: true }));
    p.update(DT, controls({ left: true }), map, []);
    expect(p.skidding).toBe(true);
    expect(p.animationFrame().frame).toBe('skid');
    runSteps(p, map, 30, controls({ left: true }));
    expect(p.vx).toBeLessThan(0);
    expect(p.facing).toBe(-1);
  });

  it('has reduced but present air control', () => {
    const map = mapOf(flatArena());
    const p = standing();
    p.update(DT, controls({ jumpPressed: true, jump: true }), map, []);
    expect(p.onGround).toBe(false);
    runSteps(p, map, 6, controls({ right: true, jump: true }));
    expect(p.vx).toBeCloseTo(P.airAccel * DT * 6, 5);
  });
});

describe('jumping & gravity', () => {
  function measureJump(holdFrames, vx = 0) {
    const map = mapOf(flatArena());
    const p = standing();
    p.vx = vx;
    const startY = p.y;
    let minY = p.y;
    for (let i = 0; i < 200; i++) {
      p.update(DT, controls({ jumpPressed: i === 0, jump: i < holdFrames, right: vx > 0, run: vx > P.walkSpeed }), map, []);
      minY = Math.min(minY, p.y);
      if (i > 2 && p.onGround) break;
    }
    return { height: startY - minY, landed: p.onGround };
  }

  it('full jump reaches the expected apex (~v0^2 / 2g)', () => {
    const { height, landed } = measureJump(200);
    const expected = jumpApex(P.jumpVelocity, P.gravity);
    expect(height).toBeGreaterThan(expected - 4);
    expect(height).toBeLessThan(expected + 2);
    expect(landed).toBe(true);
  });

  it('variable jump height: a tap is much lower than a held jump', () => {
    const tap = measureJump(1).height;
    const mid = measureJump(10).height;
    const full = measureJump(200).height;
    expect(tap).toBeLessThan(full * 0.5);
    expect(mid).toBeGreaterThan(tap);
    expect(full).toBeGreaterThan(mid);
    expect(tap).toBeGreaterThan(14); // short hop still clears small bumps
  });

  it('running jumps go higher than standing jumps', () => {
    const stand = measureJump(200, 0).height;
    const run = measureJump(200, P.runSpeed).height;
    expect(run).toBeGreaterThan(stand + 10);
  });

  it('gravity accelerates falls and clamps at terminal velocity', () => {
    const rows = [];
    for (let y = 0; y < 60; y++) rows.push('.'.repeat(10));
    const map = mapOf(rows);
    const p = new Rishi(40, 0);
    p.update(DT, controls(), map, []);
    expect(p.vy).toBeCloseTo(P.gravityFall * DT, 5);
    runSteps(p, map, 120, controls());
    expect(p.vy).toBe(P.maxFall);
  });

  it('coyote time: can still jump shortly after running off a ledge', () => {
    const rows = flatArena((r) => {
      r[10] = '#'.repeat(10) + '.'.repeat(30);
      r[11] = '#'.repeat(10) + '.'.repeat(30);
    });
    const map = mapOf(rows);
    const p = standing(9 * TILE);
    p.vx = P.walkSpeed;
    let leftAt = -1;
    for (let i = 0; i < 30; i++) {
      p.update(DT, controls({ right: true }), map, []);
      if (!p.onGround) {
        leftAt = i;
        break;
      }
    }
    expect(leftAt).toBeGreaterThan(-1);
    runSteps(p, map, 3, controls({ right: true })); // 50ms later
    p.update(DT, controls({ right: true, jumpPressed: true, jump: true }), map, []);
    expect(p.vy).toBeLessThan(-250);
  });

  it('coyote time expires', () => {
    const rows = flatArena((r) => {
      r[10] = '#'.repeat(10) + '.'.repeat(30);
      r[11] = '#'.repeat(10) + '.'.repeat(30);
    });
    const map = mapOf(rows);
    const p = standing(9 * TILE);
    p.vx = P.walkSpeed;
    while (p.onGround) p.update(DT, controls({ right: true }), map, []);
    runSteps(p, map, 8, controls({ right: true })); // 133ms > 80ms
    p.update(DT, controls({ right: true, jumpPressed: true, jump: true }), map, []);
    expect(p.vy).toBeGreaterThan(0);
  });

  it('jump buffering: pressing jump just before landing still jumps', () => {
    const map = mapOf(flatArena());
    const p = Rishi.atFeet(5 * TILE, GROUND_Y - 20);
    p.vy = 200;
    // press 4 frames (66ms) before landing
    let pressed = false;
    for (let i = 0; i < 60; i++) {
      const dist = GROUND_Y - p.bottom;
      const press = !pressed && dist < 15;
      if (press) pressed = true;
      p.update(DT, controls({ jumpPressed: press, jump: pressed }), map, []);
      if (pressed && p.vy < -200) break;
    }
    expect(pressed).toBe(true);
    expect(p.vy).toBeLessThan(-200);
  });

  it('spin jump launches with the spin flag and its own velocity', () => {
    const map = mapOf(flatArena());
    const p = standing();
    p.update(DT, controls({ spinPressed: true, spin: true }), map, []);
    expect(p.spinning).toBe(true);
    expect(p.vy).toBeCloseTo(P.spinJumpVelocity + P.gravity * DT, 5);
    runSteps(p, map, 120, controls({ spin: true }));
    expect(p.onGround).toBe(true);
    expect(p.spinning).toBe(false);
  });
});

describe('helpers', () => {
  it('approach never overshoots', () => {
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(9, 10, 3)).toBe(10);
    expect(approach(0, -10, 30)).toBe(-10);
  });
});
