import { MenuList, panel } from './Menu.js';
import { buildSettingsMenu } from './SettingsMenu.js';
import { drawText, renderLogo, wrapText } from '../gfx/Font.js';
import { newProfile, SaveSystem } from '../systems/SaveSystem.js';
import { LevelRenderer } from '../scenes/LevelRenderer.js';
import { isLevelBuilt } from '../systems/LevelManager.js';
import { TILE } from '../engine/constants.js';

const LOGO_COLORS = [
  ['#fff07a', '#ffcf2e', '#f08a1c'],
  ['#ffb0c8', '#ff5a7a', '#c81e44'],
  ['#b4f07a', '#5cd24c', '#2a8a3a'],
  ['#a8dcff', '#4aa8ff', '#2a5ac8'],
  ['#e0c0ff', '#a07aff', '#6a3ac8'],
];
const LOGO2_COLORS = [['#fff7c0', '#ffd23f', '#e08a12']];

function slotSummary(s) {
  if (s.status === 'empty') return `SLOT ${s.slot}   - EMPTY -`;
  if (s.status === 'corrupt') return `SLOT ${s.slot}   ! DAMAGED SAVE`;
  const p = s.profile;
  return `SLOT ${s.slot}   ${p.currentLevel}  @x${p.lives}  $${p.coins}  ${p.score}`;
}

/**
 * Title screen + main menu:
 * NEW GAME, CONTINUE GAME, SELECT WORLD, SAVE SLOTS, SETTINGS, CONTROLS.
 */
export class TitleScene {
  enter(game, params = {}) {
    this.g = game;
    this.t = 0;
    this.page = params.skipSplash || game.audio.unlocked ? 'main' : 'splash';
    this.message = null;
    this.slots = [];
    this.renderer = this.renderer || new LevelRenderer(game.art);
    if (!this.logo) {
      this.logo = renderLogo("RISHI'S", 4, LOGO_COLORS);
      this.logo2 = renderLogo('ADVENTURE', 3, LOGO2_COLORS);
    }
    this.main = new MenuList(
      [
        { label: 'NEW GAME', onSelect: () => this.openSlots('new') },
        { label: 'CONTINUE GAME', onSelect: () => this.continueGame() },
        { label: 'SELECT WORLD', onSelect: () => this.selectWorld() },
        { label: 'SAVE SLOTS', onSelect: () => this.openSlots('manage') },
        { label: 'SETTINGS', onSelect: () => this.setPage('settings') },
        { label: 'CONTROLS', onSelect: () => this.setPage('controls') },
      ],
      { width: 150, rowH: 15 },
    );
    this.settingsMenu = buildSettingsMenu(game, () => this.setPage('main'), { width: 230 });
    this.controlsMenu = new MenuList([{ label: 'BACK', onSelect: () => this.setPage('main') }], { width: 80, rowH: 15, onBack: () => this.setPage('main') });
    game.touch.show(false);
    game.touch.showPause(false);
    if (game.art.useTheme) game.art.useTheme('meadow');
    if (this.page === 'main') game.audio.playMusic('title');
    this.refreshSlots();
  }

  async refreshSlots() {
    this.slots = await this.g.saves.listSlots();
    this.meta = await this.g.saves.getMeta();
  }

  setPage(p) {
    this.page = p;
  }

  say(text, t = 2.6) {
    this.message = { text, t };
  }

  // ---------------------------------------------------------------- flows
  async openSlots(mode) {
    await this.refreshSlots();
    this.slotMode = mode;
    const items = this.slots.map((s) => ({ label: slotSummary(s), onSelect: () => this.pickSlot(s) }));
    items.push({ label: 'BACK', onSelect: () => this.setPage('main') });
    let index = 0;
    if (mode === 'new') {
      const empty = this.slots.find((s) => s.status === 'empty');
      index = empty ? empty.slot - 1 : 0;
    } else if (this.meta && this.meta.lastSlot) index = this.meta.lastSlot - 1;
    this.slotMenu = new MenuList(items, { width: 250, rowH: 16, index, onBack: () => this.setPage('main') });
    this.page = 'slots';
  }

