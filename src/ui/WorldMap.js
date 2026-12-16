import { WORLDS, isLevelBuilt } from '../systems/LevelManager.js';
import { isUnlocked, isWorldCleared, worldProgress } from '../systems/Progress.js';
import { drawText } from '../gfx/Font.js';
import { panel } from './Menu.js';
import { formatTime } from './HUD.js';

/** World map colours per theme: three sky bands, ground and its stripes. */
const MAP_COLORS = {
  meadow: { sky: ['#5aa8ff', '#84c6ff', '#b8e4ff'], ground: ['#5cc66a', '#3e9e56'] },
  cave: { sky: ['#140d34', '#20164c', '#2c2064'], ground: ['#5a4a8a', '#7a62b8'] },
  desert: { sky: ['#f0a050', '#f8c070', '#ffe0a0'], ground: ['#e8b060', '#c88a40'] },
  ocean: { sky: ['#4aa8f0', '#7ac8ff', '#b0e4ff'], ground: ['#2a7ac8', '#f0d8a0'] },
  forest: { sky: ['#1e3a3a', '#2a5048', '#3a6858'], ground: ['#3a8a4a', '#2a6a38'] },
  snow: { sky: ['#8ab0e0', '#b0ccf0', '#d8e8ff'], ground: ['#eef6ff', '#b8d0f0'] },
  sky: { sky: ['#4a98f0', '#7ab8ff', '#b8dcff'], ground: ['#ffffff', '#d0e8ff'] },
  castle: { sky: ['#1a0a18', '#3a1420', '#6a2420'], ground: ['#5a5060', '#ff6a1c'] },
};

/**
 * World map / level select. One page per world; four level nodes joined by
 * a path. Rishi stands on the selected node.
 *  LEFT/RIGHT: choose level   UP/DOWN (or the arrows): change world
 *  JUMP/ENTER: play           BACK: title screen
 */
export class WorldMapScene {
  enter(game, params = {}) {
    this.g = game;
    const prof = game.profile;
    const cur = prof.currentLevel || '1-1';
    this.world = Number(cur[0]);
    this.index = Number(cur[2]) - 1;
    this.t = 0;
    this.message = null;
    // Just beat a world's boss: show the next world with a celebration.
    this.celebrate = null;
    if (params.celebrate && params.celebrate < 8) {
      this.world = params.celebrate + 1;
      this.index = 0;
      this.celebrate = { from: params.celebrate, to: params.celebrate + 1, t: 3.2 };
    }
    this.rects = [];
    game.audio.playMusic('title');
    game.touch.show(false);
    game.touch.showPause(false);
    if (game.art.useTheme) game.art.useTheme('meadow');
  }

  get levelId() {
    return `${this.world}-${this.index + 1}`;
  }

  worldUnlocked(w) {
    return WORLDS[w - 1].levels.some((id) => isUnlocked(this.g.profile, id));
  }

  say(text) {
    this.message = { text, t: 2.2 };
  }

  changeWorld(d) {
    const nw = this.world + d;
    if (nw < 1 || nw > 8) return;
    this.world = nw;
    this.index = 0;
    this.g.audio.play('menu');
  }

  enterLevel() {
    const id = this.levelId;
    const a = this.g.audio;
    if (!isUnlocked(this.g.profile, id)) {
      a.play('error');
      this.say('LOCKED - FINISH THE LEVEL BEFORE IT!');
    } else if (!isLevelBuilt(id)) {
      a.play('error');
      this.say(`LEVEL ${id} IS COMING SOON!`);
    } else {
      a.play('select');
      const cp = this.g.profile.checkpoint;
      this.g.go('level', { levelId: id, checkpointId: cp && cp.levelId === id ? cp.checkpointId : null });
    }
  }

