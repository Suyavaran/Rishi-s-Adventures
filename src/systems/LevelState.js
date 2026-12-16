import { TILE, PLAYER_PHYSICS, SCORE, COINS_PER_LIFE, MAX_LIVES } from '../engine/constants.js';
import { TileMap } from '../engine/TileMap.js';
import { T } from '../engine/Tiles.js';
import { aabbOverlap } from '../engine/Physics.js';
import { moveX, moveY, rectHitsSolid } from '../engine/Collision.js';
import { Rishi, POWER_FORMS } from '../entities/Rishi.js';
import { Enemy } from '../entities/Enemy.js';
import { PowerUp } from '../entities/PowerUp.js';
import { Platform, Spring } from '../entities/Platform.js';
import { Projectile } from '../entities/Projectile.js';
import { Boss } from '../entities/Boss.js';
import { Trap } from '../entities/Trap.js';

const ENEMY_ACTIVATE_RANGE = 340;
const DEATH_TIME = 2.4;
const COMPLETE_TIME = 3.2;
const MULTI_COIN_MAX = 8;
const WARP_IN = 0.5;
const WARP_OUT = 0.4;
const PROJECTILE_RANGE = 340;
const ITEM_CONTENTS = new Set(['heart', 'life', 'growth', 'spark', 'cape', 'star', 'speed']);

/**
 * The live state of one level: map, Rishi, enemies, items, platforms,
 * projectiles, portals, checkpoints, goal.
 * Pure simulation with no DOM, audio or rendering. Anything the presentation
 * layer needs to react to (sounds, particles, saving) is pushed to `events`
 * as { type, x, y, ... } and drained by the scene each frame.
 *
 * status: playing -> dying -> dead          (scene respawns / game over)
 *         playing -> complete -> finished   (scene tallies & saves)
 * While a portal warp runs (this.warp), the world is paused.
 */
export class LevelState {
  constructor(levelData, opts = {}) {
    this.data = levelData;
    this.id = levelData.id;
    this.map = TileMap.fromLevel(levelData);
    this.stats = opts.stats || { coins: 0, score: 0, lives: 5 };
    this.events = [];
    this.status = 'playing';
    this.statusT = 0;
    this.time = opts.time || 0;
    this.coinsThisLevel = 0;
    this.items = [];
    this.enemies = [];
    this.checkpoints = [];
    this.decos = [];
    this.signs = [];
    this.platforms = [];
    this.springs = [];
    this.projectiles = [];
    this.portals = [];
    this.traps = [];
    this.goal = null;
    this.spawn = null;
    this.boss = null;
    this.bossFight = null; // null (no boss) | 'idle' | 'active' | 'won'
    this.arena = null;
    this.warp = null;
    this.multiCoin = new Map();
    this.activeCheckpoint = null;
    this.totalCoins = this.map.countTiles(T.COIN);
    this._pEvents = [];

    for (const e of levelData.entities || []) {
      switch (e.type) {
        case 'spawn':
          this.spawn = { tx: e.x, ty: e.y };
          break;
        case 'enemy':
          this.enemies.push(new Enemy(e.kind, e.x, e.y, { dir: e.dir }));
          break;
        case 'checkpoint':
          this.checkpoints.push({
            id: e.id,
            tx: e.x,
            ty: e.y,
            x: e.x * TILE,
            y: (e.y + 1) * TILE - 48,
            w: TILE,
            h: 48,
            active: false,
            t: 0,
          });
          break;
        case 'goal':
          this.goal = { tx: e.x, ty: e.y, x: e.x * TILE, y: (e.y + 1) * TILE - 200, w: TILE * 2, h: 200 };
          break;
        case 'deco':
          this.decos.push({ kind: e.kind, tx: e.x, ty: e.y });
          break;
        case 'sign':
          this.signs.push({ tx: e.x, ty: e.y, text: e.text || '' });
          break;
        case 'platform':
          this.platforms.push(new Platform(e));
          break;
        case 'spring':
          this.springs.push(new Spring(e));
          break;
        case 'portal':
          this.portals.push({ id: e.id, to: e.to, tx: e.x, ty: e.y, x: e.x * TILE - 2, y: (e.y + 1) * TILE - 34, w: 20, h: 34 });
          break;
        case 'boss':
          this.bossDef = e;
          break;
        case 'trap':
          this.traps.push(new Trap(e));
          break;
        default:
          break;
      }
    }
    this.checkpoints.sort((a, b) => a.x - b.x);
    // Boss arena: Rishi crossing `trigger` wakes the boss, shuts the gates and
    // locks the camera to the arena until the boss is beaten.
    if (levelData.arena && this.bossDef) {
      const a = levelData.arena;
      this.arena = { x0: a.x * TILE, x1: (a.x + a.w) * TILE, trigger: (a.trigger ?? a.x + 4) * TILE, id: 'arena', bg: null };
      this.boss = new Boss(this.bossDef.kind, this.bossDef.x, this.bossDef.y, this.arena);
      this.bossFight = 'idle';
    }
    this.solids = [...this.platforms, ...this.springs, ...this.traps.filter((t) => t.isCrusher)];

    // Camera rooms (tile ranges); the main level is everything else.
    this.rooms = (levelData.rooms || []).map((r) => ({ x0: r.x * TILE, x1: (r.x + r.w) * TILE, bg: r.bg || null, id: r.id || null }));

    // Secret passages: connected groups of fake-wall tiles.
    this.secretRegion = new Int16Array(this.map.width * this.map.height).fill(-1);
    this.secretsFound = new Set();
    this.activeSecret = -1;
    this.secretCount = labelRegions(this.map, T.FAKE_WALL, this.secretRegion);

    let sx = this.spawn ? this.spawn.tx : 2;
    let sy = this.spawn ? this.spawn.ty : 0;
    const cp = opts.checkpointId ? this.checkpoints.find((c) => c.id === opts.checkpointId) : null;
    if (cp) {
      for (const c of this.checkpoints) if (c.x <= cp.x) c.active = true;
      this.activeCheckpoint = cp.id;
      sx = cp.tx + 1;
      sy = cp.ty;
    }
    this.player = Rishi.atFeet(sx * TILE + TILE / 2, (sy + 1) * TILE);
    this.player.onGround = true;
    this.player.portalLock = null;
    if (opts.hearts) this.player.hearts = Math.min(opts.hearts, this.player.maxHearts);
    if (POWER_FORMS.includes(opts.power)) this.player.power = opts.power;
    // Assist mode: pits, lava and quicksand cost a heart instead of a life,
    // and Rishi is put back on the last firm ground he stood on.
    this.assist = !!opts.assist;
    this.safeSpot = { x: this.player.x, y: this.player.y };
  }

