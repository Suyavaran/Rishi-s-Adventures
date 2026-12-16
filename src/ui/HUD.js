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

  /**
   * Little reactions when a number changes: the coin icon hops, a new life
   * flashes green, a lost heart shakes and fades, a won heart pops, and the
   * score counts up instead of jumping.
   */
  animate(level) {
    const st = level.stats;
    const p = level.player;
    const a = this.anim || (this.anim = { level: null, time: 0, coins: 0, lives: 0, hearts: 0, score: 0, shown: 0, coinT: 0, livesT: 0, lostT: 0, lostI: -1, gainT: 0, gainI: -1 });
    if (a.level !== level) {
      // a new level (or a respawn): start from the current numbers
      Object.assign(a, { level, time: level.time, coins: st.coins, lives: st.lives, hearts: p.hearts, score: st.score, shown: st.score, coinT: 0, livesT: 0, lostT: 0, gainT: 0 });
    }
    const dt = Math.max(0, Math.min(0.1, level.time - a.time));
    a.time = level.time;
    a.coinT = Math.max(0, a.coinT - dt);
    a.livesT = Math.max(0, a.livesT - dt);
    a.lostT = Math.max(0, a.lostT - dt);
    a.gainT = Math.max(0, a.gainT - dt);
    if (st.coins !== a.coins) a.coinT = 0.18;
    if (st.lives > a.lives) a.livesT = 1;
    if (p.hearts < a.hearts) {
      a.lostT = 0.7;
      a.lostI = p.hearts;
    } else if (p.hearts > a.hearts) {
      a.gainT = 0.35;
      a.gainI = p.hearts - 1;
    }
    a.coins = st.coins;
    a.lives = st.lives;
    a.hearts = p.hearts;
    a.score = st.score;
    if (a.shown < st.score) a.shown = Math.min(st.score, a.shown + Math.max(10, Math.ceil((st.score - a.shown) * 0.15)));
    else a.shown = st.score;
    return a;
  }

  render(ctx, view, level, safe, reserveRight) {
    const st = level.stats;
    const p = level.player;
    const an = this.animate(level);
    const L = Math.max(4, safe.left + 2);
    const T = Math.max(3, safe.top + 2);
    const R = view.w - Math.max(4, safe.right + 2) - (reserveRight || 0);

    // lives
    ctx.drawImage(this.face, L, T);
    const livesUp = an.livesT > 0 && Math.floor(an.livesT * 10) % 2 === 0;
    drawText(ctx, `x${String(st.lives).padStart(2, '0')}`, L + 17, T + 5 - (an.livesT > 0.8 ? 1 : 0), { color: livesUp ? '#7dff7a' : '#ffffff', outline: '#1a1030' });
    // hearts
    for (let i = 0; i < p.maxHearts; i++) {
      const full = i < p.hearts;
      const hx = L + 44 + i * 12;
      const heart = this.art.sprites.heart;
      if (i === an.lostI && an.lostT > 0) {
        // the heart just lost: shakes and flickers out
        const sh = Math.floor(an.lostT * 30) % 2 ? 1 : -1;
        ctx.globalAlpha = Math.floor(an.lostT * 12) % 2 ? 0.9 : 0.35;
        ctx.drawImage(heart, hx + sh, T + 3);
        ctx.globalAlpha = 1;
      } else if (full && i === an.gainI && an.gainT > 0) {
        ctx.drawImage(heart, hx - 1, T + 2, heart.width + 2, heart.height + 2);
      } else if (full) ctx.drawImage(heart, hx, T + 3);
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
    const hop = an.coinT > 0 ? 2 : 0;
    ctx.drawImage(this.art.tiles.canvas, sx, sy, 16, 16, cx, T + 1 - hop, 16, 16);
    drawText(ctx, `x${String(st.coins).padStart(2, '0')}`, cx + 16, T + 5, { color: an.coinT > 0 ? '#ffffff' : '#ffe14a', outline: '#1a1030' });
    // score (counts up) + time
    drawText(ctx, String(an.shown).padStart(7, '0'), R, T + 1, { align: 'right', color: an.shown < st.score ? '#ffe14a' : '#ffffff', outline: '#1a1030' });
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
