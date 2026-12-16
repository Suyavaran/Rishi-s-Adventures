import { EndingScene } from './ui/Ending.js';
import { Renderer } from './engine/Renderer.js';
import { Input } from './engine/Input.js';
import { AudioEngine } from './engine/Audio.js';
import { AssetLoader } from './engine/AssetLoader.js';
import { Game } from './engine/Game.js';
import { QualityMonitor } from './engine/Quality.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { RishiSprite } from './systems/AnimationSystem.js';
import { TouchControls } from './ui/TouchControls.js';
import { TitleScene } from './ui/MainMenu.js';
import { WorldMapScene } from './ui/WorldMap.js';
import { LevelScene } from './scenes/LevelScene.js';
import { buildTileset } from './gfx/TileArt.js';
import { buildSprites } from './gfx/Sprites.js';
import { buildMeadowBackground, buildThemeBackground } from './gfx/Backgrounds.js';
import { buildSkins } from './gfx/Sprites4.js';
import { drawText } from './gfx/Font.js';
import { TILE } from './engine/constants.js';

const VERSION = '0.3.0';

function drawLoading(renderer, progress, text = 'LOADING') {
  const ctx = renderer.ctx;
  const { w, h } = renderer;
  ctx.fillStyle = '#2b6ccf';
  ctx.fillRect(0, 0, w, h);
  drawText(ctx, "RISHI'S ADVENTURE", w / 2, h / 2 - 24, { align: 'center', scale: 2, color: '#ffe14a', outline: '#1a1030' });
  ctx.fillStyle = '#1a1030';
  ctx.fillRect(w / 2 - 62, h / 2, 124, 10);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(w / 2 - 60, h / 2 + 2, Math.round(120 * progress), 6);
  drawText(ctx, text, w / 2, h / 2 + 16, { align: 'center', color: '#ffffff' });
}