  emit(type, x, y, extra) {
    const ev = { type, x, y };
    if (extra) Object.assign(ev, extra);
    this.events.push(ev);
    return ev;
  }

  drainEvents() {
    const evs = this.events;
    this.events = [];
    return evs;
  }

  /** The camera room containing world x (bonus rooms), else the main area. */
  roomAt(x) {
    if (this.bossFight === 'active') return this.arena;
    for (const r of this.rooms) if (x >= r.x0 && x < r.x1) return r;
    // a fresh object: LevelScene keeps the last one to notice room changes
    const main = { x0: 0, x1: this.map.pixelWidth, bg: null, id: 'main' };
    // the main area ends where the first room to the right begins
    for (const r of this.rooms) if (r.x0 > x && r.x0 < main.x1) main.x1 = r.x0;
    for (const r of this.rooms) if (r.x1 <= x && r.x1 > main.x0) main.x0 = r.x1;
    return main;
  }

  /** One fixed simulation step. */
  step(dt, controls) {
    this.map.updateBumps(dt);
    this.statusT += dt;
    const p = this.player;

    if (this.status === 'dying') {
      p.updateDeath(dt);
      if (this.statusT >= DEATH_TIME) {
        this.status = 'dead';
        this.stats.lives = Math.max(0, this.stats.lives - 1);
      }
      return;
    }
    if (this.status === 'dead' || this.status === 'finished') return;

    if (this.status === 'complete') {
      // Victory pose: Rishi settles to the ground, enemies vanish.
      p.update(dt, NO_INPUT, this.map, null, this.solids);
      p.vx *= 0.9;
      if (this.statusT >= COMPLETE_TIME) this.status = 'finished';
      this.updateItems(dt);
      return;
    }

    if (this.warp) {
      this.updateWarp(dt);
      return;
    }

    this.time += dt;

    // --- platforms & springs, then carry whoever stands on a platform
    for (const pl of this.platforms) pl.update(dt, this.time, p.riding === pl, this.map.pixelHeight);
    for (const s of this.springs) s.update(dt);
    for (const t of this.traps) t.update(dt, this.map, p);
    const preX = p.x;
    const preY = p.y;
    const r = p.riding;
    if (r && !p.dead && r.solidTop !== false) {
      const cdx = r.x - r.prevX;
      const cdy = r.y - r.prevY;
      if (cdx) moveX(p, this.map, cdx, 8);
      if (cdy < 0) moveY(p, this.map, cdy, {});
      else if (cdy > 0) p.y += cdy;
    }

    // --- wind gusts (Frost Mountains): level.wind = {speed, period, duty}
    const calm = p.windX === 0;
    p.windX = this.windAt(this.time);
    if (calm && p.windX !== 0) this.emit('gust', p.cx, p.y, { dir: Math.sign(p.windX) });

    // --- Rishi
    this._pEvents.length = 0;
    const wasSpinning = p.spinning;
    p.update(dt, controls, this.map, this._pEvents, this.solids);
    if (p.justLanded && wasSpinning && p.power && !p.riding) this.spinBreak();
    p.prevX = preX; // interpolate the carried motion too
    p.prevY = preY;
    for (const name of this._pEvents) {
      if (name === 'skid') {
        if (Math.floor(this.time * 30) % 3 === 0) this.emit('dust', p.cx, p.bottom);
        if (!p.wasSkidding) this.emit('skid', p.cx, p.bottom);
      } else if (name === 'fire') {
        this.fireSpark();
      } else if (name === 'ceiling') {
        // a bonk on a plain ceiling (blocks make their own sound)
        if (!p.ceilingTile) this.emit('bonk', p.cx, p.y);
      } else {
        this.emit(name, p.cx, p.bottom);
      }
    }
    p.wasSkidding = this._pEvents.includes('skid');
    if (p.hitCeiling && p.ceilingTile) this.hitBlock(p.ceilingTile.tx, p.ceilingTile.ty);
    this.checkHazards();
    this.checkTraps();

    this.collectCoins();
    this.updateEnemies(dt, controls);
    if (this.boss) this.updateBoss(dt, controls);
    this.updateProjectiles(dt);
    this.updateItems(dt);
    this.updateCheckpoints();
    this.updateSecrets();
    this.updatePortals();
    this.checkGoal();

    if (p.y > this.map.pixelHeight + PLAYER_PHYSICS.deathFallMargin && this.status === 'playing') {
      this.hazardDeath(true);
    }
    if (this.assist) this.noteSafeSpot();
  }

