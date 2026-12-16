import { LevelState } from '../systems/LevelState.js';
import { getLevel, worldOf, isLevelBuilt, parseLevelId, WORLDS } from '../systems/LevelManager.js';
import { recordCheckpoint, completeLevel, gameOver, syncStats, startLevel } from '../systems/Progress.js';
import { Camera } from '../engine/Camera.js';
import { TILE } from '../engine/constants.js';
import { T } from '../engine/Tiles.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { LevelRenderer } from './LevelRenderer.js';
import { HUD, formatTime } from '../ui/HUD.js';
import { PauseMenu } from '../ui/PauseMenu.js';
import { drawText } from '../gfx/Font.js';
import { panel, MenuList } from '../ui/Menu.js';

const INTRO_TIME = 1.6;
const POWER_NAMES = {
  growth: 'GROWTH SPROUT!',
  spark: 'SPARK FLOWER!',
  cape: 'GOLDEN CAPE!',
  star: 'SHINE STAR!',
  speed: 'ZOOM SHOES!',
};

const IRIS_TIME = 0.45;
/** Dust kicked up by Rishi's feet, per world. */
const DUST_COLORS = { meadow: '#f4efe4', cave: '#b8a8d8', desert: '#f0d090', ocean: '#f0e0b0', forest: '#c8b890', snow: '#ffffff', sky: '#ffffff', castle: '#a89890' };
/** Brief freeze on a solid hit (seconds), so stomps feel weighty. */
const HIT_STOP = { stomp: 0.05, spinkill: 0.05, kick: 0.03, bosshit: 0.12, bossdefeat: 0.2 };

export class LevelScene {
  /** The level opens with its own iris instead of the plain fade. */
  get ownTransition() {
    return true;
  }

  enter(game, params) {
    this.g = game;
    this.levelId = params.levelId;
    this.data = getLevel(this.levelId);
    if (!this.data) throw new Error(`level ${this.levelId} is not built`);
    const prof = game.profile;
    startLevel(prof, this.levelId);
    this.stats = { coins: prof.coins, score: prof.score, lives: prof.lives };
    this.camera = new Camera(game.renderer.w, game.renderer.h);
    this.particles = new ParticleSystem();
    this.renderer = this.renderer || new LevelRenderer(game.art);
    this.hud = this.hud || new HUD(game.art);
    this.pauseMenu = new PauseMenu(game, this);
    this.realTime = 0;
    this.clearInfo = null;
    this.begin(params.checkpointId || null);
    game.touch.onPause = () => this.togglePause();
    game.saveProfile();
  }

  exit() {
    this.g.touch.setFire(false);
    this.g.touch.show(false);
    this.g.touch.showPause(false);
    this.g.audio.setRoom('none');
    this.g.audio.setMuffled(false);
    this.g.audio.setPan(0);
  }

  /** The echo of the place Rishi is in right now. */
  roomSound() {
    const lv = this.level;
    const p = lv.player;
    if (p.swimming || lv.data.background === 'underwater') return 'underwater';
    const room = lv.roomAt(p.cx);
    if ((room && room.bg === 'cave') || lv.data.theme === 'cave') return 'cave';
    if (lv.data.theme === 'castle') return 'hall';
    return 'none';
  }

  begin(checkpointId) {
    this.level = new LevelState(this.data, {
      stats: this.stats,
      checkpointId,
      hearts: this.g.profile.abilities.maxHearts,
      power: this.g.profile.abilities.powerup,
    });
    if (this.g.art.useTheme) this.g.art.useTheme(this.level.data.theme || 'meadow', this.level.data.background || null);
    this.renderer.setLevel(this.level);
    this.camera.setView(this.g.renderer.w, this.g.renderer.h);
    this.room = null;
    this.updateRoom(true);
    this.particles.clear();
    this.particles.dustColor = DUST_COLORS[this.level.data.theme || 'meadow'] || DUST_COLORS.meadow;
    this.hitStop = 0;
    this.fxT = 0;
    // lava surfaces, for the sparks that rise from them
    this.lavaTops = [];
    const map = this.level.map;
    for (let ty = 1; ty < map.height; ty++) for (let tx = 0; tx < map.width; tx++) if (map.get(tx, ty) === T.LAVA && map.get(tx, ty - 1) !== T.LAVA) this.lavaTops.push(tx, ty);
    this.mode = 'intro';
    this.modeT = 0;
    this.shakeT = 0;
    this.shakeMag = 0;
    this.banner = null;
    this.irisT = 0;
    this.g.audio.playMusic(this.levelMusic);
    this.updateControlsVisibility();
  }

