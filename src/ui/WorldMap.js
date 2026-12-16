import { WORLDS, isLevelBuilt, getLevel } from '../systems/LevelManager.js';
import { BOSS_KINDS } from '../entities/Boss.js';
import { LevelRenderer } from '../scenes/LevelRenderer.js';
import { TILE } from '../engine/constants.js';
import { isUnlocked, isWorldCleared, worldProgress } from '../systems/Progress.js';
import { drawText } from '../gfx/Font.js';
import { panel } from './Menu.js';
import { formatTime } from './HUD.js';

/** Coins in a level: coin tiles in its layout (what the level counts). */
function levelCoinTotal(id) {
  const d = getLevel(id);
  if (!d) return 0;
  let n = 0;
  for (const row of d.rows) for (const ch of row) if (ch === 'o') n++;
  return n;
}

/** Height of each node above the ground line: the path climbs to the boss. */
const NODE_RISE = [0, 10, 4, 18];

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
    this.renderer = this.renderer || new LevelRenderer(game.art);
    this.walkX = null; // Rishi's position along the path (he walks to the chosen node)
    this.walkT = 0;
    game.audio.playMusic('map');
    game.touch.show(false);
    game.touch.showPause(false);
    this.applyTheme();
  }

  exit() {
    if (this.g.art.useTheme) this.g.art.useTheme('meadow');
  }

  /** Each world's page shows that world's own scenery and ground. */
  applyTheme() {
    if (this.g.art.useTheme) this.g.art.useTheme(WORLDS[this.world - 1].theme);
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
    this.walkX = null;
    this.applyTheme();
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
    // backdrop: the world's own parallax scenery, drifting slowly
    const groundY = Math.round(H * 0.62);
    this.renderer.drawBackground(ctx, view, this.t * 10, 0, groundY + 30, this.t);
    const ts = this.g.art.tiles;
    for (let x = 0; x < W; x += TILE) {
      const v = (x / TILE) & 3;
      const [sx, sy] = ts.ground(2 | 4 | 8, v);
      ctx.drawImage(ts.canvas, sx, sy, TILE, TILE, x, groundY, TILE, TILE);
      const [bx, by] = ts.ground(15, v);
      for (let y = groundY + TILE; y < H; y += TILE) ctx.drawImage(ts.canvas, bx, by, TILE, TILE, x, y, TILE, TILE);
    }
    if (!open) {
      ctx.fillStyle = 'rgba(16,12,40,0.6)';
      ctx.fillRect(0, 0, W, H);
    }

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

    // path + nodes: a dotted trail arching from node to node, up to the boss
    const x0 = Math.round(W * 0.16);
    const x1 = Math.round(W * 0.84);
    const step = (x1 - x0) / 3;
    const nodeX = (i) => Math.round(x0 + i * step);
    const nodeY = (i) => groundY - 6 - NODE_RISE[i];
    for (let i = 0; i < 3; i++) {
      const done = !!this.g.profile.completedLevels[`${this.world}-${i + 1}`];
      ctx.fillStyle = !open ? '#8a8a8a' : done ? '#ffe14a' : '#f0d8a0';
      const n = Math.floor(step / 7);
      for (let k = 1; k < n; k++) {
        const f = k / n;
        const px = nodeX(i) + f * step;
        const py = nodeY(i) + (nodeY(i + 1) - nodeY(i)) * f - Math.sin(f * Math.PI) * 10;
        ctx.fillStyle = '#1a1030';
        ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4);
        ctx.fillStyle = !open ? '#8a8a8a' : done ? '#ffe14a' : '#f0d8a0';
        ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
      }
    }
    for (let i = 0; i < 4; i++) {
      const id = `${this.world}-${i + 1}`;
      const nx = nodeX(i);
      const y = nodeY(i);
      const done = !!this.g.profile.completedLevels[id];
      const unlocked = isUnlocked(this.g.profile, id);
      const built = isLevelBuilt(id);
      // a little earth mound under each node so raised nodes don't float
      ctx.fillStyle = '#1a1030';
      ctx.fillRect(nx - 5, y + 6, 10, groundY - y - 5);
      ctx.fillStyle = '#7a5a3a';
      ctx.fillRect(nx - 4, y + 6, 8, groundY - y - 6);
      const col = done ? '#ffd23f' : unlocked && built ? '#4aa8ff' : unlocked ? '#9ab0d0' : '#6a6a7a';
      const sel = i === this.index;
      const pulse = sel && Math.floor(this.t * 4) % 2 ? 1 : 0;
      ctx.fillStyle = sel ? '#ffffff' : '#1a1030';
      ctx.fillRect(nx - 9 - pulse, y - 7, 18 + pulse * 2, 14);
      ctx.fillRect(nx - 7, y - 9 - pulse, 14, 18 + pulse * 2);
      ctx.fillStyle = col;
      ctx.fillRect(nx - 8, y - 6, 16, 12);
      ctx.fillRect(nx - 6, y - 8, 12, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(nx - 5, y - 6, 4, 2);
      drawText(ctx, done ? '*' : unlocked ? String(i + 1) : '#', nx, y - 3, { align: 'center', color: '#1a1030' });
      if (i === 3) {
        // the boss's flag on its castle mound
        ctx.fillStyle = '#1a1030';
        ctx.fillRect(nx + 10, y - 22, 1, 22);
        ctx.fillStyle = done ? '#7dff7a' : '#ff4a4a';
        const wave = Math.floor(this.t * 5) % 2;
        ctx.fillRect(nx + 11, y - 22, 7, 4 + wave);
        ctx.fillRect(nx + 11, y - 18 + wave, 4, 1);
      }
      this.rects.push({ kind: 'node', i, x: nx - 18, y: y - 50, w: 36, h: 70 });
    }
    // Rishi walks along the path to the chosen node
    const target = nodeX(this.index);
    if (this.walkX === null) this.walkX = target;
    const before = this.walkX;
    const dtR = 1 / 60;
    if (Math.abs(target - this.walkX) > 1) this.walkX += Math.sign(target - this.walkX) * Math.min(Math.abs(target - this.walkX), 150 * dtR);
    else this.walkX = target;
    const walking = this.walkX !== before;
    this.walkT = walking ? this.walkT + dtR : 0;
    const fi = Math.min(2.999, Math.max(0, (this.walkX - x0) / step));
    const seg = Math.floor(fi);
    const f = fi - seg;
    const ry = seg >= 3 ? nodeY(3) : nodeY(seg) + (nodeY(seg + 1) - nodeY(seg)) * f - Math.sin(f * Math.PI) * 10;
    const frame = walking ? ['run1', 'run2', 'run3', 'run2'][Math.floor(this.walkT * 10) % 4] : 'idle';
    const bob = walking ? 0 : Math.floor(this.t * 3) % 2;
    this.g.art.rishi.draw(ctx, frame, walking && target < before, Math.round(this.walkX), Math.round(ry) - 7 - bob);

    // info panel: the level's name, best time and coins
    const id = this.levelId;
    const pw = Math.min(W - 20, 300);
    const ph = 40;
    const px = Math.round(W / 2 - pw / 2);
    const py = H - ph - Math.max(6, safe.bottom + 4);
    panel(ctx, px, py, pw, ph);
    const unlocked = isUnlocked(this.g.profile, id);
    const built = isLevelBuilt(id);
    const data = built ? getLevel(id) : null;
    const title = data ? `${id}  ${data.name.toUpperCase()}` : `LEVEL ${id}`;
    let line2 = '';
    let line3 = '';
    if (!unlocked) line2 = 'LOCKED - CLEAR THE LEVEL BEFORE IT';
    else if (!built) line2 = 'COMING SOON - BEING BUILT!';
    else {
      const rec = this.g.profile.completedLevels[id];
      line2 = rec ? `BEST ${formatTime(rec.bestTime)}   COINS ${rec.bestCoins}/${levelCoinTotal(id)}` : 'NOT CLEARED YET';
      const boss = data.entities.find((e) => e.type === 'boss');
      line3 = boss && BOSS_KINDS[boss.kind] ? `BOSS: ${BOSS_KINDS[boss.kind].name}` : this.g.touch.enabled ? 'TAP TO PLAY' : 'PRESS JUMP TO PLAY';
    }
    drawText(ctx, title, px + pw / 2, py + 6, { align: 'center', color: '#ffe14a' });
    drawText(ctx, line2, px + pw / 2, py + 17, { align: 'center', color: '#ffffff' });
    if (line3) drawText(ctx, line3, px + pw / 2, py + 28, { align: 'center', color: line3.startsWith('BOSS') ? '#ff9c9c' : '#bfe6ff' });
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
