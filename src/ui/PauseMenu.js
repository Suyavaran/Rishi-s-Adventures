import { MenuList, panel } from './Menu.js';
import { buildSettingsMenu } from './SettingsMenu.js';
import { drawText } from '../gfx/Font.js';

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
        { label: 'SETTINGS', onSelect: () => (this.page = 'settings') },
        { label: 'WORLD MAP', onSelect: () => game.go('worldmap', {}) },
        { label: 'TITLE SCREEN', onSelect: () => game.go('title', {}) },
      ],
      { width: 160, rowH: 16, onBack: () => scene.resume() },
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
    const menu = this.page === 'main' ? this.main : this.settings;
    const w = menu.width + 20;
    const h = menu.items.length * menu.rowH + 34;
    const x = Math.round(view.w / 2 - w / 2);
    const y = Math.round(view.h / 2 - h / 2);
    panel(ctx, x, y, w, h);
    drawText(ctx, this.page === 'main' ? 'PAUSED' : 'SETTINGS', view.w / 2, y + 8, { align: 'center', scale: 2, color: '#ffe14a', shadow: '#1a1030' });
    menu.render(ctx, x + 10, y + 28);
  }
}