function preventBrowserGestures(canvas) {
  // No scrolling, rubber-banding, pinch-zoom, double-tap zoom or callouts.
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('gesturechange', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
}

async function boot() {
  const canvas = document.getElementById('game');
  const renderer = new Renderer(canvas);
  renderer.attach();
  drawLoading(renderer, 0);
  preventBrowserGestures(canvas);

  const input = new Input();
  input.attach(window);
  const audio = new AudioEngine();
  const touch = new TouchControls(document.getElementById('touch-controls'), input, document.getElementById('pause-button'));
  touch.attach();

  // Audio may only start from a user gesture (iOS). Every gesture also
  // re-resumes audio after phone calls / Siri interruptions.
  const unlock = () => audio.unlock();
  for (const ev of ['pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true });

  const loader = new AssetLoader();
  const loading = Promise.all([
    loader.loadImage('rishiAtlas', 'assets/characters/rishi_atlas.png'),
    loader.loadJSON('rishiMeta', 'assets/characters/rishi_atlas.json'),
    loader.loadImage('rishiTitle', 'assets/characters/rishi_title_idle.png'),
  ]);
  const saves = await SaveSystem.open();
  const tick = () => {
    drawLoading(renderer, loader.progress);
    if (loader.loaded < loader.total) requestAnimationFrame(tick);
  };
  tick();
  await loading;
  if (!loader.images.rishiAtlas || !loader.json.rishiMeta) {
    drawLoading(renderer, 1, 'COULD NOT LOAD RISHI - CHECK CONNECTION');
    throw new Error('asset load failed: ' + loader.errors.join(', '));
  }

  const art = {
    rishi: new RishiSprite(loader.images.rishiAtlas, loader.json.rishiMeta),
    tiles: buildTileset('meadow'),
    sprites: buildSprites(),
    background: buildMeadowBackground(),
    images: loader.images,
    skin: null,
    theme: 'meadow',
    _themes: {},
    /**
     * Switch tiles, background and enemy colours to a world's theme. A level
     * may ask for another backdrop (e.g. "underwater") with the same tiles.
     */
    useTheme(theme, backdrop = null) {
      if (this.theme !== theme) {
        let t = this._themes[theme];
        if (!t) {
          t = theme === 'meadow' ? { tiles: this._themes.meadow0.tiles, background: this._themes.meadow0.background, skin: null } : { tiles: buildTileset(theme), background: buildThemeBackground(theme), skin: buildSkins(this.sprites, theme) };
          this._themes[theme] = t;
        }
        this.tiles = t.tiles;
        this.skin = t.skin;
        this.theme = theme;
      }
      this.background = backdrop ? buildThemeBackground(backdrop) : this._themes[theme === 'meadow' && !this._themes.meadow ? 'meadow0' : theme].background;
    },
  };
  art._themes.meadow0 = { tiles: art.tiles, background: art.background };

  const game = new Game({ renderer, input, audio, saves, assets: loader, touch });
  game.art = art;
  game.version = VERSION;
  game.slot = null;
  game.profile = null;
  game.offlineStatus = '';
  game.settings = await saves.loadSettings();

  game.quality = new QualityMonitor(game.settings.effects);
  game.applySettings = () => {
    const s = game.settings;
    audio.setVolumes(s.musicVolume, s.sfxVolume);
    touch.applySettings(s);
    input.alwaysRun = s.alwaysRun;
    game.quality.setMode(s.effects);
  };
  // SHOW FPS: frame rate and render time, top centre (for checks on a device)
  game.overlay = (ctx) => {
    if (!game.settings.showFps) return;
    const text = `${Math.round(game.fps)} FPS ${game.renderMs.toFixed(1)}MS${game.quality.low ? ' FX LOW' : ''}`;
    drawText(ctx, text, renderer.w / 2, Math.max(20, renderer.safe.top + 20), { align: 'center', color: game.fps < 50 ? '#ff9c3f' : '#c8ffb0', outline: '#1a1030' });
  };
  let settingsTimer = null;
  game.saveSettingsSoon = () => {
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => saves.saveSettings(game.settings), 300);
  };
  // Saves are serialised so writes never interleave.
  let saveChain = Promise.resolve();
  game.saveProfile = () => {
    if (!game.slot || !game.profile) return saveChain;
    const slot = game.slot;
    const snapshot = structuredClone(game.profile);
    saveChain = saveChain
      .then(() => saves.saveSlot(slot, snapshot))
      .then(() => (game.lastSaveAt = Date.now()))
      .catch((e) => console.error('save failed', e));
    return saveChain;
  };
  game.applySettings();

  game.register('title', new TitleScene());
  game.register('worldmap', new WorldMapScene());
  game.register('level', new LevelScene());
  game.register('ending', new EndingScene());

  // Canvas taps for menus (on release, which counts as a user gesture on iOS
  // so file pickers / share sheets opened from menus are allowed).
  const downs = new Map();
  canvas.addEventListener('pointerdown', (e) => {
    downs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch') touch.enabled = true;
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = downs.get(e.pointerId);
    downs.delete(e.pointerId);
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24) return;
    const p = renderer.toLogical(d.x, d.y);
    input.addTap(p.x, p.y);
  });
  canvas.addEventListener('pointercancel', (e) => downs.delete(e.pointerId));

  // App lifecycle: background / lock screen / rotation.
  const hide = () => {
    if (game.scene && game.scene.onHide) game.scene.onHide();
    input.releaseAll();
    touch.releaseAll();
    game.saveProfile();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hide();
      audio.suspend();
    } else {
      audio.resume();
      game.stepper.reset();
      game.lastTime = performance.now();
    }
  });
  window.addEventListener('pagehide', hide);
  window.addEventListener('blur', () => {
    input.releaseAll();
    touch.releaseAll();
  });
  const portrait = matchMedia('(orientation: portrait) and (max-width: 900px)');
  const onOrientation = () => {
    if (portrait.matches && game.scene && game.scene.onHide) game.scene.onHide();
  };
  if (portrait.addEventListener) portrait.addEventListener('change', onOrientation);
  renderer.onResize(() => touch.releaseAll());

  registerServiceWorker(game);
  exposeDebugHooks(game);

  game.go('title', {});
  game.start();
}

function registerServiceWorker(game) {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  game.offlineStatus = 'PREPARING OFFLINE PLAY...';
  navigator.serviceWorker
    .register('./service-worker.js', { scope: './' })
    .then(async (reg) => {
      await navigator.serviceWorker.ready;
      const ask = () => {
        const sw = navigator.serviceWorker.controller || reg.active;
        if (sw) sw.postMessage({ type: 'precache-status' });
      };
      navigator.serviceWorker.addEventListener('message', (e) => {
        const d = e.data;
        if (!d || d.type !== 'precache-status') return;
        if (d.ready) {
          game.offlineStatus = 'OFFLINE READY';
          game.offlineVersion = d.version;
        } else {
          game.offlineStatus = `CACHING ${d.total - d.missing}/${d.total}`;
          setTimeout(ask, 1000);
        }
      });
      ask();
    })
    .catch((e) => {
      console.warn('service worker registration failed', e);
      game.offlineStatus = 'OFFLINE PLAY UNAVAILABLE';
    });
}

