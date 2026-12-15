import { PLAYER_PHYSICS as P } from '../engine/constants.js';
import { approach, sign } from '../engine/Physics.js';
import { moveBody } from '../engine/Collision.js';

/**
 * Rishi - the player. Pure simulation (no rendering, no DOM).
 *
 * Position (x, y) is the TOP-LEFT of the hitbox in world pixels.
 * The sprite is drawn with its pivot (feet centre) at (x + w/2, y + h).
 *
 * Controls object (one fixed step):
 *   left, right, down, run, jump, spin   - held
 *   jumpPressed, spinPressed, runPressed - pressed this step
 *
 * Power-ups (Phase 2):
 *   power  null | 'growth' | 'spark' | 'cape' - a "form" that also absorbs
 *          one hit (Rishi loses the form instead of a heart)
 *   starT  invincibility time left;  speedT  speed-boost time left
 */
export const POWER_FORMS = ['growth', 'spark', 'cape'];
export class Rishi {
  constructor(x = 0, y = 0) {
    this.w = P.width;
    this.h = P.height;
    this.reset(x, y);
  }

  /** Place Rishi with his feet centred on world point (fx, fy). */
  static atFeet(fx, fy) {
    return new Rishi(fx - P.width / 2, fy - P.height);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.justLanded = false;
    this.slope = 0;
    this.riding = null;
    this.hitWall = 0;
    this.hitCeiling = false;
    this.ceilingTile = null;

    this.coyoteT = 0;
    this.jumpBufferT = 0;
    this.bufferedSpin = false;
    this.jumping = false; // rising from a jump/bounce (variable height applies)
    this.spinning = false;
    this.takeoffSpeed = 0;
    this.skidding = false;
    this.landT = 0;
    this.lastFallSpeed = 0;

    this.hearts = P.maxHearts;
    this.maxHearts = P.maxHearts;
    this.invulnT = 0;
    this.starT = 0;
    this.speedT = 0;
    this.speedMul = 1;
    this.stompChain = 0;
    this.power = null;
    this.gliding = false;
    this.flutterUsed = false;
    this.throwT = 0;
    this.flutterT = 0;
    this.fireCooldown = 0;

    this.dead = false;
    this.victory = false;
    this.frozen = false;
    this.animTime = 0;
    this.runPhase = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }
  get bottom() {
    return this.y + this.h;
  }