  pickSlot(s) {
    if (this.slotMode === 'new') {
      if (s.status === 'empty') this.startNewGame(s.slot);
      else
        this.confirm(`OVERWRITE SLOT ${s.slot}? ITS SAVED PROGRESS WILL BE LOST.`, () => this.startNewGame(s.slot), () => this.openSlots('new'));
    } else if (this.slotMode === 'continue') {
      if (s.status === 'empty') this.say('THAT SLOT IS EMPTY');
      else if (s.status === 'corrupt') this.say('THAT SAVE IS DAMAGED - TRY IMPORT');
      else this.useSlot(s.slot, s.profile, this.afterPick || 'continue');
    } else {
      this.openSlotActions(s);
    }
  }

  openSlotActions(s) {
    this.actionSlot = s;
    const has = s.status === 'ok' || s.status === 'recovered';
    const items = [
      { label: 'PLAY THIS SLOT', disabled: () => !has, onSelect: () => this.useSlot(s.slot, s.profile, 'continue') },
      { label: 'EXPORT BACKUP', disabled: () => !has, onSelect: () => this.exportSlot(s.slot) },
      { label: 'IMPORT BACKUP', onSelect: () => this.importSlot(s.slot, s.status !== 'empty') },
      {
        label: 'DELETE SAVE',
        disabled: () => s.status === 'empty',
        onSelect: () =>
          this.confirm(
            `DELETE SLOT ${s.slot}? THIS CANNOT BE UNDONE.`,
            async () => {
              await this.g.saves.deleteSlot(s.slot);
              if (this.g.slot === s.slot) {
                this.g.slot = null;
                this.g.profile = null;
              }
              this.say(`SLOT ${s.slot} DELETED`);
              this.openSlots('manage');
            },
            () => this.openSlotActions(s),
          ),
      },
      { label: 'BACK', onSelect: () => this.openSlots('manage') },
    ];
    this.actionMenu = new MenuList(items, { width: 170, rowH: 15, onBack: () => this.openSlots('manage') });
    this.page = 'slotActions';
  }

  confirm(text, yes, no) {
    this.confirmText = text;
    this.confirmMenu = new MenuList(
      [
        { label: 'NO', onSelect: no },
        { label: 'YES', onSelect: yes },
      ],
      { width: 80, rowH: 16, onBack: no },
    );
    this.page = 'confirm';
  }

  async startNewGame(slot) {
    const prof = newProfile(slot);
    await this.g.saves.saveSlot(slot, prof);
    this.g.saves.requestPersistence();
    this.useSlot(slot, prof, 'new');
  }

  useSlot(slot, profile, how) {
    this.g.slot = slot;
    this.g.profile = profile;
    this.g.saves.setMeta({ lastSlot: slot });
    if (how === 'new') this.g.go('level', { levelId: '1-1' });
    else if (how === 'map') this.g.go('worldmap', {});
    else {
      const cp = profile.checkpoint;
      if (cp && isLevelBuilt(cp.levelId)) this.g.go('level', { levelId: cp.levelId, checkpointId: cp.checkpointId });
      else this.g.go('worldmap', {});
    }
  }

  async continueGame() {
    await this.refreshSlots();
    const last = this.meta.lastSlot && this.slots[this.meta.lastSlot - 1];
    if (last && (last.status === 'ok' || last.status === 'recovered')) {
      if (last.status === 'recovered') this.say('SAVE WAS RESTORED FROM BACKUP');
      this.useSlot(last.slot, last.profile, 'continue');
      return;
    }
    const any = this.slots.filter((s) => s.status === 'ok' || s.status === 'recovered');
    if (!any.length) {
      this.g.audio.play('error');
      this.say('NO SAVED GAME YET - CHOOSE NEW GAME');
      return;
    }
    this.afterPick = 'continue';
    await this.openSlots('continue');
  }

  async selectWorld() {
    if (this.g.profile) {
      this.g.go('worldmap', {});
      return;
    }
    await this.refreshSlots();
    const any = this.slots.filter((s) => s.status === 'ok' || s.status === 'recovered');
    if (!any.length) {
      this.g.audio.play('error');
      this.say('START A NEW GAME FIRST');
      return;
    }
    if (any.length === 1) {
      this.useSlot(any[0].slot, any[0].profile, 'map');
      return;
    }
    this.afterPick = 'map';
    await this.openSlots('continue');
  }