/** Small read-mostly API used by the automated browser tests. */
function exposeDebugHooks(game) {
  window.__RISHI__ = {
    game,
    version: VERSION,
    get scene() {
      return game.sceneName;
    },
    get mode() {
      return game.scene && game.scene.mode;
    },
    get player() {
      const lv = game.scene && game.scene.level;
      if (!lv) return null;
      const p = lv.player;
      return {
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        onGround: p.onGround,
        hearts: p.hearts,
        frame: p.animationFrame().frame,
        tx: Math.floor(p.cx / TILE),
        power: p.power,
        starT: p.starT,
        speedT: p.speedT,
        gliding: p.gliding,
      };
    },
    get level() {
      const lv = game.scene && game.scene.level;
      if (!lv) return null;
      const room = lv.roomAt(lv.player.cx);
      return {
        id: lv.id,
        status: lv.status,
        time: lv.time,
        coins: lv.stats.coins,
        lives: lv.stats.lives,
        checkpoint: lv.activeCheckpoint,
        secrets: lv.secretsFound.size,
        room: room ? room.id : null,
        sparks: lv.projectiles.filter((q) => q.alive && q.kind === 'spark').length,
        warping: !!lv.warp,
      };
    },
    get boss() {
      const lv = game.scene && game.scene.level;
      if (!lv || !lv.boss) return null;
      const b = lv.boss;
      return { kind: b.kind, state: b.state, hp: b.hp, sparkHits: b.sparkHits, fight: lv.bossFight, x: b.x, y: b.y, w: b.w, h: b.h };
    },
    /** Test hook: put Rishi just above the boss's back, falling (a real stomp follows). */
    dropOnBoss() {
      const lv = game.scene && game.scene.level;
      if (!lv || !lv.boss) return false;
      const p = lv.player;
      const b = lv.boss;
      p.x = b.cx - p.w / 2;
      p.y = b.y - p.h - 4;
      p.prevX = p.x;
      p.prevY = p.y;
      p.vx = 0;
      p.vy = 120;
      p.onGround = false;
      return true;
    },
    /** World shown on the world map (null in other scenes). */
    get controlsPage() {
      const t = game.sceneName === 'title' ? game.scene : null;
      return t && t.page === 'controls' ? t.controlsLayout() : null;
    },
    get mapWorld() {
      return game.sceneName === 'worldmap' && game.scene ? game.scene.world : null;
    },
    get profile() {
      return game.profile && structuredClone(game.profile);
    },
    get settings() {
      return structuredClone(game.settings);
    },
    get slot() {
      return game.slot;
    },
    get offlineStatus() {
      return game.offlineStatus;
    },
    get fps() {
      return Math.round(game.fps);
    },
    /** Test hook: start a built level directly (also unlocks it). */
    goLevel(id) {
      if (!game.profile) return false;
      if (!game.profile.unlockedLevels.includes(id)) game.profile.unlockedLevels.push(id);
      game.go('level', { levelId: id });
      return true;
    },
    /** Test hook: give Rishi a power-up ('growth', 'spark', 'cape', 'star', 'speed'). */
    givePower(kind) {
      const lv = game.scene && game.scene.level;
      return lv ? lv.player.givePower(kind) : false;
    },
    teleport(tx, ty) {
      const lv = game.scene && game.scene.level;
      if (!lv) return false;
      lv.player.x = tx * TILE + TILE / 2 - lv.player.w / 2;
      lv.player.y = (ty + 1) * TILE - lv.player.h;
      lv.player.prevX = lv.player.x;
      lv.player.prevY = lv.player.y;
      lv.player.vx = lv.player.vy = 0;
      game.scene.camera.snapTo(lv.player);
      return true;
    },
    saveNow() {
      return game.saveProfile();
    },
  };
}

boot().catch((e) => {
  console.error(e);
});
