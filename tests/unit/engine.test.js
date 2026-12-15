import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { FixedStepper } from '../../src/engine/Game.js';
import { Camera } from '../../src/engine/Camera.js';
import { Input } from '../../src/engine/Input.js';
import { computeLayout } from '../../src/engine/Renderer.js';
import { LevelState } from '../../src/systems/LevelState.js';
import { LEVELS } from '../../src/systems/LevelManager.js';
import { SONGS, compileSong, noteToMidi } from '../../src/engine/music.js';
import { FIXED_DT, TILE } from '../../src/engine/constants.js';
import { controls } from './helpers.js';

describe('fixed timestep / frame-rate independence', () => {
  /** Run 1-1 for `seconds` at a display refresh rate; record every step. */
  function simulateAt(hz, seconds) {
    const level = new LevelState(LEVELS['1-1']);
    const stepper = new FixedStepper();
    const frame = 1 / hz;
    const path = [];
    for (let t = 0; t < seconds - 1e-9; t += frame) {
      stepper.advance(frame, (dt) => {
        const n = stepper.totalSteps;
        level.step(dt, controls({ right: true, run: true, jump: n % 50 < 20, jumpPressed: n % 50 === 0 }));
        path.push([level.player.x, level.player.y]);
      });
    }
    return path;
  }

  it('produces the exact same trajectory at 30, 60, 120 and 144 Hz', () => {
    const ref = simulateAt(60, 4);
    expect(ref.length).toBeGreaterThan(230);
    for (const hz of [30, 120, 144]) {
      const path = simulateAt(hz, 4);
      expect(Math.abs(path.length - ref.length)).toBeLessThanOrEqual(1);
      const n = Math.min(path.length, ref.length);
      for (let i = 0; i < n; i++) expect(path[i]).toEqual(ref[i]);
    }
    // and Rishi actually went somewhere
    expect(ref[ref.length - 1][0]).toBeGreaterThan(300);
  });

  it('runs exactly one step per 1/60s and interpolates the remainder', () => {
    const s = new FixedStepper();
    let n = 0;
    const alpha = s.advance(FIXED_DT * 2.5, () => n++);
    expect(n).toBe(2);
    expect(alpha).toBeCloseTo(0.5, 5);
  });

  it('caps catch-up after a long stall (no spiral of death)', () => {
    const s = new FixedStepper();
    let n = 0;
    s.advance(3, () => n++); // 3s hitch (e.g. app was backgrounded)
    expect(n).toBeLessThanOrEqual(5);
    expect(s.acc).toBeLessThan(FIXED_DT);
  });
});

describe('camera', () => {
  const player = (x, y, extra = {}) => ({ x, y, w: 14, h: 32, vx: 0, vy: 0, facing: 1, onGround: true, get cx() { return this.x + 7; }, get bottom() { return this.y + 32; }, ...extra });

  it('follows Rishi horizontally and never shows outside the level', () => {
    const cam = new Camera(480, 234);
    cam.setBounds(240 * TILE, 18 * TILE);
    const p = player(16, 14 * TILE - 32);
    cam.snapTo(p);
    expect(cam.x).toBe(0);
    for (let i = 0; i < 600; i++) {
      p.x += 3;
      p.vx = 180;
      cam.update(FIXED_DT, p);
      expect(cam.x).toBeGreaterThanOrEqual(0);
      expect(cam.x).toBeLessThanOrEqual(240 * TILE - 480);
      expect(cam.y).toBeGreaterThanOrEqual(0);
      expect(cam.y).toBeLessThanOrEqual(18 * TILE - 234);
      // Rishi always on screen
      expect(p.x - cam.x).toBeGreaterThan(0);
      expect(p.x - cam.x).toBeLessThan(480);
    }
    expect(cam.x).toBeGreaterThan(1000);
  });

  it('does not bob vertically during an ordinary jump', () => {
    const cam = new Camera(480, 234);
    cam.setBounds(240 * TILE, 30 * TILE);
    const p = player(1000, 20 * TILE - 32);
    cam.snapTo(p);
    const y0 = cam.y;
    p.onGround = false;
    for (let i = 0; i < 30; i++) {
      p.y -= 2; // rise 60px
      cam.update(FIXED_DT, p);
    }
    expect(cam.y).toBe(y0);
  });

  it('centres a level narrower than the screen', () => {
    const cam = new Camera(480, 234);
    cam.setBounds(320, 300);
    cam.snapTo(player(100, 100));
    expect(cam.x).toBe((320 - 480) / 2);
  });
});