  /**
   * Advance one fixed step. Returns a list of event names produced
   * (e.g. 'jump', 'spin', 'land', 'skid') via the `events` array argument.
   */
  update(dt, c, map, events, platforms) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.animTime += dt;
    if (this.invulnT > 0) this.invulnT = Math.max(0, this.invulnT - dt);
    if (this.starT > 0) {
      this.starT = Math.max(0, this.starT - dt);
      if (this.starT === 0) events && events.push('starend');
    }
    if (this.speedT > 0) {
      this.speedT = Math.max(0, this.speedT - dt);
      if (this.speedT === 0) events && events.push('speedend');
    }
    this.speedMul = this.speedT > 0 ? P.speedBoost : 1;
    if (this.landT > 0) this.landT = Math.max(0, this.landT - dt);
    if (this.throwT > 0) this.throwT = Math.max(0, this.throwT - dt);
    if (this.flutterT > 0) this.flutterT = Math.max(0, this.flutterT - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    if (this.frozen) return;

    // ---- spark projectile (RUN button press, like a throw) ----
    if (c.runPressed && this.power === 'spark' && this.fireCooldown === 0) {
      this.fireCooldown = P.sparkCooldown;
      events && events.push('fire');
    }

    // ---- input timers: jump buffering + coyote time ----
    if (c.jumpPressed || c.spinPressed) {
      this.jumpBufferT = P.jumpBuffer;
      this.bufferedSpin = !!c.spinPressed && !c.jumpPressed;
    } else if (this.jumpBufferT > 0) {
      this.jumpBufferT = Math.max(0, this.jumpBufferT - dt);
    }
    if (this.onGround) this.coyoteT = P.coyoteTime;
    else if (this.coyoteT > 0) this.coyoteT = Math.max(0, this.coyoteT - dt);

    const dir = (c.right ? 1 : 0) - (c.left ? 1 : 0);
    let maxSpeed = (c.run ? P.runSpeed : P.walkSpeed) * this.speedMul;
    // Uphill is a little slower (gentle slopes less so than steep ones).
    if (this.onGround && this.slope && dir !== 0 && this.slope * dir < 0) maxSpeed *= 1 - P.uphillPenalty * Math.abs(this.slope);

    // ---- horizontal ----
    this.skidding = false;
    if (this.onGround) {
      if (dir !== 0) {
        if (this.vx !== 0 && sign(this.vx) !== dir) {
          // reversing: skid
          this.vx = approach(this.vx, 0, P.skidDecel * dt);
          if (Math.abs(this.vx) > P.skidThreshold) {
            this.skidding = true;
            events && events.push('skid');
          }
          if (this.vx === 0) this.vx = dir * 1;
        } else if (Math.abs(this.vx) > maxSpeed) {
          // over the cap (e.g. released RUN): ease down, don't snap
          this.vx = approach(this.vx, dir * maxSpeed, P.groundFriction * dt);
        } else {
          this.vx = approach(this.vx, dir * maxSpeed, P.groundAccel * dt);
        }
        this.facing = dir;
      } else {
        this.vx = approach(this.vx, 0, P.groundFriction * dt);
      }
    } else {
      // Airborne: keep take-off momentum, steer with air acceleration.
      const airMax = Math.max(maxSpeed, this.takeoffSpeed);
      if (dir !== 0) {
        const turning = this.vx !== 0 && sign(this.vx) !== dir;
        const accel = turning ? P.airTurnAccel : P.airAccel;
        if (turning || Math.abs(this.vx) < airMax) {
          this.vx = approach(this.vx, dir * airMax, accel * dt);
        }
        if (!this.spinning) this.facing = dir;
      }
    }

    // ---- golden cape twirl: SPIN in mid-air gives one upward flap per jump ----
    if (this.power === 'cape' && c.spinPressed && !this.onGround && this.coyoteT === 0 && !this.flutterUsed) {
      this.flutterUsed = true;
      this.flutterT = 0.3;
      this.vy = Math.min(this.vy, P.capeFlutterVelocity);
      this.jumping = true;
      this.spinning = false;
      this.jumpBufferT = 0;
      events && events.push('flutter');
    }

    // ---- jump start ----
    if (this.jumpBufferT > 0 && (this.onGround || this.coyoteT > 0)) {
      const spin = this.bufferedSpin;
      const base = spin ? P.spinJumpVelocity : P.jumpVelocity;
      this.vy = base - P.jumpSpeedBonus * Math.abs(this.vx);
      this.jumping = true;
      this.spinning = spin;
      this.takeoffSpeed = Math.abs(this.vx);
      this.onGround = false;
      this.coyoteT = 0;
      this.jumpBufferT = 0;
      events && events.push(spin ? 'spin' : 'jump');
    }

    // ---- gravity (variable jump height) ----
    const held = this.spinning || this.flutterT > 0 ? c.spin || c.jump : c.jump;
    let g;
    if (this.vy < 0) g = this.jumping && held ? P.gravity : P.gravityCut;
    else g = P.gravityFall;
    if (this.vy < 0 && !held) this.jumping = false;
    // Golden cape glide: hold JUMP while falling.
    const wasGliding = this.gliding;
    this.gliding = this.power === 'cape' && !this.onGround && this.vy >= 0 && c.jump && !this.spinning;
    if (this.gliding && !wasGliding) events && events.push('glide');
    const maxFall = this.gliding ? P.capeGlideFall : P.maxFall;
    this.vy = this.vy > maxFall ? Math.max(maxFall, this.vy - P.gravityFall * 2 * dt) : Math.min(this.vy + g * dt, maxFall);
    if (this.gliding) {
      // keep drifting forward while gliding
      const glideSpeed = Math.max(P.walkSpeed, this.takeoffSpeed);
      if (dir === 0) this.vx = approach(this.vx, this.facing * glideSpeed * 0.8, P.airAccel * 0.3 * dt);
    }

    // ---- move & collide ----
    const fallSpeed = this.vy;
    moveBody(this, map, dt, { dropThrough: false, platforms });

    if (this.hitCeiling) {
      this.jumping = false;
      events && events.push('ceiling');
    }
    if (this.justLanded) {
      this.lastFallSpeed = fallSpeed;
      this.jumping = false;
      this.spinning = false;
      this.gliding = false;
      this.flutterUsed = false;
      this.stompChain = 0;
      this.takeoffSpeed = 0;
      if (this.riding && this.riding.spring) {
        // springboard: launch (hold JUMP for the full height)
        const spring = this.riding;
        this.launch(P.springVelocity);
        spring.squashT = 0.18;
        events && events.push('spring');
        return;
      }
      if (fallSpeed > 260) {
        this.landT = 0.09;
        events && events.push('land');
      }
    }
    if (this.onGround) this.takeoffSpeed = 0;

    // Animation phase for the run cycle advances with ground speed.
    if (this.onGround) this.runPhase += Math.abs(this.vx) * dt;
  }