  async exportSlot(slot) {
    try {
      const text = await this.g.saves.exportSlot(slot);
      const date = new Date().toISOString().slice(0, 10);
      const name = `rishis-adventure-slot${slot}-${date}.json`;
      const blob = new Blob([text], { type: 'application/json' });
      let shared = false;
      try {
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
          await navigator.share({ files: [file], title: "Rishi's Adventure save" });
          shared = true;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
      if (!shared) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
      this.say('BACKUP SAVED: ' + name.toUpperCase(), 4);
    } catch (e) {
      this.g.audio.play('error');
      this.say('EXPORT FAILED: ' + String(e.message || e).toUpperCase());
    }
  }

  importSlot(slot, occupied) {
    const doImport = () => {
      const inp = document.getElementById('import-file');
      inp.value = '';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const text = await f.text();
        const parsed = SaveSystem.parseBackup(text);
        if (!parsed.ok) {
          this.g.audio.play('error');
          this.say('IMPORT FAILED: ' + parsed.error.toUpperCase(), 4);
          return;
        }
        const r = await this.g.saves.importSlot(slot, text);
        if (r.ok) {
          if (this.g.slot === slot) this.g.profile = r.profile;
          this.g.audio.play('powerup');
          this.say(`BACKUP LOADED INTO SLOT ${slot}`);
          this.openSlots('manage');
        } else this.say('IMPORT FAILED: ' + r.error.toUpperCase(), 4);
      };
      inp.click();
    };
    if (occupied) this.confirm(`REPLACE SLOT ${slot} WITH A BACKUP FILE?`, () => (this.setPage('slots'), doImport()), () => this.openSlotActions(this.actionSlot));
    else doImport();
  }

  // ---------------------------------------------------------------- input
  frame(dt) {
    this.t += dt;
    if (this.message && (this.message.t -= dt) <= 0) this.message = null;
    const input = this.g.input;
    const taps = input.takeTaps();
    const a = this.g.audio;
    switch (this.page) {
      case 'splash':
        if (taps.length || ['confirm', 'jump', 'pause', 'spin', 'run'].some((x) => input.pressed(x)) || a.unlocked) {
          this.page = 'main';
          a.playMusic('title');
          a.play('select');
        }
        break;
      case 'main':
        this.main.handle(input, a, taps);
        break;
      case 'slots':
        this.slotMenu.handle(input, a, taps);
        break;
      case 'slotActions':
        this.actionMenu.handle(input, a, taps);
        break;
      case 'confirm':
        this.confirmMenu.handle(input, a, taps);
        break;
      case 'settings':
        this.settingsMenu.handle(input, a, taps);
        break;
      case 'controls':
        // an information page: a tap anywhere goes back (not only on BACK)
        if (taps.length) {
          a.play('menu');
          this.setPage('main');
        } else this.controlsMenu.handle(input, a, taps);
        break;
      default:
        break;
    }
  }

  update() {}