describe('input latching', () => {
  it('a quick tap is seen by exactly one physics step', () => {
    const inp = new Input();
    inp.setTouch('jump', true);
    inp.setTouch('jump', false); // released before any step ran
    expect(inp.consumeStep().jumpPressed).toBe(true);
    expect(inp.consumeStep().jumpPressed).toBe(false);
  });

  it('touch, keyboard and gamepad states combine; left+right cancel', () => {
    const inp = new Input();
    inp.setTouch('right', true);
    inp.setTouch('run', true);
    let c = inp.consumeStep();
    expect(c.right).toBe(true);
    expect(c.run).toBe(true);
    inp.setTouch('left', true);
    c = inp.consumeStep();
    expect(c.left).toBe(false);
    expect(c.right).toBe(false);
    inp.releaseAll();
    expect(inp.consumeStep().run).toBe(false);
    inp.alwaysRun = true;
    expect(inp.consumeStep().run).toBe(true);
  });
});

describe('pixel-perfect layout', () => {
  it('uses an integer scale that fills an iPhone 14 in landscape', () => {
    const L = computeLayout(844, 390, 3);
    expect(L.integer).toBe(true);
    expect(L.h).toBeGreaterThanOrEqual(216);
    expect(L.h).toBeLessThanOrEqual(270);
    expect(L.cssCanvasH).toBeCloseTo(390, 0);
    expect(L.cssCanvasW).toBeGreaterThan(830);
  });
  it('handles iPhone SE and Pro Max sizes', () => {
    for (const [w, h, d] of [[667, 375, 2], [932, 430, 3], [852, 393, 3]]) {
      const L = computeLayout(w, h, d);
      expect(L.integer).toBe(true);
      expect(L.cssCanvasH / h).toBeGreaterThan(0.95);
    }
  });
});

describe('assets', () => {
  it('the Rishi atlas has all 12 poses with a shared pivot', () => {
    const meta = JSON.parse(readFileSync('public/assets/characters/rishi_atlas.json', 'utf8'));
    const names = ['idle', 'run1', 'run2', 'run3', 'jump', 'rise', 'fall', 'spin', 'skid', 'land', 'victory', 'glide'];
    expect(Object.keys(meta.frames).sort()).toEqual([...names].sort());
    for (const n of names) {
      const f = meta.frames[n];
      expect(f.w).toBe(meta.frameWidth);
      expect(f.h).toBe(meta.frameHeight);
      // nothing clipped at the cell border
      expect(f.opaque[0]).toBeGreaterThan(0);
      expect(f.opaque[2]).toBeLessThan(meta.frameWidth);
      expect(f.opaque[1]).toBeGreaterThan(0);
      // feet sit on the shared pivot line
      expect(f.opaque[3]).toBe(meta.pivotY);
    }
    expect(existsSync('public/assets/characters/rishi_atlas.png')).toBe(true);
    expect(existsSync('assets/characters/rishi_sprites.png')).toBe(true);
  });

  it('all songs compile', () => {
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('C#5')).toBe(73);
    for (const [name, song] of Object.entries(SONGS)) {
      const c = compileSong(song);
      expect(c.length, name).toBeGreaterThan(8);
      expect(c.tracks.every((t) => t.events.length > 0), name).toBe(true);
    }
  });
});