  /** Launched upward (springboard). Holding JUMP keeps the full height. */
  launch(vy) {
    this.vy = vy;
    this.jumping = true;
    this.spinning = false;
    this.onGround = false;
    this.riding = null;
    this.coyoteT = 0;
    this.flutterUsed = false;
    this.takeoffSpeed = Math.abs(this.vx);
  }

  /** Collect a power-up item. Returns true if the form changed. */
  givePower(kind) {
    switch (kind) {
      case 'growth':
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        if (this.power) return false; // never downgrades spark/cape
        this.power = 'growth';
        return true;
      case 'spark':
      case 'cape': {
        const changed = this.power !== kind;
        this.power = kind;
        return changed;
      }
      case 'star':
        this.starT = P.starTime;
        return true;
      case 'speed':
        this.speedT = P.speedTime;
        return true;
      default:
        return false;
    }
  }

  /** Bounce off an enemy. */
  bounce(heldJump, spin) {
    this.vy = spin ? P.spinStompBounce : heldJump ? P.stompBounceHeld : P.stompBounce;
    this.jumping = true;
    this.onGround = false;
    this.coyoteT = 0;
  }

  get invulnerable() {
    return this.invulnT > 0 || this.starT > 0;
  }

  /**
   * Take a hit. A power form absorbs it (the form is lost); otherwise one
   * heart is lost. Returns 'powerdown', 'hurt', 'dead' or 'ignored'.
   */
  hurt() {
    if (this.invulnerable || this.dead) return 'ignored';
    if (this.power) {
      this.power = null;
      this.gliding = false;
      this.invulnT = P.invulnTime;
      return 'powerdown';
    }
    this.hearts -= 1;
    if (this.hearts <= 0) {
      this.hearts = 0;
      this.die();
      return 'dead';
    }
    this.invulnT = P.invulnTime;
    return 'hurt';
  }

  die() {
    this.dead = true;
    this.power = null;
    this.gliding = false;
    this.starT = 0;
    this.speedT = 0;
    this.vx = 0;
    this.vy = -320;
    this.frozen = true;
  }

  /** Advance the death animation (hop up, then fall off screen). */
  updateDeath(dt) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.animTime += dt;
    if (this.animTime < 0) return;
    this.vy = Math.min(this.vy + P.gravityFall * 0.7 * dt, P.maxFall);
    this.y += this.vy * dt;
  }

  /**
   * Which sprite frame to show. Returns { frame, flip }.
   * Frame names match public/assets/characters/rishi_atlas.json.
   */
  animationFrame() {
    let frame = 'idle';
    let flip = this.facing < 0;
    if (this.dead) {
      frame = 'fall';
      flip = false;
    } else if (this.victory) {
      frame = this.onGround ? 'victory' : 'rise';
    } else if (this.gliding) {
      frame = 'glide';
    } else if (this.throwT > 0) {
      frame = this.onGround ? 'run3' : 'fall';
    } else if (!this.onGround) {
      if (this.spinning || this.flutterT > 0) {
        const seq = ['fall', 'spin', 'fall', 'spin'];
        const i = Math.floor(this.animTime * 20) % 4;
        frame = seq[i];
        flip = i >= 2;
      } else if (this.vy < -180) frame = 'rise';
      else if (this.vy < 60) frame = 'jump';
      else frame = 'fall';
    } else if (this.landT > 0) {
      frame = 'land';
    } else if (this.skidding) {
      frame = 'skid';
      flip = this.vx < 0;
    } else if (Math.abs(this.vx) > 4) {
      // ping-pong through the three running frames; distance driven
      const seq = ['run1', 'run2', 'run3', 'run2'];
      const stride = 9; // pixels travelled per frame
      frame = seq[Math.floor(this.runPhase / stride) % 4];
    }
    return { frame, flip };
  }
}
