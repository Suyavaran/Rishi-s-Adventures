import { drawText } from '../gfx/Font.js';

/**
 * Pooled particle effects (no allocations during play).
 * Kinds: dust, debris, sparkle, coin, text, poof, star, drop, bubble,
 * confetti, ring, ember.
 * With `low` set (EFFECTS: LOW, or AUTO on a slow device) every other
 * decorative particle is skipped; score texts and coins always show.
 */
const CONFETTI = ['#ff5a7a', '#ffe14a', '#7dff7a', '#4aa8ff', '#c8b6ff', '#ff9c3f'];
const POOL = 256;

export class ParticleSystem {
  constructor() {
    this.low = false;
    this.skip = 0;
    this.dustColor = '#f4efe4';
    this.pool = [];
    for (let i = 0; i < POOL; i++) {
      this.pool.push({ alive: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 0, color: '', size: 1, text: '', frame: 0, phase: 0 });
    }
  }

  spawn(kind, x, y, vx = 0, vy = 0, life = 0.5, extra) {
    if (this.low && kind !== 'text' && kind !== 'coin' && (this.skip++ & 1)) return null;
    for (let i = 0, pool = this.pool; i < pool.length; i++) {
      const p = pool[i];
      if (p.alive) continue;
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.g = 0;
      p.life = life;
      p.max = life;
      p.color = '#ffffff';
      p.size = 1;
      p.text = '';
      p.frame = 0;
      p.phase = 0;
      if (extra) Object.assign(p, extra);
      return p;
    }
    return null;
  }

  clear() {
    for (const p of this.pool) p.alive = false;
  }