  /** Keep the camera inside the room Rishi is in (bonus rooms). */
  updateRoom(snap) {
    const lv = this.level;
    const room = lv.roomAt(lv.player.cx);
    if (snap || !this.room || room.x0 !== this.room.x0 || room.x1 !== this.room.x1) {
      // boss arenas lock (and unlock) with a smooth glide; rooms cut
      const ease = !snap && (room.id === 'arena' || (this.room && this.room.id === 'arena'));
      this.room = room;
      this.camera.setBounds(room.x1, lv.map.pixelHeight, room.x0, ease);
      if (snap) this.camera.snapTo(lv.player);
    }
  }

  get levelMusic() {
    if (this.level && this.level.bossFight === 'active') return (this.level.boss && this.level.boss.cfg.music) || 'boss';
    return this.data.music || 'meadow';
  }

  /** The last level of a world (the boss level). */
  get isBossLevel() {
    return parseLevelId(this.levelId)?.level === 4;
  }

  shake(mag, time) {
    if (this.g.settings && this.g.settings.screenShake === false) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, time);
  }

  updateControlsVisibility() {
    const playing = this.mode === 'play' || this.mode === 'intro';
    this.g.touch.show(playing);
    this.g.touch.showPause(playing);
  }

  // ------------------------------------------------------------- pausing
  togglePause() {
    if (this.mode === 'play' || this.mode === 'intro') this.pause();
    else if (this.mode === 'paused') this.resume();
  }

  pause() {
    if (this.mode !== 'play' && this.mode !== 'intro') return;
    this.resumeMode = this.mode;
    this.mode = 'paused';
    this.pauseMenu.open();
    this.g.audio.setPan(0);
    this.g.audio.play('pause');
    this.g.audio.setMuffled(true);
    this.g.input.releaseAll();
    this.updateControlsVisibility();
    this.autosave();
  }

  resume() {
    this.g.audio.setMuffled(false);
    this.mode = this.resumeMode || 'play';
    this.g.input.clearLatches();
    this.updateControlsVisibility();
  }

  /** App went to the background / screen locked. */
  onHide() {
    if (this.mode === 'play' || this.mode === 'intro') this.pause();
    else this.autosave();
  }

  autosave() {
    const prof = this.g.profile;
    syncStats(prof, this.stats);
    if (this.level.activeCheckpoint) prof.checkpoint = { levelId: this.levelId, checkpointId: this.level.activeCheckpoint };
    if (!this.level.player.dead) prof.abilities.powerup = this.level.player.power;
    this.g.saveProfile();
  }

  retryFromCheckpoint() {
    this.begin(this.level.activeCheckpoint);
  }

  /** Start the level again from the very beginning (the checkpoint is dropped). */
  restartLevel() {
    if (this.g.profile && this.g.profile.checkpoint && this.g.profile.checkpoint.levelId === this.levelId) {
      this.g.profile.checkpoint = null;
      this.g.saveProfile();
    }
    this.begin(null);
  }

  // -------------------------------------------------------------- update
  frame(dt) {
    this.realTime += dt;
    if (this.irisT < IRIS_TIME) this.irisT += dt;
    const input = this.g.input;
    if (this.mode === 'paused') {
      this.pauseMenu.handle(input, input.takeTaps());
      return;
    }
    if (this.mode === 'clear' || this.mode === 'gameover') {
      this.modeT += dt;
      const taps = input.takeTaps();
      if (this.endMenu) this.endMenu.handle(input, this.g.audio, taps);
      return;
    }
    input.takeTaps();
    if ((this.mode === 'play' || this.mode === 'intro') && input.pressed('pause')) this.pause();
  }

  update(dt) {
    const input = this.g.input;
    if (this.mode === 'intro') {
      this.modeT += dt;
      input.clearStepLatch();
      if (this.modeT >= INTRO_TIME) this.mode = 'play';
      this.particles.update(dt);
      return;
    }
    if (this.mode !== 'play') {
      input.clearStepLatch();
      this.particles.update(dt);
      return;
    }
    // hit-stop: the world holds still for a moment after a solid hit
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      input.clearStepLatch();
      return;
    }
    const lv = this.level;
    this.g.profile.playTime += dt;
    lv.assist = !!(this.g.settings && this.g.settings.assist); // can change from the pause menu
    lv.step(dt, input.consumeStep());
    this.handleEvents(lv.drainEvents());
    this.g.touch.setFire(lv.player.power === 'spark' && !lv.player.dead);
    const room = this.roomSound();
    if (room !== this.g.audio.roomName) this.g.audio.setRoom(room);
    if (!lv.warp) this.updateRoom(false);
    if (lv.warp) {
      this.camera.prevX = this.camera.x;
      this.camera.prevY = this.camera.y;
    } else if (lv.status === 'playing' || lv.status === 'complete') this.camera.update(dt, lv.player);
    else {
      this.camera.prevX = this.camera.x;
      this.camera.prevY = this.camera.y;
    }
    this.ambientEffects(dt);
    this.particles.update(dt);
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;

    if (lv.status === 'dead') this.onDead();
    else if (lv.status === 'finished') this.onFinished();
  }

  /** Bubbles while swimming, a star trail, sand puffs, sparks off lava. */
  ambientEffects(dt) {
    const fx = this.particles;
    const p = this.level.player;
    fx.low = this.g.quality ? this.g.quality.low : false;
    this.fxT += dt;
    const tick = (every) => Math.floor(this.fxT / every) !== Math.floor((this.fxT - dt) / every);
    if (p.dead) return;
    if (p.swimming && tick(0.45)) fx.bubble(p.cx + p.facing * 4, p.y + 6);
    if (p.starT > 0 && tick(0.06)) fx.sparkle(p.cx + (Math.random() - 0.5) * 12, p.y + Math.random() * p.h, 1);
    if (p.inSand && Math.abs(p.vx) > 10 && tick(0.12)) fx.dust(p.cx, p.bottom, Math.sign(p.vx));
    if (this.lavaTops.length && tick(0.08)) {
      const x0 = this.camera.x - 16;
      const x1 = this.camera.x + this.camera.w + 16;
      // try a few random lava surfaces; spark from one that is on screen
      for (let k = 0; k < 4; k++) {
        const i = Math.floor(Math.random() * (this.lavaTops.length / 2)) * 2;
        const x = this.lavaTops[i] * TILE + Math.random() * TILE;
        if (x < x0 || x > x1) continue;
        fx.ember(x, this.lavaTops[i + 1] * TILE + 2);
        break;
      }
    }
  }

  handleEvents(events) {
    const a = this.g.audio;
    const fx = this.particles;
    const half = this.camera.w / 2;
    const mid = this.camera.x + half;
    for (const e of events) {
      // sounds come from where they happen: left or right of the screen centre
      a.setPan(typeof e.x === 'number' ? Math.max(-1, Math.min(1, (e.x - mid) / half)) * 0.8 : 0);
      if (HIT_STOP[e.type]) this.hitStop = Math.max(this.hitStop, HIT_STOP[e.type]);
      switch (e.type) {
        case 'skid':
        case 'bonk':
        case 'speedend':
        case 'flame':
        case 'flamewarn':
        case 'blub':
        case 'gust':
          a.play(e.type);
          break;
        case 'splash':
          a.play('splash');
          fx.splash(e.x, e.y - 8);
          break;
        case 'swim':
        case 'climb':
        case 'bounce':
        case 'clank':
          a.play(e.type);
          if (e.type === 'bounce') fx.sparkle(e.x, e.y, 3);
          break;
        case 'shatter':
          a.play('shatter');
          fx.debris(e.x, e.y - 4);
          break;
        case 'crush':
          a.play('crush');
          fx.landing(e.x, e.y);
          this.shake(2, 0.25);
          break;
        case 'lavaburn':
          a.play(e.type);
          fx.poof(e.x, e.y);
          for (let i = 0; i < 12; i++) fx.ember(e.x + (Math.random() - 0.5) * 16, e.y + 8);
          break;
        case 'sandsink':
          a.play(e.type);
          fx.poof(e.x, e.y);
          for (let i = 0; i < 4; i++) fx.dust(e.x + (i - 1.5) * 4, e.y + 10, i < 2 ? -1 : 1);
          break;
        case 'bossshoot':
        case 'bossdig':
        case 'bossswoop':
          a.play(e.type);
          break;
        case 'bossslam':
        case 'thunder':
          a.play(e.type);
          this.shake(3, 0.35);
          break;
        case 'jump':
          a.play('jump');
          break;
        case 'spin':
          a.play('spin');
          fx.sparkle(e.x, e.y - 16, 4);
          break;
        case 'land':
          fx.landing(e.x, e.y, this.level.player.lastFallSpeed > 380);
          a.play('land');
          break;
        case 'dust':
          fx.dust(e.x, e.y, Math.sign(this.level.player.vx));
          break;
        case 'coin':
          a.play('coin');
          fx.sparkle(e.x, e.y, 3);
          break;
        case 'coinpop':
          a.play('coin');
          fx.coinPop(e.x, e.y - 8);
          break;
        case 'break':
          a.play('break');
          fx.debris(e.x, e.y);
          break;
        case 'thud':
          a.play('thud');
          break;
        case 'reveal':
          a.play('reveal');
          fx.sparkle(e.x, e.y + 8, 6);
          break;
        case 'itempop':
          a.play('itempop');
          break;
        case 'stomp':
          a.play('stomp', e.chain || 1);
          fx.stars(e.x, e.y);
          fx.text(e.x, e.y - 6, String([100, 200, 400, 800, 1000, 2000, 4000, 8000][Math.min(7, (e.chain || 1) - 1)]));
          break;
        case 'spinkill':
          a.play('spinkill');
          fx.poof(e.x, e.y);
          break;
        case 'kick':
          a.play('kick', e.chain || 1);
          fx.stars(e.x, e.y);
          break;
        case 'hurt':
          a.play('hurt');
          break;
        case 'powerup':
          a.play('powerup');
          fx.sparkle(e.x, e.y, 8);
          fx.ring(e.x, e.y, e.kind === 'star' ? '#ffffff' : '#ffe14a');
          if (POWER_NAMES[e.kind]) fx.text(e.x, e.y - 12, POWER_NAMES[e.kind], '#ffe14a');
          if (e.kind === 'star') a.playMusic('star');
          break;
        case 'starend':
          if (this.level.status === 'playing') a.playMusic(this.levelMusic);
          break;
        case 'powerdown':
          a.play('powerdown');
          fx.poof(e.x, e.y + 14);
          break;
        case 'sparkthrow':
        case 'throw':
        case 'glide':
          a.play(e.type);
          break;
        case 'acornbreak':
        case 'fizzle':
          a.play(e.type);
          fx.sparkle(e.x, e.y, 3);
          break;
        case 'flutter':
          a.play('flutter');
          fx.sparkle(e.x, e.y - 20, 5);
          break;
        case 'spring':
          a.play('spring');
          fx.landing(e.x, e.y);
          break;
        case 'shellkick':
          a.play('shellkick');
          fx.stars(e.x, e.y);
          break;
        case 'rumble':
          a.play('rumble');
          fx.dust(e.x - 6, e.y, -1);
          fx.dust(e.x + 6, e.y, 1);
          break;
        case 'burst':
          a.play('burst');
          fx.debris(e.x, e.y);
          break;
        case 'secret':
          a.play('secret');
          fx.ring(e.x, e.y, '#c8b6ff');
          fx.text(e.x, e.y - 10, 'SECRET!', '#c8b6ff');
          break;
        case 'warp':
          a.play('warp');
          fx.sparkle(e.x, e.y, 10);
          break;
        case 'warped':
          a.play('warped');
          fx.sparkle(e.x, e.y, 10);
          this.updateRoom(true);
          break;
        case '1up':
          a.play('1up');
          fx.ring(e.x, e.y, '#7dff7a');
          fx.text(e.x, e.y - 8, '1UP!', '#7dff7a');
          break;
        case 'checkpoint':
          a.play('checkpoint');
          fx.sparkle(e.x, e.y, 10);
          fx.confetti(e.x, e.y - 16);
          fx.text(e.x, e.y - 10, 'CHECKPOINT!', '#ffe14a');
          recordCheckpoint(this.g.profile, this.levelId, e.id, this.stats);
          this.g.profile.abilities.powerup = e.power || null;
          this.g.saveProfile();
          break;
        case 'rescue':
          // assist mode: back on firm ground for the price of a hit
          a.play(e.result === 'powerdown' ? 'powerdown' : 'hurt');
          this.camera.snapTo(this.level.player);
          fx.ring(e.x, e.y + this.level.player.h / 2, '#9fe8ff');
          fx.sparkle(e.x, e.y + this.level.player.h / 2, 6);
          break;
        case 'death':
          a.stopMusic();
          a.playMusic('death');
          this.g.touch.show(false);
          break;
        // ---- boss fight
        case 'bossstart':
          a.play('gateclose');
          a.play('bossroar');
          a.playMusic(this.levelMusic);
          this.shake(2, 0.5);
          this.banner = { text: e.name, sub: e.tip || 'STOMP IT WHEN IT IS DIZZY!', t: 2.4 };
          break;
        case 'bosscharge':
        case 'bossleap':
          a.play(e.type);
          fx.dust(e.x, e.y, 0);
          break;
        case 'bossbonk':
          a.play('bossbonk');
          fx.stars(e.x, e.y);
          this.shake(3, 0.35);
          break;
        case 'bossquake':
          a.play('bossquake');
          fx.landing(e.x - 14, e.y);
          fx.landing(e.x + 14, e.y);
          this.shake(4, 0.4);
          break;
        case 'bosshit':
          a.play('bosshit');
          fx.stars(e.x, e.y);
          fx.text(e.x, e.y - 12, e.hp === 1 ? 'ONE MORE!' : 'OUCH!', '#ff9ac0');
          this.shake(2, 0.25);
          break;
        case 'bossguard':
          a.play('clank');
          break;
        case 'bosschip':
          a.play('bosschip');
          fx.sparkle(e.x, e.y, 3);
          break;
        case 'bossdefeat':
          a.stopMusic();
          a.play('bossdefeat');
          fx.poof(e.x, e.y);
          fx.stars(e.x, e.y);
          fx.sparkle(e.x, e.y, 14);
          this.shake(5, 0.8);
          break;
        case 'bossdefeated':
          a.play('gateopen');
          a.playMusic(this.levelMusic);
          this.banner = { text: 'GATE OPEN!', sub: 'RUN TO THE GOAL!', t: 2.2 };
          break;
        case 'gateclose':
        case 'gateopen':
          break; // sounds are played with bossstart / bossdefeated
        case 'goal':
          a.stopMusic();
          a.playMusic(this.isBossLevel ? 'worldclear' : 'clear');
          fx.stars(e.x, e.y);
          fx.sparkle(e.x, e.y - 30, 12);
          this.g.touch.show(false);
          break;
        default:
          break;
      }
    }
    a.setPan(0); // menus and music cues stay centred
  }

  onDead() {
    const prof = this.g.profile;
    syncStats(prof, this.stats);
    prof.abilities.powerup = null; // powers are lost with a life
    if (this.stats.lives > 0) {
      if (this.level.activeCheckpoint) prof.checkpoint = { levelId: this.levelId, checkpointId: this.level.activeCheckpoint };
      this.g.saveProfile();
      this.begin(this.level.activeCheckpoint);
    } else {
      gameOver(prof);
      this.stats.lives = prof.lives;
      this.stats.coins = prof.coins;
      this.g.saveProfile();
      this.mode = 'gameover';
      this.modeT = 0;
      this.g.audio.playMusic('gameover');
      this.updateControlsVisibility();
      this.endMenu = new MenuList(
        [
          { label: 'TRY AGAIN', onSelect: () => this.g.go('level', { levelId: this.levelId }) },
          { label: 'WORLD MAP', onSelect: () => this.g.go('worldmap', {}) },
        ],
        { width: 140, rowH: 16 },
      );
    }
  }

  onFinished() {
    const prof = this.g.profile;
    const prev = prof.completedLevels[this.levelId];
    prof.abilities.powerup = this.level.player.power; // carried into the next level
    const res = completeLevel(prof, this.levelId, this.level.time, this.stats, this.level.coinsThisLevel);
    this.g.saveProfile();
    this.clearInfo = {
      time: this.level.time,
      coins: this.level.coinsThisLevel,
      totalCoins: this.level.totalCoins,
      newBest: res.newBest && !!prev,
      firstClear: !prev,
      next: res.next,
      worldClear: this.isBossLevel ? worldOf(this.levelId) : null,
    };
    this.mode = 'clear';
    this.modeT = 0;
    this.updateControlsVisibility();
    const items = [];
    // the final boss: roll the ending (always offered, first on the list)
    this.clearInfo.finale = this.isBossLevel && !res.next;
    if (this.clearInfo.finale) items.push({ label: 'THE END', onSelect: () => this.g.go('ending', {}) });
    const celebrate = this.isBossLevel && !prev ? parseLevelId(this.levelId).world : null;
    const mapItem = { label: 'WORLD MAP', onSelect: () => this.g.go('worldmap', celebrate ? { celebrate } : {}) };
    // after a world boss the map comes first, so the new medal and the
    // newly unlocked world are shown; otherwise the next level comes first
    if (this.isBossLevel) items.push(mapItem);
    if (res.next && isLevelBuilt(res.next)) items.push({ label: `PLAY ${res.next}`, onSelect: () => this.g.go('level', { levelId: res.next }) });
    if (!this.isBossLevel) items.push(mapItem);
    items.push({ label: 'PLAY AGAIN', onSelect: () => this.g.go('level', { levelId: this.levelId }) });
    this.endMenu = new MenuList(items, { width: 150, rowH: 16 });
  }

  // -------------------------------------------------------------- render
  render(ctx, alpha) {
    const view = this.g.renderer;
    if (this.camera.w !== view.w || this.camera.h !== view.h) {
      this.camera.setView(view.w, view.h);
      this.camera.prevX = this.camera.x;
      this.camera.prevY = this.camera.y;
    }
    const a = this.mode === 'play' && !(this.hitStop > 0) ? alpha : 1;
    const cam = this.camera.renderPos(a);
    if (this.shakeT > 0 && this.mode === 'play') {
      const m = Math.ceil(this.shakeMag * Math.min(1, this.shakeT * 4));
      cam.x += Math.round((Math.random() * 2 - 1) * m);
      cam.y += Math.round((Math.random() * 2 - 1) * m);
    } else this.shakeMag = 0;
    this.renderer.render(ctx, view, this.level, cam, a, { realTime: this.realTime, calm: !!(this.g.settings && this.g.settings.reduceFlashing), low: !!(this.g.quality && this.g.quality.low) });
    this.particles.render(ctx, cam.x, cam.y, this.g.art);
    const reserve = this.g.touch.enabled ? 30 : 0;
    this.hud.render(ctx, view, this.level, view.safe, reserve);

    if (this.irisT < IRIS_TIME) this.renderIris(ctx, view, cam);
    if (this.banner && this.mode === 'play') this.renderBanner(ctx, view);
    if (this.mode === 'intro') this.renderIntro(ctx, view);
    else if (this.mode === 'paused') this.pauseMenu.render(ctx, view);
    else if (this.mode === 'clear') this.renderClear(ctx, view);
    else if (this.mode === 'gameover') this.renderGameOver(ctx, view);
  }

  /** A circle opening around Rishi (level start and after losing a life). */
  renderIris(ctx, view, cam) {
    const p = this.level.player;
    const cx = Math.round(p.cx - cam.x);
    const cy = Math.round(p.y + p.h / 2 - cam.y);
    const k = Math.min(1, this.irisT / IRIS_TIME);
    const far = Math.hypot(Math.max(cx, view.w - cx), Math.max(cy, view.h - cy));
    const r = Math.floor((k * k * far) / 4) * 4; // grows in 4px steps
    ctx.fillStyle = '#000000';
    for (let y = 0; y < view.h; y++) {
      const dy = y - cy;
      if (Math.abs(dy) >= r) {
        ctx.fillRect(0, y, view.w, 1);
        continue;
      }
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      if (cx - half > 0) ctx.fillRect(0, y, cx - half, 1);
      if (cx + half < view.w) ctx.fillRect(cx + half, y, view.w - cx - half, 1);
    }
  }

  renderIntro(ctx, view) {
    const t = this.modeT;
    const w = 200;
    const h = 46;
    const slide = Math.min(1, t * 4) * Math.min(1, (INTRO_TIME - t) * 4);
    const x = Math.round(view.w / 2 - w / 2);
    const y = Math.round(view.h * 0.32 - h / 2 - (1 - slide) * 20);
    ctx.globalAlpha = Math.max(0, slide);
    panel(ctx, x, y, w, h);
    const world = worldOf(this.levelId);
    drawText(ctx, `WORLD ${this.levelId}`, view.w / 2, y + 8, { align: 'center', color: '#ffe14a', scale: 2, shadow: '#1a1030' });
    drawText(ctx, `${world.name.toUpperCase()}: ${this.data.name.toUpperCase()}`, view.w / 2, y + 30, { align: 'center', color: '#ffffff' });
    ctx.globalAlpha = 1;
  }

  renderBanner(ctx, view) {
    const b = this.banner;
    const fade = Math.min(1, b.t * 3);
    ctx.globalAlpha = fade;
    // just under the HUD (and the boss health bar), clear of the action
    const y = Math.max(view.safe.top, 3) + 44;
    ctx.fillStyle = 'rgba(26,16,48,0.5)';
    ctx.fillRect(0, y - 4, view.w, 32);
    drawText(ctx, b.text, view.w / 2, y, { align: 'center', scale: 2, color: '#ff9ac0', outline: '#1a1030' });
    drawText(ctx, b.sub, view.w / 2, y + 19, { align: 'center', color: '#ffffff' });
    ctx.globalAlpha = 1;
  }

  renderClear(ctx, view) {
    const info = this.clearInfo;
    const w = 220;
    const h = 150;
    const x = Math.round(view.w / 2 - w / 2);
    const y = Math.round(view.h / 2 - h / 2);
    panel(ctx, x, y, w, h);
    const bounce = Math.round(Math.sin(this.modeT * 5) * 2);
    const title = info.worldClear ? `WORLD ${info.worldClear.id} CLEAR!` : 'COURSE CLEAR!';
    drawText(ctx, title, view.w / 2, y + 10 + bounce, { align: 'center', scale: 2, color: '#ffe14a', shadow: '#1a1030' });
    const rows = [
      ['TIME', formatTime(info.time) + (info.newBest ? '  BEST!' : '')],
      ['COINS', `${info.coins} / ${info.totalCoins}`],
      ['SCORE', String(this.stats.score)],
    ];
    rows.forEach(([k, v], i) => {
      drawText(ctx, k, x + 18, y + 36 + i * 11, { color: '#bfe6ff' });
      drawText(ctx, v, x + w - 18, y + 36 + i * 11, { color: '#ffffff', align: 'right' });
    });
    if (info.worldClear) {
      const nw = WORLDS[info.worldClear.id];
      drawText(ctx, `${info.worldClear.name.toUpperCase()} IS SAFE!`, view.w / 2, y + 72, { align: 'center', color: '#7dff7a' });
      if (nw) drawText(ctx, `WORLD ${nw.id}: ${nw.name.toUpperCase()} UNLOCKED`, view.w / 2, y + 81, { align: 'center', color: '#bfe6ff' });
      else drawText(ctx, 'ALL EIGHT WORLDS ARE SAFE!', view.w / 2, y + 81, { align: 'center', color: '#ffe14a' });
    } else if (info.next && !isLevelBuilt(info.next)) {
      drawText(ctx, `LEVEL ${info.next} UNLOCKED`, view.w / 2, y + 72, { align: 'center', color: '#7dff7a' });
      drawText(ctx, '(COMING IN THE NEXT UPDATE)', view.w / 2, y + 81, { align: 'center', color: '#8a8aa8' });
    }
    if (this.modeT > 0.6 && this.endMenu) this.endMenu.render(ctx, x + (w - this.endMenu.width) / 2, y + 94);
  }

  renderGameOver(ctx, view) {
    ctx.fillStyle = 'rgba(10,8,30,0.7)';
    ctx.fillRect(0, 0, view.w, view.h);
    drawText(ctx, 'GAME OVER', view.w / 2, view.h * 0.3, { align: 'center', scale: 3, color: '#ff5a7a', outline: '#1a1030' });
    drawText(ctx, 'RISHI NEVER GIVES UP!', view.w / 2, view.h * 0.3 + 30, { align: 'center', color: '#ffffff' });
    if (this.modeT > 1 && this.endMenu) this.endMenu.render(ctx, view.w / 2 - this.endMenu.width / 2, view.h * 0.55);
  }
}