  // --------------------------------------------------------------- render
  render(ctx) {
    const view = this.g.renderer;
    const W = view.w;
    const H = view.h;
    const camX = this.t * 14;
    const groundY = H - 26;
    this.renderer.drawBackground(ctx, view, camX, 0, groundY + 40, this.t);
    // ground strip
    const ts = this.g.art.tiles;
    const off = Math.floor(camX * 1) % TILE;
    for (let x = -off; x < W; x += TILE) {
      const [sx, sy] = ts.ground(2 | 8, (Math.floor((x + camX) / TILE) & 3) >>> 0);
      ctx.drawImage(ts.canvas, sx, sy, TILE, TILE, x, groundY, TILE, TILE);
      const [bx, by] = ts.ground(1 | 2 | 8 | 4, 1);
      for (let y = groundY + TILE; y < H; y += TILE) ctx.drawImage(ts.canvas, bx, by, TILE, TILE, x, y, TILE, TILE);
    }
    // swaying flowers / grass tufts
    const deco = this.g.art.sprites.deco;
    for (let i = 0; i < 6; i++) {
      const x = Math.round((((i * 97 - camX) % (W + 40)) + W + 40) % (W + 40)) - 20;
      const img = i % 2 ? deco.flowers : deco.tulips;
      ctx.drawImage(img, x, groundY - img.height + (Math.floor(this.t * 2 + i) % 2));
    }
    // Rishi, big, on the meadow
    const rishi = this.g.art.images.rishiTitle;
    if (rishi) {
      const rx = Math.round(W * 0.2 - rishi.width / 2);
      const breathe = Math.floor(this.t * 1.6) % 2;
      ctx.drawImage(rishi, rx, groundY - rishi.height + 1 + breathe, rishi.width, rishi.height - breathe);
    }
    // logo
    const lx = Math.round(W * 0.6);
    const ly = Math.max(4, view.safe.top + 2);
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    ctx.drawImage(this.logo, Math.round(lx - this.logo.width / 2), ly + bob);
    ctx.drawImage(this.logo2, Math.round(lx - this.logo2.width / 2), ly + this.logo.height - 4 - bob);
    const menuTop = ly + this.logo.height + this.logo2.height - 2;

    switch (this.page) {
      case 'splash':
        if (Math.floor(this.t * 2) % 2 === 0) drawText(ctx, 'TAP TO START', lx, menuTop + 28, { align: 'center', scale: 2, color: '#ffffff', outline: '#1a1030' });
        break;
      case 'main': {
        const m = this.main;
        const h = m.visibleRows * m.rowH + 8;
        panel(ctx, lx - m.width / 2 - 4, menuTop, m.width + 8, h, 'rgba(20,24,72,0.85)');
        m.render(ctx, lx - m.width / 2, menuTop + 4);
        break;
      }
      case 'slots':
        this.renderPanel(ctx, view, this.slotMode === 'new' ? 'NEW GAME - CHOOSE A SLOT' : this.slotMode === 'continue' ? 'CHOOSE A SAVE SLOT' : 'SAVE SLOTS', this.slotMenu);
        break;
      case 'slotActions':
        this.renderPanel(ctx, view, `SLOT ${this.actionSlot.slot}`, this.actionMenu);
        break;
      case 'confirm':
        this.renderPanel(ctx, view, null, this.confirmMenu, this.confirmText);
        break;
      case 'settings':
        this.renderPanel(ctx, view, 'SETTINGS', this.settingsMenu);
        break;
      case 'controls':
        this.renderControls(ctx, view);
        break;
      default:
        break;
    }

    // footer
    const fy = H - Math.max(9, view.safe.bottom + 8);
    const status = this.g.offlineStatus || '';
    if (status) drawText(ctx, status, W - Math.max(4, view.safe.right + 3), fy, { align: 'right', color: status.startsWith('OFFLINE READY') ? '#c8ffb0' : '#ffffff', outline: '#1a1030' });
    drawText(ctx, `V${this.g.version}`, Math.max(4, view.safe.left + 3), fy, { color: '#ffffff', outline: '#1a1030' });

    if (this.message) {
      const lines = wrapText(this.message.text, Math.min(W - 40, 300));
      const mw = Math.max(...lines.map((l) => l.length * 6)) + 16;
      const mh = lines.length * 9 + 9;
      const my = Math.round(H * 0.5 - mh / 2);
      panel(ctx, W / 2 - mw / 2, my, mw, mh, '#fff8e8', '#1a1030');
      lines.forEach((l, i) => drawText(ctx, l, W / 2, my + 5 + i * 9, { align: 'center', color: '#1e2a6e' }));
    }
  }

  renderPanel(ctx, view, title, menu, text) {
    const W = view.w;
    const H = view.h;
    const lines = text ? wrapText(text, menu.width + 120) : [];
    const w = Math.max(menu.width, ...lines.map((l) => l.length * 6)) + 24;
    const h = menu.visibleRows * menu.rowH + menu.hintSpace + (title ? 30 : 12) + lines.length * 10 + (lines.length ? 6 : 0);
    const x = Math.round(W / 2 - w / 2);
    const y = Math.round(Math.max(4, H / 2 - h / 2));
    ctx.fillStyle = 'rgba(10,8,30,0.5)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, x, y, w, h);
    let cy = y + 8;
    if (title) {
      drawText(ctx, title, W / 2, cy, { align: 'center', color: '#ffe14a', shadow: '#1a1030' });
      cy += 18;
    }
    for (const l of lines) {
      drawText(ctx, l, W / 2, cy, { align: 'center', color: '#ffffff' });
      cy += 10;
    }
    if (lines.length) cy += 6;
    menu.render(ctx, Math.round(W / 2 - menu.width / 2), cy);
  }