  checkTraps() {
    const p = this.player;
    if (p.dead || this.status !== 'playing') return;
    for (const t of this.traps) {
      // sounds for traps near Rishi (on screen or about to be)
      if (t.kind === 'flamejet') {
        const st = t.jetState;
        if (st !== t.lastJet && Math.abs(t.tx * TILE - p.cx) < 260) {
          if (st === 'on') this.emit('flame', t.tx * TILE + 8, t.ty * TILE);
          else if (st === 'warn') this.emit('flamewarn', t.tx * TILE + 8, t.ty * TILE);
        }
        t.lastJet = st;
      } else if (t.kind === 'lavabubble' && t.leapt) {
        t.leapt = false;
        if (Math.abs(t.x - p.cx) < 260) this.emit('blub', t.x + 6, t.y);
      }
      if (t.kind === 'crusher' && t.landed) {
        t.landed = false;
        this.emit('crush', t.x + t.w / 2, t.y + t.h);
      }
      if (!t.hurts(p)) continue;
      if (t.kind === 'crusher') {
        // squeeze Rishi out to the nearer side
        p.x = p.cx < t.x + t.w / 2 ? t.x - p.w - 1 : t.x + t.w + 1;
        p.vx = 0;
      }
      if (!p.invulnerable) this.hurtPlayer();
    }
  }

  /** Wind push (px/s) at time t: gusts blow for `duty` of each period. */
  windAt(t) {
    const w = this.data.wind;
    if (!w) return 0;
    const ph = (t % w.period) / w.period;
    const duty = w.duty ?? 0.45;
    if (ph < 0.12) return 0; // calm, with a warning (see windWarning)
    if (ph < 0.12 + duty) {
      const k = Math.min(1, (ph - 0.12) / 0.06, (0.12 + duty - ph) / 0.06);
      return w.speed * k;
    }
    return 0;
  }

  /** True in the moment before a gust (snow flurries start). */
  windWarning(t) {
    const w = this.data.wind;
    if (!w) return false;
    return (t % w.period) / w.period < 0.12;
  }

  // ------------------------------------------------------------------ blocks
  hitBlock(tx, ty) {
    const map = this.map;
    const d = map.def(tx, ty);
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE;
    if (d.hidden) {
      map.set(tx, ty, T.USED);
      this.emit('reveal', cx, cy);
    } else if (!d.bump) {
      this.emit('thud', cx, cy);
      return;
    }
    map.bump(tx, ty);
    this.bumpAbove(tx, ty);

    if (d.breakable) {
      map.set(tx, ty, T.EMPTY);
      map.bumps.delete(ty * map.width + tx);
      this.addScore(SCORE.brick);
      this.emit('break', cx, cy + TILE / 2);
      return;
    }
    if (d.contents === 'coin') {
      this.addCoins(1);
      this.emit('coinpop', cx, cy);
      if (!d.hidden) map.set(tx, ty, T.USED);
    } else if (d.contents === 'multicoin') {
      const k = ty * map.width + tx;
      const n = (this.multiCoin.get(k) || 0) + 1;
      this.multiCoin.set(k, n);
      this.addCoins(1);
      this.emit('coinpop', cx, cy);
      if (n >= MULTI_COIN_MAX) map.set(tx, ty, T.USED);
    } else if (ITEM_CONTENTS.has(d.contents)) {
      this.items.push(new PowerUp(d.contents, tx, ty, this.player.cx < cx ? 1 : -1));
      this.emit('itempop', cx, cy, { kind: d.contents });
      map.set(tx, ty, T.USED);
    }
  }

