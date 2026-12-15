import { TILE } from '../engine/constants.js';
import { moveBody } from '../engine/Collision.js';

/**
 * Boss characters. One per world, placed with a `boss` entity inside the
 * level's `arena`.
 *
 * THORNHORN (World 1, Sunny Meadows) - a huge rhino beetle wearing a crown of
 * brambles. Original design.
 *
 *   sleep    waiting in its arena until Rishi crosses the arena trigger
 *   intro    roars while the gates slam shut
 *   walk     plods towards Rishi
 *   windup   scrapes the ground (telegraphs a charge: it flashes and shakes)
 *   charge   rushes across the arena until it slams into a wall
 *   stunned  dizzy after hitting the wall: the best moment to stomp it
 *   crouch   (from phase 2) squats before a leap
 *   leap     jumps at Rishi; landing sends shockwaves along the floor
 *   hurt     knocked back and flashing (cannot be hurt again)
 *   defeated flips over and falls off the screen
 *
 * Damage: a stomp (or a spin-stomp) is one hit; touching it with the shine
 * star is one hit; every 4 sparks are one hit. 3 hits beat it. Each hit makes
 * it faster and adds new moves. Touching its body otherwise hurts Rishi.
 */
export const BOSS_KINDS = {
  thornhorn: {
    name: 'THORNHORN',
    w: 40,
    h: 30,
    hp: 3,
    sparksPerHit: 4,
    walkSpeed: [42, 52, 62],
    walkTime: [1.4, 1.1, 0.8],
    windup: [0.8, 0.65, 0.5],
    chargeSpeed: [190, 230, 265],
    stunTime: [1.9, 1.6, 1.3],
    leapsPerCycle: [0, 1, 2],
    hurtTime: 1.1,
    introTime: 1.6,
  },
};

const GRAVITY = 1000;
const MAX_FALL = 460;
const LEAP_VY = -430;
const WAVE_SPEED = 150;

export class Boss {
  constructor(kind, tx, ty, arena) {
    const k = BOSS_KINDS[kind];
    if (!k) throw new Error(`Unknown boss: ${kind}`);
    this.kind = kind;
    this.cfg = k;
    this.name = k.name;
    this.w = k.w;
    this.h = k.h;
    this.x = tx * TILE + TILE / 2 - k.w / 2;
    this.y = (ty + 1) * TILE - k.h;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.dir = -1;
    this.onGround = true;
    this.hp = k.hp;
    this.maxHp = k.hp;
    this.sparkHits = 0;
    this.state = 'sleep';
    this.stateT = 0;
    this.t = 0;
    this.leapsLeft = 0;
    this.arena = arena; // { x0, x1 } world px
    this.charges = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  /** 0, 1, 2 - gets harder with every hit taken. */
  get phase() {
    return Math.min(2, this.maxHp - this.hp);
  }

  get awake() {
    return this.state !== 'sleep';
  }

  get alive() {
    return this.state !== 'defeated' && this.state !== 'gone';
  }

  /** Can be hurt right now (and hurts Rishi on contact). */
  get vulnerable() {
    return this.alive && this.state !== 'sleep' && this.state !== 'intro' && this.state !== 'hurt';
  }

  /** Touching it hurts Rishi. */
  get dangerous() {
    return this.alive && this.state !== 'sleep' && this.state !== 'hurt' && this.state !== 'intro';
  }

  set(state) {
    this.state = state;
    this.stateT = 0;
  }

  wake() {
    if (this.state !== 'sleep') return;
    this.set('intro');
  }

  /** One hit. Returns true if this hit defeated it. */
  hit(fromX) {
    if (!this.vulnerable) return false;
    this.hp--;
    this.sparkHits = 0;
    if (this.hp <= 0) {
      this.set('defeated');
      this.vy = -320;
      this.vx = fromX < this.cx ? 60 : -60;
      return true;
    }
    this.set('hurt');
    this.vy = -220;
    this.vx = fromX < this.cx ? 110 : -110;
    this.onGround = false;
    return false;
  }

  /** A spark landed. Returns 'hit', 'defeated' or 'chip'. */
  sparkHit(fromX) {
    if (!this.vulnerable) return 'blocked';
    this.sparkHits++;
    if (this.sparkHits >= this.cfg.sparksPerHit) return this.hit(fromX) ? 'defeated' : 'hit';
    return 'chip';
  }

  update(dt, map, level) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.t += dt;
    this.stateT += dt;
    const k = this.cfg;
    const ph = this.phase;
    const player = level.player;
    const towards = player.cx < this.cx ? -1 : 1;

    if (this.state === 'gone' || this.state === 'sleep') return;
    if (this.state === 'defeated') {
      this.vy = Math.min(this.vy + GRAVITY * 0.6 * dt, MAX_FALL);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y > map.pixelHeight + 80 && this.stateT > 1.2) this.set('gone');
      return;
    }

