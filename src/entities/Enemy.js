import { TILE } from '../engine/constants.js';
import { moveBody } from '../engine/Collision.js';

/**
 * Original enemy roster.
 *  Phase 1:
 *  grumbug   - round green beetle; walks, turns at walls. Stompable.
 *  pricklet  - purple hedgehog with spikes; turns at ledges. Only a SPIN JUMP
 *              can defeat it from above - a normal stomp hurts Rishi.
 *  boingo    - pink spring-frog; hops toward Rishi. Stompable.
 *  buzzwing  - striped bumble-flyer; floats in a wave pattern. Stompable.
 *  Phase 2 (advanced):
 *  shellback - ARMORED armadillo-beetle. A stomp makes it curl into its shell;
 *              touch the shell to kick it rolling. A rolling shell knocks out
 *              other enemies and bumps blocks, and hurts Rishi too. It uncurls
 *              after a while. A spin jump defeats it outright.
 *  nutling   - PROJECTILE thrower: a little acorn sprite that lobs acorns at
 *              Rishi when he is near. Stompable.
 *  moundmole - UNDERGROUND: hides under a dirt mound, pops out when Rishi
 *              comes close and then chases him. Stompable once out.
 *  Phase 4 (worlds 2-8):
 *  finfish     - UNDERWATER: a round fish swimming back and forth. Stompable.
 *  jellybell   - UNDERWATER: a jellyfish bobbing up and down. Stinging
 *                (spiky): only a spin jump, a spark or the star beats it.
 *  crystalbat  - cave bat: sleeps on the ceiling, swoops at Rishi when he
 *                passes below, then flies on. Stompable.
 *  stalactite  - falling rock: shakes, then drops when Rishi walks under it
 *                and shatters on the ground (icicle in the Frost Mountains).
 *  emberknight - CASTLE: armoured knight. The first stomp knocks its helmet
 *                off (it gets faster), the second beats it. Sparks bounce off
 *                its shield. A spin jump beats it at once.
 *  flamewisp   - CASTLE: a floating flame. Too hot to stomp (spiky) and
 *                fireproof (sparks do nothing).
 */
export const ENEMY_KINDS = {
  grumbug: { w: 14, h: 13, speed: 28, gravity: true, spiky: false, turnAtLedge: false, behavior: 'walker' },
  pricklet: { w: 14, h: 13, speed: 22, gravity: true, spiky: true, turnAtLedge: true, behavior: 'walker' },
  boingo: { w: 14, h: 14, speed: 45, gravity: true, spiky: false, turnAtLedge: false, behavior: 'hopper', hopEvery: 1.3, hopVy: -250 },
  buzzwing: { w: 14, h: 12, speed: 24, gravity: false, spiky: false, behavior: 'flyer', amp: 14, period: 2.2, range: 40 },
  shellback: { w: 14, h: 13, speed: 26, gravity: true, spiky: false, turnAtLedge: true, behavior: 'armored', rollSpeed: 250, shellTime: 6 },
  nutling: { w: 14, h: 14, speed: 0, gravity: true, spiky: false, behavior: 'thrower', range: 176, throwEvery: 2.4 },
  moundmole: { w: 14, h: 13, speed: 42, gravity: true, spiky: false, turnAtLedge: true, behavior: 'burrower', triggerRange: 72 },
  finfish: { w: 14, h: 11, speed: 38, gravity: false, spiky: false, behavior: 'flyer', amp: 5, period: 1.7, range: 48 },
  jellybell: { w: 14, h: 14, speed: 0, gravity: false, spiky: true, behavior: 'flyer', amp: 26, period: 3.2, range: 0 },
  crystalbat: { w: 14, h: 10, speed: 85, gravity: false, spiky: false, behavior: 'swooper', triggerRange: 84 },
  stalactite: { w: 12, h: 16, speed: 0, gravity: false, spiky: true, behavior: 'dropper', triggerRange: 22 },
  emberknight: { w: 14, h: 16, speed: 26, gravity: true, spiky: false, turnAtLedge: true, behavior: 'walker', tough: true, shield: true },
  flamewisp: { w: 12, h: 14, speed: 30, gravity: false, spiky: true, fireproof: true, behavior: 'flyer', amp: 18, period: 2.4, range: 44 },
};

