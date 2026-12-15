import { TILE } from '../engine/constants.js';
import { moveBody } from '../engine/Collision.js';

/**
 * Original enemy roster (Phase 1 set).
 *  grumbug  - round green beetle; walks, turns at walls. Stompable.
 *  pricklet - purple hedgehog with spikes; turns at ledges. Only a SPIN JUMP
 *             can defeat it from above - a normal stomp hurts Rishi.
 *  boingo   - pink spring-frog; hops toward Rishi. Stompable.
 *  buzzwing - striped bumble-flyer; floats in a wave pattern. Stompable.
 */
export const ENEMY_KINDS = {
  grumbug: { w: 14, h: 13, speed: 28, gravity: true, spiky: false, turnAtLedge: false, behavior: 'walker' },
  pricklet: { w: 14, h: 13, speed: 22, gravity: true, spiky: true, turnAtLedge: true, behavior: 'walker' },
  boingo: { w: 14, h: 14, speed: 45, gravity: true, spiky: false, turnAtLedge: false, behavior: 'hopper', hopEvery: 1.3, hopVy: -250 },
  buzzwing: { w: 14, h: 12, speed: 24, gravity: false, spiky: false, behavior: 'flyer', amp: 14, period: 2.2, range: 40 },
};

const GRAVITY = 900;
const MAX_FALL = 420;

let nextId = 1;

export class Enemy {
  constructor(kind, tx, ty, opts = {}) {
    const k = ENEMY_KINDS[kind];
    if (!k) throw new Error(`Unknown enemy kind: ${kind}`);
    this.id = nextId++;
    this.kind = kind;
    this.cfg = k;
    this.w = k.w;
    this.h = k.h;
    // (tx, ty) = tile the enemy stands in; feet on the bottom of that tile.
    this.x = tx * TILE + (TILE - k.w) / 2;
    this.y = (ty + 1) * TILE - k.h;
    this.homeX = this.x;
    this.homeY = this.y;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.dir = opts.dir ?? -1;
    this.onGround = false;
    this.state = 'alive'; // alive | squashed | defeated | gone
    this.stateT = 0;
    this.active = false;
    this.t = (tx * 0.37) % 2.2; // deterministic phase offset
    this.hopT = k.hopEvery ? k.hopEvery * 0.5 : 0;
  }

  get alive() {
    return this.state === 'alive';
  }

  activate(playerX) {
    if (this.active) return;
    this.active = true;
    if (this.cfg.behavior !== 'flyer') this.dir = playerX < this.x ? -1 : 1;
  }

  update(dt, map, level) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.t += dt;
    if (this.state === 'squashed') {
      this.stateT -= dt;
      if (this.stateT <= 0) this.state = 'gone';
      return;
    }
    if (this.state === 'defeated') {
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y > map.pixelHeight + 64) this.state = 'gone';
      return;
    }
    if (!this.active || this.state !== 'alive') return;

    const c = this.cfg;
    switch (c.behavior) {
      case 'walker':
        this.vx = this.dir * c.speed;
        if (c.turnAtLedge && this.onGround && this.ledgeAhead(map)) {
          this.dir = -this.dir;
          this.vx = this.dir * c.speed;
        }
        this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
        moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
        if (this.hitWall) this.dir = -this.hitWall;
        break;
      case 'hopper': {
        if (this.onGround) {
          this.vx = 0;
          this.hopT -= dt;
          if (this.hopT <= 0) {
            this.hopT = c.hopEvery;
            const px = level ? level.player.cx : this.x;
            this.dir = px < this.x + this.w / 2 ? -1 : 1;
            this.vy = c.hopVy;
            this.vx = this.dir * c.speed;
            this.onGround = false;
          }
        }
        this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
        moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
        if (this.hitWall) this.dir = -this.hitWall;
        break;
      }
      case 'flyer': {
        // drift back and forth around home, bobbing on a sine wave
        this.x += this.dir * c.speed * dt;
        if (this.x < this.homeX - c.range) this.dir = 1;
        if (this.x > this.homeX + c.range) this.dir = -1;
        this.y = this.homeY + Math.sin((this.t / c.period) * Math.PI * 2) * c.amp;
        break;
      }
    }
    if (this.y > map.pixelHeight + 32) this.state = 'gone';
  }

  ledgeAhead(map) {
    const footX = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
    const tx = Math.floor(footX / TILE);
    const ty = Math.floor((this.y + this.h + 1) / TILE);
    return !map.isStandable(tx, ty);
  }

  /** Flattened by a normal stomp. */
  squash() {
    this.state = 'squashed';
    this.stateT = 0.45;
    this.vx = 0;
    this.vy = 0;
  }

  /** Knocked out (spin jump, block bump, invincibility): flips and falls. */
  defeat(fromX) {
    this.state = 'defeated';
    this.vy = -220;
    this.vx = fromX !== undefined && fromX > this.x ? -50 : 50;
  }
}
