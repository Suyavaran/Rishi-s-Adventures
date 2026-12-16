import { approach } from './Physics.js';

/**
 * Side-scrolling camera (world -> screen). Pure logic, testable in Node.
 *
 * Horizontal: small dead zone around the centre plus a gradual look-ahead in
 * the direction Rishi is running (no snapping when he turns around).
 * Vertical (platformer style): the camera re-centres on Rishi's feet when he
 * lands on higher/lower ground, and only follows mid-jump if he leaves a
 * comfortable band - so ordinary jumps never bob the screen.
 * Always clamped to the level so nothing outside the map is shown.
 */
export class Camera {
  constructor(w = 256, h = 224) {
    this.w = w;
    this.h = h;
    this.x = 0;
    this.y = 0;
    this.prevX = 0;
    this.prevY = 0;
    this.worldW = w;
    this.worldH = h;
    this.minX = 0; // left edge of the current room (bonus rooms have their own)
    this.easeT = 0; // > 0 while gliding into newly set bounds (boss arenas)
    this.lookAhead = 0;
    this.targetY = null;
    this.deadZone = 8;
    this.lookAheadMax = 28;
    this.lookAheadSpeed = 70;
  }

  setView(w, h) {
    this.w = w;
    this.h = h;
    this.clamp();
  }

  /**
   * Visible area: x in [minX, worldW], y in [0, worldH]. With `ease` the
   * camera glides into the new bounds over a moment instead of jumping.
   */
  setBounds(worldW, worldH, minX = 0, ease = false) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.minX = minX;
    if (ease) this.easeT = 2; // safety limit; normally done far sooner
    else {
      this.easeT = 0;
      this.clamp();
    }
  }

  /** Jump straight to the player (level start / respawn). */
  snapTo(p) {
    this.lookAhead = p.facing * this.lookAheadMax * 0.5;
    this.x = p.cx + this.lookAhead - this.w / 2;
    this.targetY = p.bottom - this.h * 0.72;
    this.y = this.targetY;
    this.clamp();
    this.prevX = this.x;
    this.prevY = this.y;
  }

  update(dt, p) {
    this.prevX = this.x;
    this.prevY = this.y;

    // --- horizontal
    const goal = Math.abs(p.vx) > 30 ? Math.sign(p.vx) * this.lookAheadMax : this.lookAhead;
    this.lookAhead = approach(this.lookAhead, goal, this.lookAheadSpeed * dt);
    const focusX = p.cx + this.lookAhead;
    const centre = this.x + this.w / 2;
    if (focusX > centre + this.deadZone) this.x = focusX - this.w / 2 - this.deadZone;
    else if (focusX < centre - this.deadZone) this.x = focusX - this.w / 2 + this.deadZone;

    // --- vertical
    if (p.onGround || this.targetY === null) this.targetY = p.bottom - this.h * 0.72;
    const topBand = this.y + this.h * 0.16;
    const bottomBand = this.y + this.h * 0.9;
    if (p.y < topBand) this.targetY = Math.min(this.targetY, p.y - this.h * 0.16);
    if (p.bottom > bottomBand) this.targetY = Math.max(this.targetY, p.bottom - this.h * 0.9);
    const dy = this.targetY - this.y;
    const speed = Math.max(60, Math.abs(dy) * 6);
    this.y = approach(this.y, this.targetY, speed * dt);
    // hard limits so Rishi is never off screen
    if (p.y < this.y + 4) this.y = p.y - 4;
    if (p.bottom > this.y + this.h - 2 && p.bottom < this.worldH) this.y = p.bottom - this.h + 2;

    this.clamp();
    if (this.easeT > 0) {
      // glide from last frame's position towards the new (clamped) target at
      // up to 360 px/s instead of jumping there
      this.easeT -= dt;
      const want = this.x;
      this.x = this.easeT <= 0 ? want : approach(this.prevX, want, 360 * dt);
      if (this.x === want) this.easeT = 0;
    }
  }

  clamp() {
    const roomW = this.worldW - this.minX;
    if (roomW <= this.w) this.x = this.minX + (roomW - this.w) / 2;
    else this.x = Math.min(Math.max(this.x, this.minX), this.worldW - this.w);
    if (this.worldH <= this.h) this.y = this.worldH - this.h;
    else this.y = Math.min(Math.max(this.y, 0), this.worldH - this.h);
  }

  /** Interpolated, pixel-snapped position for rendering. */
  renderPos(alpha) {
    return {
      x: Math.round(this.prevX + (this.x - this.prevX) * alpha),
      y: Math.round(this.prevY + (this.y - this.prevY) * alpha),
    };
  }
}