  frame(dt) {
    this.t += dt;
    if (this.message && (this.message.t -= dt) <= 0) this.message = null;
    if (this.celebrate && (this.celebrate.t -= dt) <= 0) this.celebrate = null;
    const input = this.g.input;
    const a = this.g.audio;
    if (input.pressed('left') && this.index > 0) {
      this.index--;
      a.play('menu');
    }
    if (input.pressed('right') && this.index < 3) {
      this.index++;
      a.play('menu');
    }
    if (input.pressed('up')) this.changeWorld(-1);
    if (input.pressed('down')) this.changeWorld(1);
    if (input.pressed('confirm')) this.enterLevel();
    else if (input.pressed('back')) this.g.go('title', { skipSplash: true });
    for (const tap of input.takeTaps()) {
      const r = this.rects.find((rc) => tap.x >= rc.x && tap.x < rc.x + rc.w && tap.y >= rc.y && tap.y < rc.y + rc.h);
      if (!r) continue;
      if (r.kind === 'node') {
        if (this.index === r.i) this.enterLevel();
        else {
          this.index = r.i;
          a.play('menu');
        }
      } else if (r.kind === 'prev') this.changeWorld(-1);
      else if (r.kind === 'next') this.changeWorld(1);
      else if (r.kind === 'back') this.g.go('title', { skipSplash: true });
      else if (r.kind === 'play') this.enterLevel();
    }
  }

  update() {}

