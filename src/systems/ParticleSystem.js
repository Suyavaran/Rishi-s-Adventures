import { drawText } from '../gfx/Font.js';

/**
 * Pooled particle effects (no allocations during play).
 * Kinds: dust, debris, sparkle, coin, text, poof, star.
 */
const POOL = 256;

export class ParticleSystem {
  constructor() {
    this.pool = [];
    for (let i = 0; i < POOL; i++) {
      this.pool.push({ alive: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 0, color: '', size: 1, text: '', frame: 0 });
    }
  }

  spawn(kind, x, y, vx = 0, vy = 0, life = 0.5, extra) {
    for (const p of this.pool) {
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
    for (let i = 0; i < 2; i++) this.spawn('dust', x + (Math.random() - 0.5) * 6, y - 1, -dir * 15 + (Math.random() - 0.5) * 20, -10 - Math.random() * 15, 0.3, { size: 2, color: '#f4efe4' });
  }
  landing(x, y) {
    this.spawn('dust', x - 5, y - 1, -30, -8, 0.25, { size: 2, color: '#f4efe4' });
    this.spawn('dust', x + 5, y - 1, 30, -8, 0.25, { size: 2, color: '#f4efe4' });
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
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'text') p.vy *= 0.94;
      p.frame += dt;
    }
  }

  render(ctx, camX, camY, art) {
    for (const p of this.pool) {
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
        default:
          break;
      }
    }
  }
}