const GRAVITY = 900;
const MAX_FALL = 420;
const KICK_GRACE = 0.25;
const ACORN_GRAVITY = 700; // matches PROJECTILE_KINDS.acorn.gravity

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
    // Phase 2 sub-modes
    this.mode = k.behavior === 'armored' ? 'walk' : k.behavior === 'burrower' ? 'buried' : k.behavior === 'swooper' || k.behavior === 'dropper' ? 'hang' : 'normal';
    if (k.behavior === 'swooper' || k.behavior === 'dropper') {
      // hangs from the ceiling of tile row ty
      this.y = ty * TILE;
      this.homeY = this.y;
    }
    this.modeT = 0;
    this.throwT = k.throwEvery ? k.throwEvery * 0.6 : 0;
    this.windup = 0;
    this.kickGrace = 0;
  }

  get alive() {
    return this.state === 'alive';
  }

  /** Shake offset for the drawing of a falling rock about to drop. */
  get shaking() {
    return this.mode === 'shake';
  }

  get cx() {
    return this.x + this.w / 2;
  }

  /** Hidden underground or climbing out: cannot touch or be touched. */
  get harmless() {
    return this.mode === 'buried' || this.mode === 'emerging';
  }

  /** A curled-up shell that is lying still (kickable, harmless). */
  get idleShell() {
    return this.mode === 'shell';
  }

  get rolling() {
    return this.mode === 'roll';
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
    if (this.kickGrace > 0) this.kickGrace = Math.max(0, this.kickGrace - dt);

    const c = this.cfg;
    const player = level ? level.player : null;
    switch (c.behavior) {
      case 'walker':
        this.walk(dt, map, c.speed, c.turnAtLedge);
        break;
      case 'hopper': {
        if (this.onGround) {
          this.vx = 0;
          this.hopT -= dt;
          if (this.hopT <= 0) {
            this.hopT = c.hopEvery;
            const px = player ? player.cx : this.x;
            this.dir = px < this.x + this.w / 2 ? -1 : 1;
            this.vy = c.hopVy;
            this.vx = this.dir * c.speed;
            this.onGround = false;
          }
        }
        this.fall(dt, map);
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
      case 'armored':
        this.updateArmored(dt, map, level);
        break;
      case 'thrower':
        this.updateThrower(dt, map, level);
        break;
      case 'burrower':
        this.updateBurrower(dt, map, level);
        break;
      case 'swooper':
        this.updateSwooper(dt, map, player);
        break;
      case 'dropper':
        this.updateDropper(dt, map, player, level);
        break;
    }
    if (this.y > map.pixelHeight + 32) this.state = 'gone';
  }

  walk(dt, map, speed, turnAtLedge) {
    this.vx = this.dir * speed;
    if (turnAtLedge && this.onGround && this.ledgeAhead(map)) {
      this.dir = -this.dir;
      this.vx = this.dir * speed;
    }
    this.fall(dt, map);
  }

  fall(dt, map) {
    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
    moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
    if (this.hitWall) this.dir = -this.hitWall;
  }

  updateArmored(dt, map, level) {
    const c = this.cfg;
    if (this.mode === 'walk') {
      this.walk(dt, map, c.speed, c.turnAtLedge);
    } else if (this.mode === 'shell') {
      this.vx = 0;
      this.fall(dt, map);
      this.modeT -= dt;
      if (this.modeT <= 0) {
        this.mode = 'walk';
        if (level) this.dir = level.player.cx < this.cx ? -1 : 1;
      }
    } else if (this.mode === 'roll') {
      this.vx = this.dir * c.rollSpeed;
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
      const dir = this.dir;
      moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
      if (this.hitWall) {
        // a rolling shell bumps the block it hits (bricks break, gems open)
        const tx = Math.floor((dir > 0 ? this.x + this.w + 1 : this.x - 1) / TILE);
        const ty = Math.floor((this.y + this.h / 2) / TILE);
        if (level && map.def(tx, ty).bump) level.hitBlock(tx, ty);
        else if (level) level.emit('thud', this.cx, this.y + this.h / 2);
        this.dir = -dir;
      }
    }
  }

  updateThrower(dt, map, level) {
    const c = this.cfg;
    const player = level ? level.player : null;
    if (player) this.dir = player.cx < this.cx ? -1 : 1;
    this.vx = 0;
    this.fall(dt, map);
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0 && level && player) {
        // aim the arc so it comes down on Rishi's middle
        const x0 = this.cx + this.dir * 6;
        const y0 = this.y + 3;
        const dx = player.cx - x0;
        const dy = player.y + player.h / 2 - y0;
        const vy = -270;
        const disc = vy * vy + 2 * ACORN_GRAVITY * dy;
        const t = disc > 0 ? (-vy + Math.sqrt(disc)) / ACORN_GRAVITY : 0.8;
        const vx = Math.max(-170, Math.min(170, dx / t));
        level.spawnProjectile('acorn', x0, y0, vx, vy);
      }
      return;
    }
    this.throwT -= dt;
    const near = player && !player.dead && Math.abs(player.cx - this.cx) < c.range && Math.abs(player.y - this.y) < 120;
    if (this.throwT <= 0 && near) {
      this.throwT = c.throwEvery;
      this.windup = 0.35;
    }
  }

  updateBurrower(dt, map, level) {
    const c = this.cfg;
    const player = level ? level.player : null;
    if (this.mode === 'buried') {
      const near =
        player && !player.dead && Math.abs(player.cx - this.cx) < c.triggerRange && Math.abs(player.bottom - (this.y + this.h)) < 64;
      if (near) {
        this.mode = 'emerging';
        this.modeT = 0.5;
        if (level) level.emit('rumble', this.cx, this.y + this.h);
      }
      return;
    }
    if (this.mode === 'emerging') {
      this.modeT -= dt;
      if (this.modeT <= 0) {
        this.mode = 'normal';
        this.vy = -280;
        this.onGround = false;
        this.modeT = 1.1;
        if (player) this.dir = player.cx < this.cx ? -1 : 1;
        if (level) level.emit('burst', this.cx, this.y + this.h);
      }
      return;
    }
    // chase: re-aim at Rishi now and then
    this.modeT -= dt;
    if (this.modeT <= 0 && this.onGround && player) {
      this.modeT = 1.1;
      this.dir = player.cx < this.cx ? -1 : 1;
    }
    this.walk(dt, map, c.speed, c.turnAtLedge);
  }

  /** Armored enemy: curl up into a still shell (from a stomp). */
  /** Crystal bat: hang -> swoop down at Rishi -> cruise back up and on. */
  updateSwooper(dt, map, player) {
    const c = this.cfg;
    if (this.mode === 'hang') {
      if (player && Math.abs(player.cx - this.cx) < c.triggerRange && player.y > this.y) {
        this.mode = 'swoop';
        this.dir = player.cx < this.cx ? -1 : 1;
        this.targetY = Math.min(player.y + player.h * 0.4, this.y + 96);
      }
      return;
    }
    if (this.mode === 'swoop') {
      this.vx = this.dir * c.speed;
      this.vy = 130;
      if (this.y >= this.targetY) this.mode = 'cruise';
    } else {
      this.vx = this.dir * c.speed;
      this.vy = this.y > this.homeY ? -70 : 0;
    }
    moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
    if (this.hitWall) this.dir = -this.hitWall;
    if (this.mode === 'swoop' && this.onGround) this.mode = 'cruise';
  }

  /** Stalactite / icicle: hang -> shake -> drop -> shatter on the ground. */
  updateDropper(dt, map, player, level) {
    const c = this.cfg;
    if (this.mode === 'hang') {
      if (player && Math.abs(player.cx - this.cx) < c.triggerRange + Math.abs(player.vx) * 0.25 && player.y > this.y) {
        this.mode = 'shake';
        this.modeT = 0.4;
      }
      return;
    }
    if (this.mode === 'shake') {
      this.modeT -= dt;
      if (this.modeT <= 0) this.mode = 'drop';
      return;
    }
    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
    this.y += this.vy * dt;
    const ty = Math.floor((this.y + this.h) / TILE);
    const tx = Math.floor(this.cx / TILE);
    if (map.isStandable(tx, ty) && this.y + this.h >= ty * TILE) {
      this.y = ty * TILE - this.h;
      this.state = 'gone';
      if (level) level.emit('shatter', this.cx, this.y + this.h);
    }
  }

  curl() {
    this.mode = 'shell';
    this.modeT = this.cfg.shellTime;
    this.vx = 0;
  }

  /** Kick a shell so it rolls away from `fromX`. */
  kick(fromX) {
    this.mode = 'roll';
    this.dir = fromX < this.cx ? 1 : -1;
    this.kickGrace = KICK_GRACE;
  }

  ledgeAhead(map) {
    const footX = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
    const tx = Math.floor(footX / TILE);
    const ty = Math.floor((this.y + this.h + 1) / TILE);
    // a slope going down continues the floor one row lower
    return !map.isStandable(tx, ty) && !map.isSlope(tx, ty + 1) && !map.isSlope(tx, ty - 1);
  }

  /** Flattened by a normal stomp. */
  squash() {
    this.state = 'squashed';
    this.stateT = 0.45;
    this.vx = 0;
    this.vy = 0;
  }

  /** Knocked out (spin jump, block bump, projectile, star): flips and falls. */
  defeat(fromX) {
    this.state = 'defeated';
    this.mode = 'normal';
    this.vy = -220;
    this.vx = fromX !== undefined && fromX > this.x ? -50 : 50;
  }
}
