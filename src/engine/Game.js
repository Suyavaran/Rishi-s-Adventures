import { FIXED_DT, MAX_STEPS_PER_FRAME, MAX_FRAME_TIME } from './constants.js';

/**
 * Fixed-timestep accumulator. Separated from the browser loop so it can be
 * tested: physics always advances in exact 1/60s steps no matter how often
 * frames are rendered (30Hz, 60Hz, 120Hz...), with a cap on catch-up steps.
 */
export class FixedStepper {
  constructor(step = FIXED_DT, maxSteps = MAX_STEPS_PER_FRAME, maxFrame = MAX_FRAME_TIME) {
    this.step = step;
    this.maxSteps = maxSteps;
    this.maxFrame = maxFrame;
    this.acc = 0;
    this.totalSteps = 0;
    this.droppedTime = 0;
  }

  /**
   * Advance by `frameTime` seconds, calling update(step) zero or more times.
   * Returns the interpolation alpha (0..1) for rendering.
   */
  advance(frameTime, update) {
    if (frameTime > this.maxFrame) {
      this.droppedTime += frameTime - this.maxFrame;
      frameTime = this.maxFrame;
    }
    if (frameTime < 0) frameTime = 0;
    this.acc += frameTime;
    let n = 0;
    while (this.acc >= this.step - 1e-9 && n < this.maxSteps) {
      update(this.step);
      this.acc -= this.step;
      n++;
      this.totalSteps++;
    }
    if (n === this.maxSteps && this.acc >= this.step) {
      // too far behind: drop the backlog instead of spiralling
      this.droppedTime += this.acc;
      this.acc = 0;
    }
    return Math.min(1, Math.max(0, this.acc / this.step));
  }

  reset() {
    this.acc = 0;
  }
}

/**
 * Owns the requestAnimationFrame loop and the current scene.
 * Scene interface: enter(game, params), exit(), update(dt), frame(realDt),
 * render(ctx, alpha). update() runs at a fixed 60Hz; frame() once per
 * rendered frame (menus, UI).
 */
/** Seconds a new screen takes to fade in from black. */
export const FADE_TIME = 0.3;

export class Game {
  constructor({ renderer, input, audio, saves, assets, touch }) {
    this.renderer = renderer;
    this.input = input;
    this.audio = audio;
    this.saves = saves;
    this.assets = assets;
    this.touch = touch;
    this.scene = null;
    this.stepper = new FixedStepper();
    this.running = false;
    this.lastTime = 0;
    this.fps = 60;
    this.renderMs = 0;
    this.fadeT = FADE_TIME;
    this.overlay = null; // optional (ctx) => void drawn over every frame
    this.paused = false;
    this.scenes = {};
    this.state = { slot: null, profile: null, settings: null };
    this._loop = (t) => this.loop(t);
  }

  register(name, scene) {
    this.scenes[name] = scene;
  }

  go(name, params = {}) {
    if (this.scene && this.scene.exit) this.scene.exit();
    this.input.clearLatches();
    this.scene = this.scenes[name];
    this.sceneName = name;
    this.stepper.reset();
    if (this.scene.enter) this.scene.enter(this, params);
    // the new screen fades in from black (scenes with their own opening,
    // like the level's iris, set `ownTransition`)
    this.fadeT = this.scene.ownTransition || params.noFade ? FADE_TIME : 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this._loop);
  }

  loop(t) {
    if (!this.running) return;
    const dt = Math.max(0, (t - this.lastTime) / 1000);
    this.lastTime = t;
    if (dt > 0) this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
    if (this.quality) this.quality.sample(dt);
    const input = this.input;
    input.pollGamepads();
    const scene = this.scene;
    if (scene) {
      if (scene.frame) scene.frame(Math.min(dt, 0.1));
      const alpha = this.stepper.advance(dt, (step) => scene.update(step));
      const ctx = this.renderer.ctx;
      const t0 = performance.now();
      scene.render(ctx, alpha);
      this.renderMs = this.renderMs * 0.9 + (performance.now() - t0) * 0.1;
      if (this.fadeT < FADE_TIME) {
        this.fadeT += Math.min(dt, 0.05);
        const a = 1 - Math.min(1, this.fadeT / FADE_TIME);
        // stepped, so the fade looks like an old console's
        ctx.fillStyle = `rgba(0,0,0,${Math.ceil(a * 6) / 6})`;
        ctx.fillRect(0, 0, this.renderer.w, this.renderer.h);
      }
      if (this.overlay) this.overlay(ctx);
    }
    input.endFrame();
    requestAnimationFrame(this._loop);
  }
}