  /**
   * A powered-up Rishi landing from a spin jump drills through bricks under
   * his feet (and keeps spinning down onto the next ones).
   */
  spinBreak() {
    const p = this.player;
    const ty = Math.floor((p.bottom + 1) / TILE);
    const tx0 = Math.floor(p.x / TILE);
    const tx1 = Math.floor((p.x + p.w - 0.01) / TILE);
    let broke = false;
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!this.map.def(tx, ty).breakable) continue;
      this.map.set(tx, ty, T.EMPTY);
      this.addScore(SCORE.brick);
      this.emit('break', tx * TILE + TILE / 2, ty * TILE + TILE / 2);
      broke = true;
    }
    // still standing on something solid next to the broken bricks?
    if (broke && !rectHitsSolid(this.map, p.x, p.y + 1, p.w, p.h)) {
      p.onGround = false;
      p.spinning = true;
      p.vy = 60;
    }
  }

  /** Bumping a block knocks out enemies and collects coins sitting on it. */
  bumpAbove(tx, ty) {
    const top = ty * TILE;
    const x0 = tx * TILE;
    for (const e of this.enemies) {
      if (!e.alive || e.harmless) continue;
      if (Math.abs(e.y + e.h - top) < 3 && e.x + e.w > x0 && e.x < x0 + TILE) {
        e.defeat(x0 + TILE / 2);
        this.addScore(SCORE.stompChain[0]);
        this.emit('kick', e.x + e.w / 2, e.y);
      }
    }
    if (this.map.get(tx, ty - 1) === T.COIN) {
      this.map.set(tx, ty - 1, T.EMPTY);
      this.addCoins(1);
      this.emit('coinpop', x0 + TILE / 2, top - TILE);
    }
  }

  /**
   * Thorns hurt on contact. Standing on them bounces Rishi up (so he is never
   * stuck on them); touching them from the side pushes him away.
   */
  checkHazards() {
    const p = this.player;
    if (p.dead || this.status !== 'playing') return;
    const map = this.map;
    // lava: fatal (a few px of grace around the hitbox)
    {
      const x0 = Math.floor((p.x + 3) / TILE);
      const x1 = Math.floor((p.x + p.w - 3) / TILE);
      const y0 = Math.floor((p.y + 4) / TILE);
      const y1 = Math.floor((p.y + p.h - 3) / TILE);
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          if (map.get(tx, ty) === T.LAVA) {
            this.emit('lavaburn', p.cx, p.bottom);
            this.hazardDeath(false);
            return;
          }
        }
      }
    }
    // quicksand: sinking in over his head is fatal
    if (p.inSand && map.tileAtPx(p.cx, p.y + 3) === T.QUICKSAND) {
      this.emit('sandsink', p.cx, p.y);
      this.hazardDeath(false);
      return;
    }
    const tx0 = Math.floor(p.x / TILE);
    const tx1 = Math.floor((p.x + p.w - 0.01) / TILE);
    const ty0 = Math.floor(p.y / TILE);
    const ty1 = Math.floor((p.y + p.h - 0.01) / TILE);
    const footRow = Math.floor((p.y + p.h + 1) / TILE);
    let below = false;
    for (let tx = tx0; tx <= tx1; tx++) if (this.isThorn(tx, footRow)) below = true;
    below = below && p.onGround;
    let side = 0;
    for (let ty = ty0; ty <= ty1; ty++) {
      if (this.isThorn(Math.floor((p.x - 1) / TILE), ty)) side = 1;
      if (this.isThorn(Math.floor((p.x + p.w + 1) / TILE), ty)) side = -1;
    }
    const above = p.hitCeiling && p.ceilingTile && this.isThorn(p.ceilingTile.tx, p.ceilingTile.ty);
    if (!below && !side && !above) return;
    if (!p.invulnerable) this.hurtPlayer();
    if (p.dead) return;
    if (below) {
      p.vy = -300;
      p.onGround = false;
      p.jumping = false;
    } else if (side) {
      p.vx = side * 120;
    }
  }

  isThorn(tx, ty) {
    return this.map.get(tx, ty) === T.THORNS;
  }

  // ------------------------------------------------------------------ coins
  collectCoins() {
    const p = this.player;
    const tx0 = Math.floor(p.x / TILE);
    const tx1 = Math.floor((p.x + p.w - 0.01) / TILE);
    const ty0 = Math.floor(p.y / TILE);
    const ty1 = Math.floor((p.y + p.h - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (this.map.get(tx, ty) === T.COIN) {
          this.map.set(tx, ty, T.EMPTY);
          this.addCoins(1);
          this.emit('coin', tx * TILE + TILE / 2, ty * TILE + TILE / 2);
        }
      }
    }
  }

  addCoins(n) {
    this.stats.coins += n;
    this.coinsThisLevel += n;
    this.addScore(SCORE.coin * n);
    while (this.stats.coins >= COINS_PER_LIFE) {
      this.stats.coins -= COINS_PER_LIFE;
      this.addLife();
    }
  }

  addScore(n) {
    this.stats.score = Math.min(99999999, this.stats.score + n);
  }

  addLife() {
    this.stats.lives = Math.min(MAX_LIVES, this.stats.lives + 1);
    this.emit('1up', this.player.cx, this.player.y);
  }

  /** Score for a stomp / shell chain; every hit past the table is a 1UP. */
  chainScore(n, x, y) {
    if (n > SCORE.stompChain.length) this.addLife();
    else this.addScore(SCORE.stompChain[Math.max(0, n - 1)]);
    return n;
  }

  // ---------------------------------------------------------------- enemies
  updateEnemies(dt, controls) {
    const p = this.player;
    const enemies = this.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active && Math.abs(e.x - p.x) < ENEMY_ACTIVATE_RANGE) e.activate(p.x);
      e.update(dt, this.map, this);
    }
    // Walkers bump into each other and turn around.
    const bumps = (e) => e.alive && e.active && e.cfg.behavior !== 'flyer' && !e.harmless && !e.rolling;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (!bumps(a)) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (!bumps(b)) continue;
        if (aabbOverlap(a, b)) {
          if (a.x < b.x) {
            a.dir = -1;
            b.dir = 1;
          } else {
            a.dir = 1;
            b.dir = -1;
          }
        }
      }
    }
    // Rolling shells knock out everything they touch.
    for (const s of enemies) {
      if (!s.alive || !s.rolling) continue;
      for (const o of enemies) {
        if (o === s || !o.alive || o.harmless || !aabbOverlap(s, o)) continue;
        o.defeat(s.cx);
        s.chain = (s.chain || 0) + 1;
        this.chainScore(s.chain);
        this.emit('kick', o.cx, o.y, { chain: s.chain });
        if (o.rolling || o.idleShell) {
          s.defeat(o.cx);
          break;
        }
      }
    }

    if (p.dead) return;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.harmless || !aabbOverlap(p, e)) continue;
      if (p.starT > 0) {
        e.defeat(p.cx);
        this.addScore(SCORE.stompChain[0]);
        this.emit('kick', e.x + e.w / 2, e.y);
        continue;
      }
      // A stomp: Rishi is moving down and his feet were above the enemy's
      // upper half on the previous step.
      const descending = p.vy > 0 || p.y > p.prevY;
      const stomp = descending && p.prevY + p.h <= e.prevY + Math.max(7, e.h * 0.55);

      if (e.cfg.behavior === 'armored' && !(stomp && p.spinning)) {
        this.touchArmored(p, e, stomp, controls);
        continue;
      }
      if (stomp) {
        if (e.cfg.spiky && !p.spinning) {
          this.hurtPlayer();
          if (!p.dead) p.bounce(false, false);
          continue;
        }
        if (e.cfg.tough && e.mode !== 'bare' && !p.spinning) {
          // knight: the first stomp knocks the helmet off
          e.mode = 'bare';
          e.cfg = { ...e.cfg, speed: e.cfg.speed * 1.9 };
          this.emit('clank', e.cx, e.y);
          p.bounce(controls.jump, false);
          p.y = Math.min(p.y, e.y - p.h);
          continue;
        }
        p.stompChain++;
        this.chainScore(p.stompChain);
        if (p.spinning) {
          e.state = 'gone';
          this.emit('spinkill', e.x + e.w / 2, e.y + e.h / 2);
          p.bounce(controls.jump || controls.spin, true);
        } else {
          e.squash();
          this.emit('stomp', e.x + e.w / 2, e.y, { chain: p.stompChain });
          p.bounce(controls.jump, false);
        }
        p.y = Math.min(p.y, e.y - p.h);
      } else if (!p.invulnerable) {
        this.hurtPlayer();
      }
    }
  }

  /** Rishi touches a shellback (not a spin-stomp, which defeats it). */
  touchArmored(p, e, stomp, controls) {
    if (stomp) {
      p.stompChain++;
      this.chainScore(p.stompChain);
      if (e.idleShell) {
        e.kick(p.cx);
        e.chain = 0;
        this.emit('shellkick', e.cx, e.y);
      } else {
        e.curl();
        this.emit('stomp', e.cx, e.y, { chain: p.stompChain, shell: true });
      }
      p.bounce(controls.jump, false);
      p.y = Math.min(p.y, e.y - p.h);
      return;
    }
    if (e.idleShell) {
      e.kick(p.cx);
      e.chain = 0;
      this.emit('shellkick', e.cx, e.y);
    } else if (e.rolling && e.kickGrace > 0) {
      // just kicked: it is rolling away from Rishi
    } else if (!p.invulnerable) {
      this.hurtPlayer();
    }
  }

  hurtPlayer() {
    const r = this.player.hurt();
    if (r === 'hurt') this.emit('hurt', this.player.cx, this.player.y);
    else if (r === 'powerdown') this.emit('powerdown', this.player.cx, this.player.y);
    else if (r === 'dead') this.startDeath(false);
    return r;
  }

  /**
   * A pit, lava or quicksand. Normally fatal; in assist mode it costs one hit
   * (a power form or a heart) and Rishi is put back on firm ground, unless
   * that was his last heart.
   */
  hazardDeath(fell) {
    const p = this.player;
    if (!this.assist || this.status !== 'playing' || p.dead) {
      this.killPlayer(fell);
      return;
    }
    const star = p.starT;
    p.starT = 0;
    p.invulnT = 0;
    const r = p.hurt();
    if (r === 'dead') {
      if (fell) p.vy = 0;
      this.startDeath(fell);
      return;
    }
    p.starT = star;
    p.x = p.prevX = this.safeSpot.x;
    p.y = p.prevY = this.safeSpot.y;
    p.vx = p.vy = 0;
    p.swimming = p.climbing = p.gliding = p.spinning = false;
    p.inSand = false;
    p.riding = null;
    this.emit('rescue', p.cx, p.y, { result: r });
  }

  /**
   * Remember where Rishi last stood on firm ground: not riding a platform,
   * not in sand or water, with solid, unbreakable footing one tile either
   * side and no hazard next to his feet.
   */
  noteSafeSpot() {
    const p = this.player;
    if (!p.onGround || p.riding || p.inSand || p.swimming || p.climbing || p.dead || this.status !== 'playing') return;
    const map = this.map;
    const footRow = Math.floor((p.y + p.h + 1) / TILE);
    const tx0 = Math.floor(p.x / TILE) - 1;
    const tx1 = Math.floor((p.x + p.w - 0.01) / TILE) + 1;
    for (let tx = tx0; tx <= tx1; tx++) {
      const d = map.def(tx, footRow);
      if (!(d.solid || d.oneWay) || d.breakable) return;
      const above = map.get(tx, footRow - 1);
      if (above === T.LAVA || above === T.THORNS || above === T.QUICKSAND) return;
      const under = map.get(tx, footRow);
      if (under === T.THORNS || under === T.QUICKSAND || under === T.LAVA) return;
    }
    this.safeSpot.x = p.x;
    this.safeSpot.y = p.y;
  }

  killPlayer(fell) {
    if (this.status !== 'playing') return;
    this.player.hearts = 0;
    if (!this.player.dead) this.player.die();
    if (fell) this.player.vy = 0;
    this.startDeath(fell);
  }

  startDeath(fell) {
    this.status = 'dying';
    this.statusT = 0;
    this.warp = null;
    this.player.animTime = fell ? 0 : -0.45; // short freeze before the hop
    this.emit('death', this.player.cx, this.player.y, { fell: !!fell });
  }

  // ------------------------------------------------------------------- boss
  updateBoss(dt, controls) {
    const b = this.boss;
    const p = this.player;
    if (this.bossFight === 'idle' && !p.dead && p.cx >= this.arena.trigger) {
      this.bossFight = 'active';
      this.setGates(true);
      b.wake();
      this.emit('bossstart', b.cx, b.y, { name: b.name, tip: b.cfg.tip });
    }
    if (this.bossFight === 'idle') return;
    b.update(dt, this.map, this);
    if (this.bossFight === 'active' && b.state === 'gone') {
      this.bossFight = 'won';
      this.setGates(false);
      this.emit('bossdefeated', p.cx, p.y);
    }
    if (!b.alive || p.dead || b.hidden || !aabbOverlap(p, b)) return;

    const descending = p.vy > 0 || p.y > p.prevY;
    const stomp = descending && p.prevY + p.h <= b.prevY + 12;
    if (b.state === 'hurt') {
      // still reeling: bounce off harmlessly
      if (stomp) {
        p.bounce(controls.jump, false);
        p.y = Math.min(p.y, b.y - p.h);
      }
      return;
    }
    if (!b.dangerous) return;
    if (p.starT > 0) {
      this.onBossHit(b.hit(p.cx));
      p.vx = p.cx < b.cx ? -160 : 160;
      return;
    }
    if (stomp && b.guarded) {
      // spikes out / claws up / on fire: stomping now hurts
      if (!p.invulnerable) this.hurtPlayer();
      if (!p.dead) p.bounce(false, false);
      p.y = Math.min(p.y, b.y - p.h);
      this.emit('bossguard', b.cx, b.y);
    } else if (stomp) {
      const spin = p.spinning;
      const defeated = b.hit(p.cx);
      p.bounce(true, spin);
      p.y = Math.min(p.y, b.y - p.h);
      this.onBossHit(defeated);
    } else if (!p.invulnerable) {
      this.hurtPlayer();
      if (!p.dead) {
        p.vx = p.cx < b.cx ? -170 : 170;
        p.vy = Math.min(p.vy, -160);
        p.onGround = false;
      }
    }
  }

  onBossHit(defeated) {
    const b = this.boss;
    this.addScore(defeated ? SCORE.bossDefeat : SCORE.bossHit);
    if (defeated) {
      // clear the arena of hazards
      for (const q of this.projectiles) if (!q.friendly) q.alive = false;
      this.emit('bossdefeat', b.cx, b.y + b.h / 2, { name: b.name });
    } else {
      this.emit('bosshit', b.cx, b.y, { hp: b.hp });
    }
  }

  /** Close (true) or open (false) the arena gates. */
  setGates(close) {
    const map = this.map;
    for (let i = 0; i < map.data.length; i++) {
      const id = map.data[i];
      if (close && id === T.GATE_OPEN) map.data[i] = T.GATE;
      else if (!close && id === T.GATE) map.data[i] = T.EMPTY;
    }
    // never shut Rishi inside a closing gate: push him into the arena
    if (close) {
      const p = this.player;
      while (rectHitsSolid(map, p.x, p.y, p.w, p.h) && p.x < this.arena.x1) p.x += 1;
      p.prevX = p.x;
    }
    this.emit(close ? 'gateclose' : 'gateopen', this.player.cx, this.player.y);
  }

  // ------------------------------------------------------------ projectiles
  spawnProjectile(kind, x, y, vx, vy) {
    const pr = new Projectile(kind, x, y, vx, vy);
    this.projectiles.push(pr);
    if (kind === 'spark') this.emit('sparkthrow', x, y);
    else if (kind === 'acorn' || kind === 'sandball' || kind === 'snowball') this.emit('throw', x, y);
    return pr;
  }

  fireSpark() {
    const p = this.player;
    const live = this.projectiles.filter((q) => q.alive && q.kind === 'spark').length;
    if (live >= PLAYER_PHYSICS.maxSparks) return;
    p.throwT = 0.16;
    this.spawnProjectile('spark', p.cx + p.facing * 8, p.y + 14, p.facing * 235 + p.vx * 0.2, 60);
  }

  updateProjectiles(dt) {
    const p = this.player;
    for (const pr of this.projectiles) {
      if (!pr.alive) continue;
      pr.update(dt, this.map);
      if (!pr.alive) {
        const brk = pr.kind === 'acorn' || pr.kind === 'sandball' ? 'acornbreak' : pr.kind === 'rock' || pr.kind === 'snowball' ? 'shatter' : 'fizzle';
        this.emit(brk, pr.cx, pr.y + pr.h / 2);
        continue;
      }
      if (Math.abs(pr.cx - p.cx) > PROJECTILE_RANGE) {
        pr.alive = false;
        continue;
      }
      if (pr.friendly) {
        for (const e of this.enemies) {
          if (!e.alive || e.harmless || !aabbOverlap(pr, e)) continue;
          if (e.cfg.fireproof || (e.cfg.shield && e.mode !== 'bare')) {
            pr.alive = false;
            this.emit('fizzle', pr.cx, pr.y);
            break;
          }
          e.defeat(pr.cx);
          this.addScore(SCORE.stompChain[1]);
          this.emit('kick', e.cx, e.y);
          pr.alive = false;
          break;
        }
        if (!pr.alive) continue;
        const b = this.boss;
        if (b && b.alive && b.awake && aabbOverlap(pr, b)) {
          pr.alive = false;
          const r = b.sparkHit(pr.cx);
          if (r === 'blocked') this.emit('fizzle', pr.cx, pr.y);
          else if (r === 'chip') this.emit('bosschip', pr.cx, pr.y, { hits: b.sparkHits });
          else this.onBossHit(r === 'defeated');
          continue;
        }
        for (const q of this.projectiles) {
          if (q.alive && !q.friendly && aabbOverlap(pr, q)) {
            if (q.cfg.sturdy) {
              pr.alive = false;
              this.emit('fizzle', pr.cx, pr.y);
              break;
            }
            q.alive = false;
            pr.alive = false;
            this.emit('fizzle', q.cx, q.y);
            break;
          }
        }
      } else if (!p.dead && aabbOverlap(pr, p)) {
        pr.alive = false;
        if (p.starT > 0) this.emit('fizzle', pr.cx, pr.y);
        else this.hurtPlayer();
      }
    }
    if (this.projectiles.length > 12) this.projectiles = this.projectiles.filter((q) => q.alive);
  }

  // ------------------------------------------------------------------ items
  updateItems(dt) {
    const p = this.player;
    for (const it of this.items) {
      if (it.collected) continue;
      it.update(dt, this.map);
      if (this.status === 'playing' && it.collectable && aabbOverlap(p, it)) {
        it.collected = true;
        if (it.kind === 'heart') {
          if (p.hearts < p.maxHearts) p.hearts++;
          this.addScore(SCORE.heart);
          this.emit('powerup', it.x + it.w / 2, it.y, { kind: 'heart' });
        } else if (it.kind === 'life') {
          this.addLife();
        } else {
          p.givePower(it.kind);
          this.addScore(SCORE.powerup);
          this.emit('powerup', it.x + it.w / 2, it.y, { kind: it.kind });
        }
      }
    }
    if (this.items.length > 8) this.items = this.items.filter((i) => !i.collected);
  }

  // ------------------------------------------------------ checkpoints/goal
  updateCheckpoints() {
    const p = this.player;
    for (const cp of this.checkpoints) {
      if (cp.active || !aabbOverlap(p, cp)) continue;
      for (const c of this.checkpoints) if (c.x <= cp.x) c.active = true;
      this.activeCheckpoint = cp.id;
      p.hearts = p.maxHearts;
      this.emit('checkpoint', cp.x + TILE / 2, cp.y, { id: cp.id, power: p.power });
    }
  }

  checkGoal() {
    if (!this.goal || this.status !== 'playing') return;
    if (aabbOverlap(this.player, this.goal)) {
      this.status = 'complete';
      this.statusT = 0;
      this.player.victory = true;
      this.player.invulnT = 0;
      this.player.gliding = false;
      this.addScore(SCORE.levelClear);
      for (const e of this.enemies) if (e.alive && e.active) e.defeat(this.player.cx);
      this.emit('goal', this.goal.x + TILE, this.goal.y + this.goal.h - 40, { time: this.time });
    }
  }

  // ------------------------------------------------- secrets and portals
  /** Fake walls: note when Rishi first slips into a secret passage. */
  updateSecrets() {
    this.activeSecret = -1;
    if (!this.secretCount) return;
    const p = this.player;
    const tx0 = Math.floor(p.x / TILE);
    const tx1 = Math.floor((p.x + p.w - 0.01) / TILE);
    const ty0 = Math.floor(p.y / TILE);
    const ty1 = Math.floor((p.y + p.h - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (!this.map.inBounds(tx, ty)) continue;
        const r = this.secretRegion[ty * this.map.width + tx];
        if (r < 0) continue;
        this.activeSecret = r;
        if (!this.secretsFound.has(r)) {
          this.secretsFound.add(r);
          this.emit('secret', p.cx, p.y);
        }
      }
    }
  }

  updatePortals() {
    const p = this.player;
    if (p.portalLock) {
      const lock = this.portals.find((q) => q.id === p.portalLock);
      if (!lock || !aabbOverlap(p, lock)) p.portalLock = null;
    }
    if (!p.onGround || p.dead) return;
    for (const po of this.portals) {
      if (po.id === p.portalLock || !aabbOverlap(p, po)) continue;
      if (Math.abs(p.cx - (po.x + po.w / 2)) > 7) continue;
      const target = this.portals.find((q) => q.id === po.to);
      if (!target) continue;
      this.warp = { phase: 'in', t: 0, from: po, to: target };
      p.vx = 0;
      p.vy = 0;
      p.gliding = false;
      this.emit('warp', po.x + po.w / 2, po.y + po.h / 2);
      return;
    }
  }

  updateWarp(dt) {
    const w = this.warp;
    const p = this.player;
    w.t += dt;
    p.prevX = p.x;
    p.prevY = p.y;
    if (w.phase === 'in' && w.t >= WARP_IN) {
      const t = w.to;
      p.x = t.x + t.w / 2 - p.w / 2;
      p.y = t.y + t.h - p.h;
      p.prevX = p.x;
      p.prevY = p.y;
      p.onGround = true;
      p.riding = null;
      p.portalLock = t.id;
      w.phase = 'out';
      w.t = 0;
      this.emit('warped', t.x + t.w / 2, t.y + t.h / 2);
    } else if (w.phase === 'out' && w.t >= WARP_OUT) {
      this.warp = null;
    }
  }
}

/** Label 4-connected groups of tile `id`; returns the number of groups. */
function labelRegions(map, id, out) {
  let n = 0;
  const { width, height, data } = map;
  for (let i = 0; i < data.length; i++) {
    if (data[i] !== id || out[i] >= 0) continue;
    const stack = [i];
    out[i] = n;
    while (stack.length) {
      const k = stack.pop();
      const x = k % width;
      const y = (k - x) / width;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const j = ny * width + nx;
        if (data[j] === id && out[j] < 0) {
          out[j] = n;
          stack.push(j);
        }
      }
    }
    n++;
  }
  return n;
}

const NO_INPUT = Object.freeze({
  left: false,
  right: false,
  down: false,
  run: false,
  jump: false,
  spin: false,
  jumpPressed: false,
  spinPressed: false,
  runPressed: false,
  firePressed: false,
});

export { NO_INPUT };