  // ---- presets
  dust(x, y, dir = 0) {
    for (let i = 0; i < 2; i++) this.spawn('dust', x + (Math.random() - 0.5) * 6, y - 1, -dir * 15 + (Math.random() - 0.5) * 20, -10 - Math.random() * 15, 0.3, { size: 2, color: this.dustColor });
  }
  landing(x, y, hard = false) {
    const n = hard ? 3 : 1;
    for (let i = 0; i < n; i++) {
      this.spawn('dust', x - 5 - i * 3, y - 1, -30 - i * 15, -8 - i * 6, 0.25 + i * 0.05, { size: 2, color: this.dustColor });
      this.spawn('dust', x + 5 + i * 3, y - 1, 30 + i * 15, -8 - i * 6, 0.25 + i * 0.05, { size: 2, color: this.dustColor });
    }
  }
  /** Water thrown up when Rishi dives in or jumps out. */
  splash(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 9 - 0.5) * 2.2;
      const sp = 90 + (i % 3) * 40;
      this.spawn('drop', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.6, { g: 700, size: i % 2 ? 2 : 1, color: i % 3 ? '#bfe6ff' : '#ffffff' });
    }
  }
  /** A bubble rising to the surface. */
  bubble(x, y) {
    this.spawn('bubble', x, y, 0, -28 - Math.random() * 12, 1.4 + Math.random() * 0.6, { phase: Math.random() * 6 });
  }
  /** Paper confetti that flutters down (checkpoints, 1UPs). */
  confetti(x, y, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const sp = 120 + Math.random() * 90;
      this.spawn('confetti', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 1.3 + Math.random() * 0.4, { g: 260, color: CONFETTI[i % CONFETTI.length], phase: Math.random() * 6 });
    }
  }
  /** An expanding ring of light (power-ups, secrets). */
  ring(x, y, color = '#ffe14a') {
    this.spawn('ring', x, y, 0, 0, 0.4, { color });
  }
  /** Glowing sparks floating up out of lava. */
  ember(x, y) {
    this.spawn('ember', x, y, (Math.random() - 0.5) * 20, -30 - Math.random() * 40, 0.8 + Math.random() * 0.6, { color: Math.random() < 0.4 ? '#ffd84a' : '#ff7a2a', phase: Math.random() * 6 });
  }
  debris(x, y) {
    for (const [vx, vy] of [[-60, -220], [60, -220], [-40, -140], [40, -140]]) {
      this.spawn('debris', x, y, vx, vy, 1.2, { g: 900, size: 4, color: '#d9773c' });
    }
  }
  coinPop(x, y) {
    this.spawn('coin', x, y, 0, -230, 0.45, { g: 700 });
  }
  sparkle(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      this.spawn('sparkle', x, y, Math.cos(a) * 40, Math.sin(a) * 40, 0.4);
    }
  }
  text(x, y, text, color = '#ffffff') {
    this.spawn('text', x, y, 0, -30, 0.8, { text, color });
  }
  poof(x, y) {
    this.spawn('poof', x, y, 0, 0, 0.3);
    this.sparkle(x, y, 6);
  }
  stars(x, y) {
    const cols = ['#ffe14a', '#ffffff', '#ff9c3f'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.spawn('star', x, y, Math.cos(a) * 70, Math.sin(a) * 70, 0.5, { color: cols[i % 3], size: 2 });
    }
  }

  update(dt) {
    for (let i = 0, pool = this.pool; i < pool.length; i++) {
      const p = pool[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += p.g * dt;
      if (p.kind === 'confetti') {
        // paper: air drag, a slow fall and a side-to-side flutter
        p.vx *= 0.96;
        if (p.vy > 40) p.vy = 40;
        p.x += Math.sin(p.frame * 9 + p.phase) * 20 * dt;
      } else if (p.kind === 'bubble' || p.kind === 'ember') {
        p.x += Math.sin(p.frame * 5 + p.phase) * 12 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'text') p.vy *= 0.94;
      p.frame += dt;
    }
  }

  render(ctx, camX, camY, art) {
    for (let i = 0, pool = this.pool; i < pool.length; i++) {
      const p = pool[i];
      if (!p.alive) continue;
      const x = Math.round(p.x - camX);
      const y = Math.round(p.y - camY);
      const t = 1 - p.life / p.max;
      switch (p.kind) {
        case 'dust':
        case 'star':
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.fillStyle = p.color;
          ctx.fillRect(x, y, p.size, p.size);
          ctx.globalAlpha = 1;
          break;
        case 'debris':
          ctx.fillStyle = '#5a2a12';
          ctx.fillRect(x - 1, y - 1, p.size + 2, p.size + 2);
          ctx.fillStyle = Math.floor(p.frame * 10) % 2 ? '#f5a865' : p.color;
          ctx.fillRect(x, y, p.size, p.size);
          break;
        case 'sparkle':
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.drawImage(art.sprites.sparkle, x - 3, y - 3);
          ctx.globalAlpha = 1;
          break;
        case 'coin': {
          const [sx, sy] = art.tiles.coin(Math.floor(p.frame * 20));
          ctx.drawImage(art.tiles.canvas, sx, sy, 16, 16, x - 8, y - 8, 16, 16);
          break;
        }
        case 'text':
          drawText(ctx, p.text, x, y, { align: 'center', color: p.color, outline: '#1a1030' });
          break;
        case 'poof': {
          ctx.globalAlpha = Math.max(0, 1 - t);
          const s = Math.round(8 + t * 12);
          ctx.drawImage(art.sprites.poof, x - s / 2, y - s / 2, s, s);
          ctx.globalAlpha = 1;
          break;
        }
        case 'drop':
          ctx.fillStyle = p.color;
          ctx.fillRect(x, y, p.size, p.size + 1);
          break;
        case 'bubble':
          ctx.globalAlpha = Math.min(1, p.life * 2);
          ctx.fillStyle = '#d8f4ff';
          ctx.fillRect(x - 1, y - 2, 3, 1);
          ctx.fillRect(x - 1, y + 2, 3, 1);
          ctx.fillRect(x - 2, y - 1, 1, 3);
          ctx.fillRect(x + 2, y - 1, 1, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x - 1, y - 1, 1, 1);
          ctx.globalAlpha = 1;
          break;
        case 'confetti': {
          // a flat square of paper turning over: it flickers between wide and thin
          const wide = Math.floor(p.frame * 12 + p.phase) % 3;
          ctx.globalAlpha = Math.min(1, p.life * 3);
          ctx.fillStyle = p.color;
          ctx.fillRect(x, y, wide === 0 ? 1 : 2, wide === 2 ? 1 : 2);
          ctx.globalAlpha = 1;
          break;
        }
        case 'ring': {
          const r = Math.round(4 + t * 18);
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.fillStyle = p.color;
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 2);
          }
          ctx.globalAlpha = 1;
          break;
        }
        case 'ember':
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2)) * (Math.floor(p.frame * 14 + p.phase) % 3 ? 1 : 0.5);
          ctx.fillStyle = p.color;
          ctx.fillRect(x, y, 1, 1);
          ctx.globalAlpha = 1;
          break;
        default:
          break;
      }
    }
  }
}
