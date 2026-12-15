import { TILE } from '../engine/constants.js';
import { T } from '../engine/Tiles.js';
import { LAYER_W } from '../gfx/Backgrounds.js';
import { drawText, wrapText } from '../gfx/Font.js';
import { groundMasks } from '../gfx/TileArt.js';
import { panel } from '../ui/Menu.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Draws a LevelState: parallax background, terrain, entities. */
export class LevelRenderer {
  constructor(art) {
    this.art = art;
    this.masks = null;
    this.map = null;
    this.time = 0;
  }

  setLevel(level) {
    this.map = level.map;
    this.masks = groundMasks(level.map);
    // stable per-tile variant
    this.variants = new Uint8Array(level.map.width * level.map.height);
    for (let i = 0; i < this.variants.length; i++) this.variants[i] = (i * 2654435761) >>> 30;
  }

  /** Sky + parallax layers. Shared with the title screen. */
  drawBackground(ctx, view, camX, camY, horizonWorldY, time) {
    const bg = this.art.background;
    const bands = bg.skyBands;
    const bandH = Math.ceil(view.h / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bandH, view.w, bandH + 1);
    }
    // sun
    ctx.fillStyle = '#fff6c0';
    const sunX = Math.round(view.w * 0.82 - camX * 0.02);
    ctx.beginPath();
    ctx.fillRect(sunX - 9, 16, 18, 18);
    ctx.fillRect(sunX - 11, 18, 22, 14);
    ctx.fillRect(sunX - 7, 14, 14, 22);
    ctx.fillStyle = '#ffe680';
    ctx.fillRect(sunX - 7, 18, 14, 14);