    switch (this.state) {
      case 'intro':
        this.vx = 0;
        this.dir = towards;
        if (this.stateT >= k.introTime) this.set('walk');
        break;
      case 'walk':
        this.dir = towards;
        this.vx = this.dir * k.walkSpeed[ph];
        if (this.stateT >= k.walkTime[ph]) {
          this.vx = 0;
          if (this.leapsLeft > 0) this.set('crouch');
          else this.set('windup');
        }
        break;
      case 'windup':
        this.vx = 0;
        this.dir = towards;
        if (this.stateT >= k.windup[ph]) {
          this.set('charge');
          level.emit('bosscharge', this.cx, this.y + this.h);
        }
        break;
      case 'charge':
        this.vx = this.dir * k.chargeSpeed[ph];
        break;
      case 'stunned':
        this.vx = 0;
        if (this.stateT >= k.stunTime[ph]) {
          this.leapsLeft = k.leapsPerCycle[ph];
          this.set('walk');
        }
        break;
      case 'crouch':
        this.vx = 0;
        this.dir = towards;
        if (this.stateT >= 0.45) {
          // aim the leap at where Rishi is now
          const dx = player.cx - this.cx;
          const flight = (2 * -LEAP_VY) / GRAVITY;
          this.vx = Math.max(-200, Math.min(200, dx / flight));
          this.vy = LEAP_VY;
          this.onGround = false;
          this.leapsLeft--;
          this.set('leap');
          level.emit('bossleap', this.cx, this.y + this.h);
        }
        break;
      case 'leap':
        break;
      case 'hurt':
        if (this.stateT >= k.hurtTime && this.onGround) {
          // escape with a leap once it is angry enough, otherwise walk
          this.leapsLeft = k.leapsPerCycle[this.phase];
          this.set(this.leapsLeft > 0 ? 'crouch' : 'walk');
        }
        break;
      default:
        break;
    }

    // physics
    const wasAir = !this.onGround;
    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
    moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
    // stay inside the arena
    if (this.arena) {
      if (this.x < this.arena.x0) {
        this.x = this.arena.x0;
        this.hitWall = -1;
      } else if (this.x + this.w > this.arena.x1) {
        this.x = this.arena.x1 - this.w;
        this.hitWall = 1;
      }
    }
    if (this.state === 'charge' && this.hitWall) {
      this.vx = 0;
      this.set('stunned');
      this.charges++;
      level.emit('bossbonk', this.hitWall > 0 ? this.x + this.w : this.x, this.y + this.h / 2);
    }
    if (this.state === 'leap' && this.onGround && wasAir) {
      this.vx = 0;
      level.emit('bossquake', this.cx, this.y + this.h);
      // shockwaves both ways along the floor
      const fy = this.y + this.h - 5;
      level.spawnProjectile('wave', this.x - 6, fy, -WAVE_SPEED, 0);
      level.spawnProjectile('wave', this.x + this.w + 6, fy, WAVE_SPEED, 0);
      this.set(this.leapsLeft > 0 ? 'crouch' : 'windup');
    }
    if (this.state === 'hurt' && this.onGround) this.vx *= 0.85;
  }
}