  render(ctx) {
    const view = this.g.renderer;
    const safe = view.safe;
    const W = view.w;
    const H = view.h;
    const world = WORLDS[this.world - 1];
    const open = this.worldUnlocked(this.world);
    this.rects = [];
    // backdrop
    const theme = MAP_COLORS[world.theme] || MAP_COLORS.meadow;
    const pal = open ? theme.sky : ['#3a3f5a', '#4a5070', '#5a6080'];
    pal.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, Math.floor((i * H) / 3), W, Math.ceil(H / 3) + 1);
    });
    ctx.fillStyle = open ? theme.ground[0] : '#4a5a5a';
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    ctx.fillStyle = open ? theme.ground[1] : '#3a4848';
    for (let x = 0; x < W; x += 24) ctx.fillRect(x + ((x / 24) % 2) * 6, H * 0.55, 12, 3);

    // header
    const top = Math.max(6, safe.top + 4);
    drawText(ctx, `WORLD ${this.world}`, W / 2, top, { align: 'center', scale: 2, color: '#ffe14a', outline: '#1a1030' });
    drawText(ctx, world.name.toUpperCase(), W / 2, top + 18, { align: 'center', color: '#ffffff', outline: '#1a1030' });
    const cleared = isWorldCleared(this.g.profile, this.world);
    const prog = worldProgress(this.g.profile, this.world);
    const status = cleared ? 'WORLD CLEAR!' : open ? `${prog} / 4 LEVELS` : 'LOCKED';
    drawText(ctx, status, W / 2, top + 28, { align: 'center', color: cleared ? '#ffe14a' : '#bfe6ff', outline: '#1a1030' });
    if (this.g.profile.gameComplete && this.world === 8) {
      drawText(ctx, 'GAME COMPLETE - ALL WORLDS SAVED!', W / 2, top + 54, { align: 'center', color: '#ffe14a', outline: '#1a1030' });
    }
    // a medal for every world whose boss is beaten
    for (let w = 1; w <= 8; w++) {
      const mx = Math.round(W / 2 - 8 * 7 + (w - 1) * 14 + 3);
      const my = top + 40;
      const done = isWorldCleared(this.g.profile, w);
      ctx.fillStyle = '#1a1030';
      ctx.fillRect(mx - 1, my - 1, 10, 10);
      ctx.fillStyle = done ? '#ffd23f' : w === this.world ? '#9ab0d0' : '#5a5a7a';
      ctx.fillRect(mx, my, 8, 8);
      if (done) {
        ctx.fillStyle = '#fff6b0';
        ctx.fillRect(mx + 1, my + 1, 3, 2);
      }
      if (w === this.world) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx, my + 10, 8, 1);
      }
    }
    const arrowY = top + 2;
    if (this.world > 1) {
      drawText(ctx, '<', Math.max(10, safe.left + 8), arrowY, { scale: 2, color: '#ffffff', outline: '#1a1030' });
      this.rects.push({ kind: 'prev', x: 0, y: 0, w: 48, h: 40 });
    }
    if (this.world < 8) {
      drawText(ctx, '>', W - Math.max(10, safe.right + 8) - 10, arrowY, { scale: 2, color: '#ffffff', outline: '#1a1030' });
      this.rects.push({ kind: 'next', x: W - 48, y: 0, w: 48, h: 40 });
    }

    // path + nodes
    const y = Math.round(H * 0.55);
    const x0 = Math.round(W * 0.16);
    const x1 = Math.round(W * 0.84);
    const step = (x1 - x0) / 3;
    ctx.fillStyle = open ? '#f0d8a0' : '#8a8a8a';
    for (let x = x0; x < x1; x += 6) ctx.fillRect(x, y - 1, 3, 3);
    for (let i = 0; i < 4; i++) {
      const id = `${this.world}-${i + 1}`;
      const nx = Math.round(x0 + i * step);
      const done = !!this.g.profile.completedLevels[id];
      const unlocked = isUnlocked(this.g.profile, id);
      const built = isLevelBuilt(id);
      const col = done ? '#ffd23f' : unlocked && built ? '#4aa8ff' : unlocked ? '#9ab0d0' : '#6a6a7a';
      ctx.fillStyle = '#1a1030';
      ctx.fillRect(nx - 9, y - 7, 18, 14);
      ctx.fillRect(nx - 7, y - 9, 14, 18);
      ctx.fillStyle = col;
      ctx.fillRect(nx - 8, y - 6, 16, 12);
      ctx.fillRect(nx - 6, y - 8, 12, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx - 5, y - 6, 4, 2);
      drawText(ctx, done ? '*' : unlocked ? String(i + 1) : '#', nx, y - 3, { align: 'center', color: '#1a1030' });
      if (i === 3) drawText(ctx, 'BOSS', nx, y + 12, { align: 'center', color: '#ffffff', outline: '#1a1030' });
      this.rects.push({ kind: 'node', i, x: nx - 18, y: y - 50, w: 36, h: 70 });
    }
    // Rishi on the selected node
    const sx = Math.round(x0 + this.index * step);
    const bob = Math.floor(this.t * 3) % 2;
    this.g.art.rishi.draw(ctx, 'idle', false, sx, y - 7 - bob);

    // info panel
    const id = this.levelId;
    const pw = Math.min(W - 20, 300);
    const ph = 44;
    const px = Math.round(W / 2 - pw / 2);
    const py = Math.min(H - ph - Math.max(6, safe.bottom + 4), Math.round(H * 0.72));
    panel(ctx, px, py, pw, ph);
    const unlocked = isUnlocked(this.g.profile, id);
    const built = isLevelBuilt(id);
    let title = `LEVEL ${id}`;
    let line2 = '';
    if (!unlocked) line2 = 'LOCKED';
    else if (!built) line2 = 'COMING SOON - BEING BUILT!';
    else {
      const rec = this.g.profile.completedLevels[id];
      line2 = rec ? `BEST ${formatTime(rec.bestTime)}   COINS ${rec.bestCoins}` : 'NOT CLEARED YET';
      title += unlocked && built ? '  - TAP TO PLAY' : '';
    }
    drawText(ctx, title, px + pw / 2, py + 9, { align: 'center', color: '#ffe14a' });
    drawText(ctx, line2, px + pw / 2, py + 22, { align: 'center', color: '#ffffff' });
    this.rects.push({ kind: 'play', x: px, y: py, w: pw, h: ph });
    drawText(ctx, 'BACK', Math.max(8, safe.left + 6), H - Math.max(12, safe.bottom + 10), { color: '#ffffff', outline: '#1a1030' });
    this.rects.push({ kind: 'back', x: 0, y: H - 30, w: 60, h: 30 });

    if (this.celebrate && this.world === this.celebrate.to) {
      const prev = WORLDS[this.celebrate.from - 1];
      const lines = [`${prev.name.toUpperCase()} IS SAFE!`, `WORLD ${this.celebrate.to} UNLOCKED!`];
      const mw = Math.min(W - 20, 200);
      const my = Math.round(H * 0.3);
      panel(ctx, W / 2 - mw / 2, my, mw, 28, '#fff8e8', '#1a1030');
      lines.forEach((l, i) => drawText(ctx, l, W / 2, my + 6 + i * 10, { align: 'center', color: i ? '#c0306a' : '#1e2a6e' }));
    }
    if (this.message) {
      const mw = Math.min(W - 20, this.message.text.length * 6 + 16);
      panel(ctx, W / 2 - mw / 2, H * 0.3, mw, 18, '#fff8e8', '#1a1030');
      drawText(ctx, this.message.text, W / 2, H * 0.3 + 6, { align: 'center', color: '#1e2a6e' });
    }
  }
}
