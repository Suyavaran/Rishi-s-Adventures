import { TILE, PLAYER_PHYSICS, SCORE, COINS_PER_LIFE, MAX_LIVES } from '../engine/constants.js';
import { TileMap } from '../engine/TileMap.js';
import { T } from '../engine/Tiles.js';
import { aabbOverlap } from '../engine/Physics.js';
import { Rishi } from '../entities/Rishi.js';
import { Enemy } from '../entities/Enemy.js';
import { PowerUp } from '../entities/PowerUp.js';

const ENEMY_ACTIVATE_RANGE = 340;
const DEATH_TIME = 2.4;
const COMPLETE_TIME = 3.2;
const MULTI_COIN_MAX = 8;

/**
 * The live state of one level: map, Rishi, enemies, items, checkpoints, goal.
 * Pure simulation with no DOM, audio or rendering. Anything the presentation
 * layer needs to react to (sounds, particles, saving) is pushed to `events`
 * as { type, x, y, ... } and drained by the scene each frame.
 *
 * status: playing -> dying -> dead          (scene respawns / game over)
 *         playing -> complete -> finished   (scene tallies & saves)
 */
export class LevelState {
  constructor(levelData, opts = {}) {
    this.data = levelData;
    this.id = levelData.id;
    this.map = TileMap.fromRows(levelData.rows, levelData.legend || {});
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
    this.goal = null;
    this.spawn = null;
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
        default:
          break;
      }
    }
    this.checkpoints.sort((a, b) => a.x - b.x);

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
    if (opts.hearts) this.player.hearts = Math.min(opts.hearts, this.player.maxHearts);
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
      p.update(dt, NO_INPUT, this.map, null);
      p.vx *= 0.9;
      if (this.statusT >= COMPLETE_TIME) this.status = 'finished';
      this.updateItems(dt);
      return;
    }

    this.time += dt;

    // --- Rishi ---
    this._pEvents.length = 0;
    p.update(dt, controls, this.map, this._pEvents);
    for (const name of this._pEvents) {
      if (name === 'skid') {
        if (Math.floor(this.time * 30) % 3 === 0) this.emit('dust', p.cx, p.bottom);
      } else if (name !== 'ceiling') {
        this.emit(name, p.cx, p.bottom);
      }
    }
    if (p.hitCeiling && p.ceilingTile) this.hitBlock(p.ceilingTile.tx, p.ceilingTile.ty);

    this.collectCoins();
    this.updateEnemies(dt, controls);
    this.updateItems(dt);
    this.updateCheckpoints();
    this.checkGoal();

    if (p.y > this.map.pixelHeight + PLAYER_PHYSICS.deathFallMargin && this.status === 'playing') {
      this.killPlayer(true);
    }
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
    switch (d.contents) {
      case 'coin':
        this.addCoins(1);
        this.emit('coinpop', cx, cy);
        if (!d.hidden) map.set(tx, ty, T.USED);
        break;
      case 'multicoin': {
        const k = ty * map.width + tx;
        const n = (this.multiCoin.get(k) || 0) + 1;
        this.multiCoin.set(k, n);
        this.addCoins(1);
        this.emit('coinpop', cx, cy);
        if (n >= MULTI_COIN_MAX) map.set(tx, ty, T.USED);
        break;
      }
      case 'heart':
      case 'life':
        this.items.push(new PowerUp(d.contents, tx, ty, this.player.cx < cx ? 1 : -1));
        this.emit('itempop', cx, cy);
        map.set(tx, ty, T.USED);
        break;
      default:
        break;
    }
  }

  /** Bumping a block knocks out enemies and collects coins sitting on it. */
  bumpAbove(tx, ty) {
    const top = ty * TILE;
    const x0 = tx * TILE;
    for (const e of this.enemies) {
      if (!e.alive) continue;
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
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (!a.alive || !a.active || a.cfg.behavior === 'flyer') continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (!b.alive || !b.active || b.cfg.behavior === 'flyer') continue;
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

    if (p.dead) return;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || !aabbOverlap(p, e)) continue;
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
      if (stomp) {
        if (e.cfg.spiky && !p.spinning) {
          this.hurtPlayer();
          if (!p.dead) p.bounce(false, false);
          continue;
        }
        const chainIdx = Math.min(p.stompChain, SCORE.stompChain.length - 1);
        p.stompChain++;
        if (p.stompChain > SCORE.stompChain.length) this.addLife();
        else this.addScore(SCORE.stompChain[chainIdx]);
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

  hurtPlayer() {
    const r = this.player.hurt();
    if (r === 'hurt') this.emit('hurt', this.player.cx, this.player.y);
    else if (r === 'dead') this.startDeath(false);
    return r;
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
    this.player.animTime = fell ? 0 : -0.45; // short freeze before the hop
    this.emit('death', this.player.cx, this.player.y, { fell: !!fell });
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
      this.emit('checkpoint', cp.x + TILE / 2, cp.y, { id: cp.id });
    }
  }

  checkGoal() {
    if (!this.goal || this.status !== 'playing') return;
    if (aabbOverlap(this.player, this.goal)) {
      this.status = 'complete';
      this.statusT = 0;
      this.player.victory = true;
      this.player.invulnT = 0;
      this.addScore(SCORE.levelClear);
      for (const e of this.enemies) if (e.alive && e.active) e.defeat(this.player.cx);
      this.emit('goal', this.goal.x + TILE, this.goal.y + this.goal.h - 40, { time: this.time });
    }
  }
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
});

export { NO_INPUT };
