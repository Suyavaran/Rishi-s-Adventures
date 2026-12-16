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

  // ----------------------------------------------------------- Phase 4
  // These bosses run a move list (`moves[phase]`, repeated in order).
  // `guard` lists states in which a stomp HURTS Rishi (spikes out, claws up).
  // Every boss: 3 hits (the final boss 5); 4 sparks = 1 hit unless guarded.

  /** World 2 - a crystal golem. Slams the floor so rocks rain down, then
   *  rests with its crystal spikes pulled in: the moment to stomp it. */
  geodon: {
    name: 'GEODON',
    tip: 'STOMP IT WHILE IT RESTS!',
    w: 40,
    h: 34,
    hp: 3,
    sparksPerHit: 4,
    walkSpeed: [40, 50, 60],
    walkTime: [1.6, 1.3, 1.0],
    moves: [['walk', 'slam', 'tired'], ['walk', 'slam', 'slam', 'tired'], ['walk', 'slam', 'walk', 'slam', 'tired']],
    rocks: [3, 4, 5],
    tiredTime: [2.0, 1.7, 1.4],
    guard: ['walk', 'crouch', 'hop'],
    hurtTime: 1.1,
    introTime: 1.6,
  },
  /** World 3 - a giant scarab. Burrows into the sand, bursts up under
   *  Rishi and lands on its back. */
  kheprax: {
    name: 'KHEPRAX',
    tip: 'STOMP IT WHEN IT FLIPS OVER!',
    w: 40,
    h: 26,
    hp: 3,
    sparksPerHit: 4,
    walkSpeed: [50, 60, 70],
    walkTime: [1.2, 1.0, 0.8],
    moves: [['walk', 'burrow', 'tired'], ['walk', 'burrow', 'tired'], ['burrow', 'tired', 'burrow', 'tired']],
    burrowTime: [1.6, 1.3, 1.1],
    burrowSpeed: [120, 150, 180],
    eruptShots: [0, 3, 4],
    shot: 'sandball',
    tiredTime: [1.8, 1.5, 1.3],
    guard: ['walk'],
    hurtTime: 1.1,
    introTime: 1.6,
  },
  /** World 4 - a giant crab. Scuttles, raises its claws to blow bubbles,
   *  then slams its claws and gets them stuck for a moment. */
  pinchwell: {
    name: 'PINCHWELL',
    tip: 'STOMP ITS SHELL - NOT ITS CLAWS!',
    w: 44,
    h: 28,
    hp: 3,
    sparksPerHit: 4,
    walkSpeed: [70, 85, 100],
    walkTime: [1.4, 1.1, 0.9],
    moves: [['walk', 'shoot', 'slam', 'tired'], ['walk', 'shoot', 'walk', 'slam', 'tired'], ['walk', 'shoot', 'shoot', 'slam', 'tired']],
    shot: 'bubble',
    shots: [2, 3, 3],
    shotSpeed: 60,
    rocks: [0, 0, 0],
    slamWaves: true,
    tiredTime: [1.8, 1.5, 1.3],
    guard: ['shoot'],
    hurtTime: 1.1,
    introTime: 1.6,
  },
  /** World 5 - a great forest owl. Hovers, drops acorns, swoops, then
   *  perches on the ground to catch its breath. */
  hootshade: {
    name: 'HOOTSHADE',
    tip: 'STOMP IT WHEN IT LANDS!',
    w: 36,
    h: 30,
    hp: 3,
    sparksPerHit: 4,
    flies: true,
    walkSpeed: [0, 0, 0],
    walkTime: [0, 0, 0],
    moves: [['hover', 'swoop', 'perch'], ['hover', 'swoop', 'hover', 'perch'], ['hover', 'swoop', 'swoop', 'perch']],
    hoverTime: [2.2, 2.0, 1.8],
    hoverSpeed: [70, 85, 100],
    hoverHeight: 6,
    dropEvery: [1.0, 0.8, 0.6],
    drop: 'acorn',
    swoopSpeed: [190, 220, 250],
    tiredTime: [2.0, 1.7, 1.5],
    guard: [],
    hurtTime: 1.1,
    introTime: 1.6,
  },
  /** World 6 - a yeti. Slides at Rishi across the ice (bonks the wall),
   *  pounds the floor so icicles fall, and rolls snowballs. */
  frostfang: {
    name: 'FROSTFANG',
    tip: 'MAKE IT BUMP INTO THE WALL!',
    w: 38,
    h: 36,
    hp: 3,
    sparksPerHit: 4,
    walkSpeed: [45, 55, 65],
    walkTime: [1.2, 1.0, 0.8],
    windup: [0.8, 0.65, 0.5],
    chargeSpeed: [200, 235, 265],
    stunTime: [1.8, 1.5, 1.3],
    moves: [['walk', 'charge'], ['walk', 'shoot', 'charge', 'walk', 'slam'], ['shoot', 'charge', 'slam', 'charge']],
    shot: 'snowball',
    shots: [1, 2, 2],
    shotSpeed: 120,
    rocks: [3, 4, 5],
    rockKind: 'rock',
    tiredTime: [0.6, 0.5, 0.4],
    guard: [],
    hurtTime: 1.1,
    introTime: 1.6,
  },
  /** World 7 - a thunderbird. Calls lightning down on Rishi, swoops, and
   *  lands on the ground to rest. */
  stormbeak: {
    name: 'STORMBEAK',
    tip: 'DODGE THE LIGHTNING, STOMP IT WHEN IT LANDS!',
    w: 38,
    h: 28,
    hp: 3,
    sparksPerHit: 4,
    flies: true,
    walkSpeed: [0, 0, 0],
    walkTime: [0, 0, 0],
    moves: [['hover', 'swoop', 'perch'], ['hover', 'swoop', 'swoop', 'perch'], ['hover', 'swoop', 'hover', 'swoop', 'perch']],
    hoverTime: [2.4, 2.1, 1.9],
    hoverSpeed: [90, 105, 120],
    hoverHeight: 7,
    dropEvery: [0.9, 0.75, 0.6],
    drop: 'bolt',
    swoopSpeed: [220, 250, 280],
    tiredTime: [1.8, 1.5, 1.3],
    guard: [],
    hurtTime: 1.1,
    introTime: 1.6,
  },
  /** World 8 - KING MAGMAW, the final boss: charges, leaps with fire waves,
   *  hurls fireballs (too hot to stomp then) and shakes burning rocks down. */
  magmaw: {
    name: 'KING MAGMAW',
    tip: 'THE FINAL BATTLE! STOMP THE KING!',
    music: 'fortress',
    w: 44,
    h: 38,
    hp: 5,
    sparksPerHit: 5,
    walkSpeed: [45, 55, 65],
    walkTime: [1.2, 1.0, 0.8],
    windup: [0.75, 0.6, 0.5],
    chargeSpeed: [200, 235, 270],
    stunTime: [1.8, 1.5, 1.2],
    moves: [['walk', 'charge', 'walk', 'shoot'], ['walk', 'leap', 'charge', 'shoot', 'slam', 'tired'], ['leap', 'shoot', 'charge', 'slam', 'leap', 'tired']],
    shot: 'fireball',
    shots: [2, 3, 4],
    shotSpeed: 140,
    rocks: [3, 4, 6],
    rockKind: 'rock',
    tiredTime: [1.5, 1.3, 1.1],
    guard: ['shoot'],
    hurtTime: 1.0,
    introTime: 2.0,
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
    this.floorY = this.y + this.h; // arena floor (the boss starts on it)
    this.moveIdx = -1;
    this.shotsLeft = 0;
    this.shotT = 0;
    this.dropT = 0;
    this.target = null;
  }

  /** Stomping it now hurts Rishi (spikes out, claws up, on fire). */
  get guarded() {
    return !!this.cfg.guard && this.cfg.guard.includes(this.state);
  }

  /** Hidden underground: cannot touch or be touched. */
  get hidden() {
    return this.state === 'burrowed';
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
    return this.alive && this.state !== 'sleep' && this.state !== 'intro' && this.state !== 'hurt' && this.state !== 'burrowed';
  }

  /** Touching it hurts Rishi. */
  get dangerous() {
    return this.alive && this.state !== 'sleep' && this.state !== 'hurt' && this.state !== 'intro' && this.state !== 'burrowed';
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
    if (!this.vulnerable || this.guarded) return 'blocked';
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
    if (k.moves) {
      this.updateSequenced(dt, map, level);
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

  // ------------------------------------------------------------ sequenced

  /** Start the next move in this phase's move list. */
  nextMove(level) {
    const list = this.cfg.moves[this.phase];
    this.moveIdx = (this.moveIdx + 1) % list.length;
    this.startMove(list[this.moveIdx], level);
  }

  startMove(m, level) {
    const k = this.cfg;
    const ph = this.phase;
    this.vx = 0;
    switch (m) {
      case 'walk':
        this.set('walk');
        break;
      case 'charge':
        this.set('windup');
        break;
      case 'leap':
      case 'slam':
        this.set('crouch');
        this.crouchFor = m;
        break;
      case 'shoot':
        this.set('shoot');
        this.shotsLeft = k.shots[ph];
        this.shotT = 0.45;
        break;
      case 'burrow':
        this.set('dig');
        if (level) level.emit('bossdig', this.cx, this.floorY);
        break;
      case 'hover':
        this.set('hover');
        this.dropT = k.dropEvery[ph];
        break;
      case 'swoop': {
        const p = level.player;
        this.set('swoop');
        this.target = { x: p.cx, y: Math.min(p.y + p.h * 0.5, this.floorY - this.h * 0.5) };
        if (level) level.emit('bossswoop', this.cx, this.y);
        break;
      }
      case 'perch':
        this.set('perch');
        break;
      case 'tired':
        this.set('tired');
        break;
      default:
        this.set('walk');
    }
  }

  hoverY() {
    return this.floorY - this.cfg.hoverHeight * TILE - this.h;
  }

  updateSequenced(dt, map, level) {
    const k = this.cfg;
    const ph = this.phase;
    const player = level.player;
    const towards = player.cx < this.cx ? -1 : 1;
    let gravity = !k.flies || this.state === 'perch' || this.state === 'tired' || this.state === 'hurt';

    switch (this.state) {
      case 'intro':
        this.vx = 0;
        this.dir = towards;
        if (this.stateT >= k.introTime) {
          if (k.flies) {
            this.vy = -200;
            this.set('rise');
          } else this.nextMove(level);
        }
        break;
      case 'walk':
        this.dir = towards;
        this.vx = this.dir * k.walkSpeed[ph];
        if (this.stateT >= k.walkTime[ph]) this.nextMove(level);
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
        if (this.stateT >= k.stunTime[ph]) this.nextMove(level);
        break;
      case 'crouch':
        this.vx = 0;
        this.dir = towards;
        if (this.stateT >= 0.45) {
          if (this.crouchFor === 'leap') {
            const flight = (2 * -LEAP_VY) / GRAVITY;
            this.vx = Math.max(-200, Math.min(200, (player.cx - this.cx) / flight));
            this.vy = LEAP_VY;
            this.set('leap');
            level.emit('bossleap', this.cx, this.y + this.h);
          } else {
            this.vy = -300;
            this.set('hop');
          }
          this.onGround = false;
        }
        break;
      case 'shoot':
        this.vx = 0;
        this.dir = towards;
        this.shotT -= dt;
        if (this.shotT <= 0 && this.shotsLeft > 0) {
          this.shotsLeft--;
          this.shotT = 0.5;
          this.fire(level, player);
        }
        if (this.shotsLeft === 0 && this.shotT <= 0.1) this.nextMove(level);
        break;
      case 'dig':
        this.vx = 0;
        if (this.stateT >= 0.5) this.set('burrowed');
        break;
      case 'burrowed': {
        // travel underground towards Rishi, then burst up under him
        const dx = player.cx - this.cx;
        this.vx = Math.sign(dx) * Math.min(Math.abs(dx) * 4, k.burrowSpeed[ph]);
        if (this.stateT >= k.burrowTime[ph] && Math.abs(dx) < 20) {
          this.vx = 0;
          this.vy = -520;
          this.onGround = false;
          this.set('erupt');
          level.emit('bossquake', this.cx, this.floorY);
        } else if (this.stateT >= k.burrowTime[ph] + 1.2) {
          this.vy = -520;
          this.onGround = false;
          this.set('erupt');
        }
        break;
      }
      case 'erupt':
        break;
      case 'rise':
        gravity = false;
        this.vx = 0;
        this.y = Math.max(this.hoverY(), this.y - 160 * dt);
        if (this.y <= this.hoverY() + 0.5) this.nextMove(level);
        break;
      case 'hover': {
        gravity = false;
        const want = Math.max(this.arena.x0 + 8, Math.min(this.arena.x1 - this.w - 8, player.cx - this.w / 2));
        this.vx = Math.sign(want - this.x) * Math.min(Math.abs(want - this.x) * 3, k.hoverSpeed[ph]);
        this.dir = towards;
        this.y += (this.hoverY() + Math.sin(this.t * 3) * 4 - this.y) * Math.min(1, dt * 4);
        this.vy = 0;
        this.dropT -= dt;
        if (this.dropT <= 0) {
          this.dropT = k.dropEvery[ph];
          this.fire(level, player);
        }
        if (this.stateT >= k.hoverTime[ph]) this.nextMove(level);
        break;
      }
      case 'swoop': {
        gravity = false;
        const t = this.target;
        const dx = t.x - this.cx;
        const dy = t.y - (this.y + this.h / 2);
        const d = Math.hypot(dx, dy);
        const sp = k.swoopSpeed[ph];
        this.dir = dx < 0 ? -1 : 1;
        if (d < 8 || this.stateT > 2.2) {
          // pull up and away on the far side
          this.vy = 0;
          this.vx = this.dir * sp * 0.6;
          this.set('rise');
        } else {
          this.vx = (dx / d) * sp;
          this.vy = (dy / d) * sp;
        }
        break;
      }
      case 'perch':
        // glide down, then rest on the ground
        if (this.onGround) {
          this.vx = 0;
          this.set('tired');
        } else {
          const want = Math.max(this.arena.x0 + 24, Math.min(this.arena.x1 - this.w - 24, this.x));
          this.vx = Math.sign(want - this.x) * 40;
        }
        break;
      case 'tired':
        this.vx = 0;
        if (this.stateT >= k.tiredTime[ph]) {
          if (k.flies) {
            this.onGround = false;
            this.set('rise');
          } else this.nextMove(level);
        }
        break;
      case 'hurt':
        if (this.stateT >= k.hurtTime && (this.onGround || k.flies)) {
          // carry on with the (new phase's) move list where it left off
          if (k.flies) this.set('rise');
          else this.nextMove(level);
        }
        break;
      default:
        break;
    }

    // physics
    const wasAir = !this.onGround;
    if (gravity) this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
    if (this.state === 'burrowed') {
      this.x += this.vx * dt;
      this.hitWall = 0;
    } else if (gravity) moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
    else {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.hitWall = 0;
      this.onGround = false;
    }
    if (this.arena) {
      if (this.x < this.arena.x0) {
        this.x = this.arena.x0;
        this.hitWall = -1;
      } else if (this.x + this.w > this.arena.x1) {
        this.x = this.arena.x1 - this.w;
        this.hitWall = 1;
      }
    }
    if (this.y + this.h > this.floorY && !gravity) this.y = this.floorY - this.h;

    if (this.state === 'charge' && this.hitWall) {
      this.vx = 0;
      this.set('stunned');
      this.charges++;
      level.emit('bossbonk', this.hitWall > 0 ? this.x + this.w : this.x, this.y + this.h / 2);
      if (k.rocks && k.rockKind && ph > 0) this.rainRocks(level, 2);
    }
    const landed = this.onGround && wasAir;
    if (this.state === 'leap' && landed) {
      this.vx = 0;
      level.emit('bossquake', this.cx, this.y + this.h);
      const fy = this.y + this.h - 5;
      level.spawnProjectile('wave', this.x - 6, fy, -WAVE_SPEED, 0);
      level.spawnProjectile('wave', this.x + this.w + 6, fy, WAVE_SPEED, 0);
      this.nextMove(level);
    } else if (this.state === 'hop' && landed) {
      level.emit('bossslam', this.cx, this.y + this.h);
      if (k.slamWaves) {
        const fy = this.y + this.h - 5;
        level.spawnProjectile('wave', this.x - 6, fy, -WAVE_SPEED, 0);
        level.spawnProjectile('wave', this.x + this.w + 6, fy, WAVE_SPEED, 0);
      }
      if (k.rocks && k.rocks[ph]) this.rainRocks(level, k.rocks[ph]);
      this.nextMove(level);
    } else if (this.state === 'erupt' && landed) {
      this.vx = 0;
      level.emit('bossquake', this.cx, this.y + this.h);
      const n = k.eruptShots ? k.eruptShots[ph] : 0;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + ((i / Math.max(1, n - 1)) - 0.5) * 1.6;
        level.spawnProjectile(k.shot, this.cx, this.y + 4, Math.cos(a) * 150, Math.sin(a) * 260);
      }
      this.nextMove(level);
    }
    if (this.state === 'hurt' && this.onGround) this.vx *= 0.85;
    if (k.flies && this.state === 'hurt') {
      this.vy = Math.min(this.vy + GRAVITY * 0.5 * dt, 200);
    }
  }

  /** One attack shot (or a hovering drop) aimed at Rishi. */
  fire(level, player) {
    const k = this.cfg;
    const kind = this.state === 'hover' ? k.drop : k.shot;
    const mx = this.cx + this.dir * (this.w / 2);
    const my = this.y + this.h * 0.4;
    level.emit('bossshoot', mx, my);
    if (kind === 'bolt') {
      level.emit('thunder', player.cx, player.y);
      level.spawnProjectile('bolt', player.cx + (Math.random() - 0.5) * 8, this.y + this.h, 0, 420);
    } else if (kind === 'acorn') {
      level.spawnProjectile('acorn', this.cx, this.y + this.h, (player.cx - this.cx) * 0.6, 40);
    } else if (kind === 'snowball') {
      level.spawnProjectile('snowball', mx, this.y + this.h - 8, this.dir * (k.shotSpeed || 120), -60);
    } else {
      const dx = player.cx - mx;
      const dy = player.y + player.h / 2 - my;
      const d = Math.hypot(dx, dy) || 1;
      const sp = k.shotSpeed || 120;
      level.spawnProjectile(kind, mx, my, (dx / d) * sp, (dy / d) * sp);
    }
  }

  /** Rocks / icicles / embers shaken down from the ceiling. */
  rainRocks(level, n) {
    const kind = this.cfg.rockKind || 'rock';
    const span = this.arena.x1 - this.arena.x0 - 32;
    const map = level.map;
    for (let i = 0; i < n; i++) {
      // one aimed at Rishi, the rest spread out
      const x = i === 0 ? level.player.cx : this.arena.x0 + 16 + ((i * 0.618 + this.t * 0.37) % 1) * span;
      // start just under the ceiling (or 13 tiles up in the open)
      const tx = Math.floor(x / TILE);
      let ty = Math.floor((this.floorY - 1) / TILE);
      for (let k = 0; k < 13 && ty > 0 && !map.isSolid(tx, ty - 1); k++) ty--;
      level.spawnProjectile(kind, x, ty * TILE + 6, 0, 10 + i * 25);
    }
  }
}
