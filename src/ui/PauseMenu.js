import { MenuList, panel } from './Menu.js';
import { buildSettingsMenu } from './SettingsMenu.js';
import { drawText } from '../gfx/Font.js';
import { formatTime } from './HUD.js';

/** In-level pause overlay. Opening it autosaves (done by LevelScene). */
export class PauseMenu {
  constructor(game, scene) {
    this.g = game;
    this.scene = scene;
    this.page = 'main';
    this.main = new MenuList(
      [
        { label: 'RESUME', onSelect: () => scene.resume() },
        {
          label: 'RETRY CHECKPOINT',
          onSelect: () => {
            scene.resume();
            scene.retryFromCheckpoint();
          },
        },
        {
          label: 'RESTART LEVEL',
          onSelect: () => {
            scene.resume();
            scene.restartLevel();
          },
        },
        { label: 'SETTINGS', onSelect: () => (this.page = 'settings') },
        { label: 'WORLD MAP', onSelect: () => game.go('worldmap', {}) },
        { label: 'TITLE SCREEN', onSelect: () => game.go('title', {}) },
      ],
      { width: 170, rowH: 15, onBack: () => scene.resume() },
    );
    this.settings = buildSettingsMenu(game, () => (this.page = 'main'), { width: 230 });
  }

  open() {
    this.page = 'main';
    this.main.index = 0;
  }

  handle(input, taps) {
    if (this.page === 'main') {
      if (input.pressed('pause') && !input.pressed('confirm')) {
        this.scene.resume();
        return;
      }
      this.main.handle(input, this.g.audio, taps);
    } else this.settings.handle(input, this.g.audio, taps);
  }

  render(ctx, view) {
    ctx.fillStyle = 'rgba(10,8,30,0.55)';
    ctx.fillRect(0, 0, view.w, view.h);
    const main = this.page === 'main';
    const menu = main ? this.main : this.settings;
    const info = main ? this.infoLines() : [];
    const w = Math.max(menu.width, ...info.map((l) => l.length * 6)) + 20;
    const h = menu.visibleRows * menu.rowH + menu.hintSpace + 34 + info.length * 10 + (info.length ? 4 : 0);
    const x = Math.round(view.w / 2 - w / 2);
    const y = Math.round(view.h / 2 - h / 2);
    panel(ctx, x, y, w, h);
    drawText(ctx, main ? 'PAUSED' : 'SETTINGS', view.w / 2, y + 8, { align: 'center', scale: 2, color: '#ffe14a', shadow: '#1a1030' });
    info.forEach((l, i) => drawText(ctx, l, view.w / 2, y + 28 + i * 10, { align: 'center', color: i === 0 ? '#ffffff' : '#bfe6ff' }));
    menu.render(ctx, Math.round(view.w / 2 - menu.width / 2), y + 28 + info.length * 10 + (info.length ? 4 : 0));
  }

  /** Level name and this run's progress, shown above the pause menu. */
  infoLines() {
    const lv = this.scene.level;
    if (!lv) return [];
    const name = `${this.scene.levelId} ${(lv.data.name || '').toUpperCase()}`;
    const parts = [`COINS ${lv.coinsThisLevel}/${lv.totalCoins}`];
    if (lv.secretCount) parts.push(`SECRETS ${lv.secretsFound.size}/${lv.secretCount}`);
    parts.push(`TIME ${formatTime(lv.time)}`);
    return [name, parts.join('  ')];
  }
}