  /** Which CONTROLS page to show: the iPhone button diagram on touch devices. */
  controlsLayout() {
    return this.g.touch && this.g.touch.enabled ? 'touch' : 'keys';
  }

  renderControls(ctx, view) {
    if (this.controlsLayout() === 'touch') this.renderTouchControls(ctx, view);
    else this.renderKeyControls(ctx, view);
  }

  /**
   * iPhone / touch version: a miniature of the real on-screen button layout
   * (same geometry as styles/controls.css, scaled by the BUTTON SIZE setting)
   * plus what each button does.
   */
  renderTouchControls(ctx, view) {
    const W = view.w;
    const H = view.h;
    const w = Math.min(W - 12, 420);
    const mw = Math.max(120, Math.min(210, w - 164));
    const mh = Math.round((mw * 390) / 844);
    const legendH = 99;
    const top = Math.max(mh, legendH);
    const tips = [
      'REST YOUR THUMB BETWEEN RUN AND JUMP TO PRESS BOTH.',
      'GOLDEN CAPE: HOLD JUMP TO GLIDE, SPIN IN AIR TO FLAP UP.',
      'BUTTON SIZE AND SEE-THRU: SETTINGS.',
      'TAP ANYWHERE TO GO BACK.',
    ].flatMap((t) => wrapText(t, w - 12));
    const h = Math.min(H - 6, 20 + top + 8 + tips.length * 9 + 26);
    const x = Math.round(W / 2 - w / 2);
    const y = Math.round(Math.max(3, H / 2 - h / 2));
    ctx.fillStyle = 'rgba(10,8,30,0.5)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, x, y, w, h);
    drawText(ctx, 'IPHONE CONTROLS', W / 2, y + 7, { align: 'center', color: '#ffe14a', shadow: '#1a1030' });

    // --- miniature screen with the real button layout ---
    const sx = x + 8;
    const sy = y + 20;
    ctx.fillStyle = '#7cc6ff';
    ctx.fillRect(sx, sy, mw, mh);
    ctx.fillStyle = '#5cbf4a';
    ctx.fillRect(sx, sy + mh - 14, mw, 14);
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(sx, sy + mh - 9, mw, 9);
    ctx.strokeStyle = '#1a1030';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 1, sy - 1, mw + 2, mh + 2);
    const k = mw / 844; // CSS px -> panel px
    const size = (this.g.settings && this.g.settings.controlSize) || 1;
    const u = 64 * size * k;
    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(this.t * 2.2));
    const disc = (cx, cy, d, border, label) => {
      ctx.beginPath();
      ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20,24,60,0.75)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = border;
      ctx.stroke();
      drawText(ctx, label, Math.round(cx), Math.round(cy - 3), { align: 'center', color: '#ffffff', shadow: '#1a1030' });
    };
    const box = (bx, by, bw, bh, label) => {
      ctx.fillStyle = 'rgba(20,24,60,0.75)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(bx, by, bw, bh);
      drawText(ctx, label, Math.round(bx + bw / 2), Math.round(by + bh / 2 - 3), { align: 'center', color: '#ffffff' });
    };
    const bottom = sy + mh;
    // whole left zone is the d-pad (highlighted)
    ctx.fillStyle = `rgba(255,225,74,${0.18 * pulse})`;
    ctx.fillRect(sx, bottom - 2.6 * u, 3.6 * u, 2.6 * u);
    box(sx + 0.3 * u, bottom - 1.6 * u, 1.35 * u, 1.15 * u, '<');
    box(sx + 1.85 * u, bottom - 1.6 * u, 1.35 * u, 1.15 * u, '>');
    const rx = sx + mw;
    disc(rx - 0.35 * u - 0.625 * u, bottom - 0.35 * u - 0.625 * u, 1.25 * u, '#ffd23f', 'J');
    disc(rx - 1.75 * u - 0.5 * u, bottom - 0.25 * u - 0.5 * u, u, '#7fd6ff', 'R');
    disc(rx - 1.05 * u - 0.475 * u, bottom - 1.55 * u - 0.475 * u, 0.95 * u, '#ff9c3f', 'S');
    disc(rx - 2.3 * u - 0.45 * u, bottom - 1.5 * u - 0.45 * u, 0.9 * u, '#ff5a3c', 'F');
    const pb = 44 * k;
    box(rx - 8 * k - pb, sy + 6 * k, pb, pb, '');
    drawText(ctx, 'II', Math.round(rx - 8 * k - pb / 2), Math.round(sy + 6 * k + pb / 2 - 3), { align: 'center', color: '#ffffff' });

    // --- legend ---
    const lx = sx + mw + 10;
    const legend = [
      ['< >', '#ffffff', 'MOVE: LEFT HALF OF', 'SCREEN, SLIDE THUMB'],
      ['J', '#ffd23f', 'JUMP: HOLD = HIGHER'],
      ['S', '#ff9c3f', 'SPIN JUMP: BEATS', 'SPIKY ENEMIES'],
      ['R', '#7fd6ff', 'RUN: HOLD TO RUN'],
      ['F', '#ff5a3c', 'FIRE: THROW SPARK', '(WITH SPARK FLOWER)'],
      ['II', '#ffffff', 'PAUSE'],
    ];
    let ly = sy + 1;
    for (const [key, col, ...desc] of legend) {
      drawText(ctx, key, lx, ly, { color: col });
      desc.forEach((d, i) => drawText(ctx, d, lx + 22, ly + i * 9, { color: '#ffffff' }));
      ly += desc.length * 9 + 3;
    }

    let ty = sy + top + 6;
    for (const line of tips) {
      drawText(ctx, line, W / 2, ty, { align: 'center', color: '#c8ffb0' });
      ty += 9;
    }
    this.controlsMenu.render(ctx, Math.round(W / 2 - 40), y + h - 20);
  }

  renderKeyControls(ctx, view) {
    const W = view.w;
    const H = view.h;
    const rows = [
      ['', 'IPHONE', 'KEYBOARD', 'GAMEPAD'],
      ['MOVE', '< > PAD', 'ARROWS/A D', 'D-PAD/STICK'],
      ['JUMP', 'JUMP', 'SPACE/Z', 'A'],
      ['SPIN JUMP', 'SPIN', 'X', 'B'],
      ['RUN', 'RUN (HOLD)', 'SHIFT/C', 'X/Y'],
      ['THROW SPARK', 'FIRE/TAP RUN', 'F, SHIFT/C', 'RB/RT, X/Y'],
      ['PAUSE', 'II BUTTON', 'ESC/ENTER', 'START'],
    ];
    const w = Math.min(W - 16, 330);
    const tips = [
      'HOLD JUMP LONGER TO JUMP HIGHER.',
      'SPIN JUMP DEFEATS SPIKY ENEMIES.',
      'GOLDEN CAPE: HOLD JUMP TO GLIDE,',
      'PRESS SPIN IN THE AIR TO FLAP UP.',
      'ESC, ENTER OR A TAP GOES BACK.',
    ];
    const h = rows.length * 11 + tips.length * 9 + 52;
    const x = Math.round(W / 2 - w / 2);
    const y = Math.round(H / 2 - h / 2);
    ctx.fillStyle = 'rgba(10,8,30,0.5)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, x, y, w, h);
    drawText(ctx, 'CONTROLS', W / 2, y + 7, { align: 'center', color: '#ffe14a', shadow: '#1a1030' });
    const cols = [x + 8, x + w * 0.27, x + w * 0.53, x + w * 0.78];
    rows.forEach((r, i) => r.forEach((c, j) => drawText(ctx, c, cols[j], y + 22 + i * 11, { color: i === 0 ? '#bfe6ff' : j === 0 ? '#ffe14a' : '#ffffff' })));
    tips.forEach((t, i) => drawText(ctx, t, W / 2, y + 26 + rows.length * 11 + i * 9, { align: 'center', color: '#c8ffb0' }));
    this.controlsMenu.render(ctx, Math.round(W / 2 - 40), y + h - 20);
  }
}