    let lowest = 0;
    for (const layer of bg.layers) {
      const yP = layer.yParallax;
      const base = (horizonWorldY - camY) * yP + view.h * 0.9 * (1 - yP);
      const y = Math.round(base + layer.offsetFromHorizon);
      const w = layer.canvas.width;
      let x = -Math.round((camX * layer.parallax + time * layer.drift) % w);
      if (x > 0) x -= w;
      for (; x < view.w; x += w) ctx.drawImage(layer.canvas, x, y);
      lowest = Math.max(lowest, y + layer.canvas.height);
    }
    if (lowest < view.h) {
      ctx.fillStyle = '#2c8c44';
      ctx.fillRect(0, lowest, view.w, view.h - lowest);
    }
  }

  render(ctx, view, level, cam, alpha, opts = {}) {
    this.time = level.time;
    const map = level.map;
    const camX = cam.x;
    const camY = cam.y;
    const horizon = (map.height - 2) * TILE;
    this.drawBackground(ctx, view, camX, camY, horizon, opts.realTime || 0);

    const art = this.art;
    // ---- decorations behind terrain
    for (const d of level.decos) {
      const img = art.sprites.deco[d.kind];
      if (!img) continue;
      const x = Math.round(d.tx * TILE + TILE / 2 - img.width / 2 - camX);
      const y = Math.round((d.ty + 1) * TILE - img.height - camY);
      if (x > view.w || x + img.width < 0) continue;
      ctx.drawImage(img, x, y);
    }

    // ---- tiles
    const tx0 = Math.max(0, Math.floor(camX / TILE));
    const tx1 = Math.min(map.width - 1, Math.floor((camX + view.w) / TILE));
    const ty0 = Math.max(0, Math.floor(camY / TILE));
    const ty1 = Math.min(map.height - 1, Math.floor((camY + view.h) / TILE));
    const ts = art.tiles;
    const tsc = ts.canvas;
    const anim = Math.floor(this.time * 6);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const idx = ty * map.width + tx;
        const id = map.data[idx];
        if (id === T.EMPTY || id === T.HIDDEN_COIN || id === T.HIDDEN_LIFE) continue;
        let src;
        switch (id) {
          case T.GROUND:
            src = ts.ground(this.masks[idx], this.variants[idx]);
            break;
          case T.GEM_COIN:
          case T.GEM_HEART:
          case T.GEM_LIFE:
          case T.GEM_MULTI:
            src = ts.gem(Math.floor(this.time * 4) % 4);
            break;
          case T.PLATFORM: {
            const l = map.get(tx - 1, ty) !== T.PLATFORM;
            const r = map.get(tx + 1, ty) !== T.PLATFORM;
            src = ts.platform(l, r);
            break;
          }
          case T.COIN:
            src = ts.coin((anim + tx) % 4);
            break;
          default:
            src = ts[id];
        }
        if (!src) continue;
        const bump = map.bumps.size ? map.bumpOffset(tx, ty) : 0;
        ctx.drawImage(tsc, src[0], src[1], TILE, TILE, tx * TILE - camX, ty * TILE - camY + bump, TILE, TILE);
      }
    }

    // ---- signs
    for (const s of level.signs) {
      const img = art.sprites.sign;
      ctx.drawImage(img, Math.round(s.tx * TILE + TILE / 2 - img.width / 2 - camX), Math.round((s.ty + 1) * TILE - img.height - camY));
    }
    // ---- checkpoints
    for (const cp of level.checkpoints) {
      const img = cp.active ? art.sprites.checkpoint.on[Math.floor(this.time * 4) % 2] : art.sprites.checkpoint.off;
      ctx.drawImage(img, Math.round(cp.x + TILE / 2 - 4 - camX), Math.round(cp.y + cp.h - img.height - camY));
    }
    // ---- goal
    if (level.goal) {
      const g = level.goal;
      const img = art.sprites.goal[Math.floor(this.time * 3) % 2];
      ctx.drawImage(img, Math.round(g.x + TILE - img.width / 2 - camX), Math.round(g.y + g.h - img.height - camY));
    }

    // ---- items
    for (const it of level.items) {
      if (it.collected) continue;
      const img = art.sprites[it.kind];
      const x = lerp(it.prevX, it.x, alpha);
      const y = lerp(it.prevY, it.y, alpha);
      ctx.drawImage(img, Math.round(x + it.w / 2 - img.width / 2 - camX), Math.round(y + it.h - img.height - camY));
    }
    // ---- enemies
    for (const e of level.enemies) {
      if (e.state === 'gone') continue;
      const x = lerp(e.prevX, e.x, alpha);
      const y = lerp(e.prevY, e.y, alpha);
      const sx = Math.round(x + e.w / 2 - camX);
      const sy = Math.round(y + e.h - camY);
      if (sx < -32 || sx > view.w + 32) continue;
      const set = art.sprites[e.kind];
      let img;
      const side = e.dir > 0 ? 'right' : 'left';
      if (e.state === 'squashed' && e.kind === 'grumbug') img = art.sprites.grumbugSquashed[side];
      else if (e.kind === 'boingo') img = set[e.onGround ? 0 : 1][side];
      else img = set[Math.floor(e.t * (e.kind === 'buzzwing' ? 12 : 6)) % 2][side];
      if (e.state === 'defeated' || (e.state === 'squashed' && e.kind !== 'grumbug')) {
        ctx.save();
        ctx.translate(sx, sy - img.height / 2);
        ctx.scale(1, -1);
        ctx.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2));
        ctx.restore();
      } else {
        ctx.drawImage(img, sx - Math.floor(img.width / 2), sy - img.height + 1);
      }
    }

    // ---- Rishi
    const p = level.player;
    const blink = p.invulnT > 0 && !p.dead && Math.floor(p.invulnT * 15) % 2 === 0;
    if (!blink) {
      const px = lerp(p.prevX, p.x, alpha) + p.w / 2;
      const py = lerp(p.prevY, p.y, alpha) + p.h;
      const { frame, flip } = p.animationFrame();
      art.rishi.draw(ctx, frame, flip, Math.round(px - camX), Math.round(py - camY));
    }

    // ---- sign speech bubbles
    for (const s of level.signs) {
      const sxw = s.tx * TILE + TILE / 2;
      if (Math.abs(p.cx - sxw) > 40 || p.dead) continue;
      const lines = wrapText(s.text, 120);
      const w = Math.max(...lines.map((l) => l.length * 6)) + 10;
      const h = lines.length * 9 + 8;
      const bx = Math.round(Math.min(Math.max(sxw - w / 2 - camX, 4), view.w - w - 4));
      const by = Math.round((s.ty + 1) * TILE - 22 - h - camY);
      panel(ctx, bx, by, w, h, '#fff8e8', '#1a1030');
      lines.forEach((l, i) => drawText(ctx, l, bx + w / 2, by + 5 + i * 9, { align: 'center', color: '#1e2a6e' }));
    }
  }
}
