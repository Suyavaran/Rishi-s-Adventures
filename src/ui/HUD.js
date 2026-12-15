import { drawText } from '../gfx/Font.js';
import { makeCanvas } from '../gfx/PixelArt.js';
import { PLAYER_PHYSICS } from '../engine/constants.js';

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Heads-up display: lives, hearts, coins, score, time. Safe-area aware. */
export class HUD {
  constructor(art) {
    this.art = art;
    // small Rishi face icon cropped from the idle frame of the atlas
    const sp = art.rishi;
    const f = sp.meta.frames.idle;
    const op = f.opaque;
    const face = makeCanvas(16, 15);
    const g = face.getContext('2d');
    const cx = op[0] + Math.floor((op[2] - op[0]) / 2);
    g.drawImage(sp.image, f.x + cx - 8, f.y + op[1], 16, 15, 0, 0, 16, 15);
    this.face = face;
  }

  render(ctx, view, level, safe, reserveRight) {
    const st = level.stats;
    const p = level.player;
    const L = Math.max(4, safe.left + 2);
    const T = Math.max(3, safe.top + 2);
    const R = view.w - Math.max(4, safe.right + 2) - (reserveRight || 0);

    // lives
    ctx.drawImage(this.face, L, T);
    drawText(ctx, `x${String(st.lives).padStart(2, '0')}`, L + 17, T + 5, { color: '#ffffff', outline: '#1a1030' });
    // hearts
    for (let i = 0; i < p.maxHearts; i++) {
      const full = i < p.hearts;
      const hx = L + 44 + i * 12;
      if (full) ctx.drawImage(this.art.sprites.heart, hx, T + 3);
      else {
        ctx.globalAlpha = 0.35;
        ctx.drawImage(this.art.sprites.heart, hx, T + 3);
        ctx.globalAlpha = 1;
      }
    }
    // power form + timed boosts (star / speed) with a draining bar
    let ix = L + 44 + p.maxHearts * 12 + 3;
    const icon = (img, frac) => {
      ctx.drawImage(img, ix, T + 1, 12, Math.round((img.height * 12) / img.width));
      if (frac !== undefined) {
        ctx.fillStyle = '#1a1030';
        ctx.fillRect(ix, T + 14, 12, 2);
        ctx.fillStyle = frac > 0.25 || Math.floor(level.time * 8) % 2 ? '#ffe14a' : '#ff5a7a';
        ctx.fillRect(ix, T + 14, Math.max(1, Math.round(12 * frac)), 2);
      }
      ix += 14;
    };
    if (p.power) icon(this.art.sprites[p.power]);
    if (p.starT > 0) icon(this.art.sprites.star, p.starT / PLAYER_PHYSICS.starTime);
    if (p.speedT > 0) icon(this.art.sprites.speed, p.speedT / PLAYER_PHYSICS.speedTime);

    // coins
    const cx = Math.round(view.w / 2) - 18;
    const [sx, sy] = this.art.tiles.coin(Math.floor(level.time * 8) % 4);
    ctx.drawImage(this.art.tiles.canvas, sx, sy, 16, 16, cx, T + 1, 16, 16);
    drawText(ctx, `x${String(st.coins).padStart(2, '0')}`, cx + 16, T + 5, { color: '#ffe14a', outline: '#1a1030' });
    // score + time
    drawText(ctx, String(st.score).padStart(7, '0'), R, T + 1, { align: 'right', color: '#ffffff', outline: '#1a1030' });
    drawText(ctx, `TIME ${formatTime(level.time)}`, R, T + 11, { align: 'right', color: '#bfe6ff', outline: '#1a1030' });

    // boss health: name + one segment per hit, sparks fill the current one
    const b = level.boss;
    if (b && level.bossFight === 'active' && b.state !== 'gone') {
      const segW = 26;
      const bw = b.maxHp * segW + (b.maxHp - 1) * 2;
      const bx = Math.round(view.w / 2 - bw / 2);
      const by = T + 22;
      drawText(ctx, b.name, view.w / 2, by, { align: 'center', color: '#ff9ac0', outline: '#1a1030' });
      for (let i = 0; i < b.maxHp; i++) {
        const x = bx + i * (segW + 2);
        ctx.fillStyle = '#1a1030';
        ctx.fillRect(x - 1, by + 9, segW + 2, 6);
        ctx.fillStyle = '#4a2a4a';
        ctx.fillRect(x, by + 10, segW, 4);
        let frac = 0;
        if (i < b.hp - 1) frac = 1;
        else if (i === b.hp - 1) frac = 1 - b.sparkHits / b.cfg.sparksPerHit;
        if (frac > 0) {
          ctx.fillStyle = b.state === 'hurt' && Math.floor(level.time * 12) % 2 ? '#ffffff' : '#ff4a8a';
          ctx.fillRect(x, by + 10, Math.max(1, Math.round(segW * frac)), 4);
          ctx.fillStyle = '#ffb0d0';
          ctx.fillRect(x, by + 10, Math.max(1, Math.round(segW * frac)), 1);
        }
      }
    }
  }
}
