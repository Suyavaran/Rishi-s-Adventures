/**
 * Effects quality. With the EFFECTS setting on AUTO, the game watches the
 * real frame rate: if it stays low for a while (an older iPhone, Low Power
 * Mode), it switches extra effects off (fewer particles, simpler water and
 * weather); once the frame rate has been good for longer, it turns them
 * back on. FULL and LOW fix the choice.
 */
export const LOW_FPS = 45; // below this for DOWN_AFTER seconds -> low effects
export const GOOD_FPS = 56; // above this for UP_AFTER seconds -> full effects
export const DOWN_AFTER = 3;
export const UP_AFTER = 12;

export class QualityMonitor {
  constructor(mode = 'auto') {
    this.mode = mode;
    this.autoLow = false;
    this.badT = 0;
    this.goodT = 0;
  }

  setMode(mode) {
    this.mode = mode;
  }

  /** True when extra effects should be reduced. */
  get low() {
    return this.mode === 'low' || (this.mode === 'auto' && this.autoLow);
  }

  /**
   * Feed one rendered frame. `dt` is the real frame time in seconds; frames
   * longer than 0.25 s (a tab switch, a load) are ignored.
   */
  sample(dt) {
    if (!(dt > 0) || dt > 0.25) return;
    const fps = 1 / dt;
    if (fps < LOW_FPS) {
      this.badT += dt;
      this.goodT = 0;
    } else if (fps > GOOD_FPS) {
      this.goodT += dt;
      this.badT = Math.max(0, this.badT - dt);
    } else {
      this.badT = Math.max(0, this.badT - dt * 0.5);
    }
    if (!this.autoLow && this.badT >= DOWN_AFTER) {
      this.autoLow = true;
      this.goodT = 0;
    } else if (this.autoLow && this.goodT >= UP_AFTER) {
      this.autoLow = false;
      this.badT = 0;
    }
  }
}
