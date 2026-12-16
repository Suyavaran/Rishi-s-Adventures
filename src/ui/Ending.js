import { WORLDS, LEVEL_ORDER } from '../systems/LevelManager.js';
import { BOSS_KINDS } from '../entities/Boss.js';
import { drawText } from '../gfx/Font.js';
import { panel } from './Menu.js';

/** The bosses of each world, in order (names come from the boss data). */
const WORLD_BOSSES = ['thornhorn', 'geodon', 'kheprax', 'pinchwell', 'hootshade', 'frostfang', 'stormbeak', 'magmaw'];

const FIREWORK_COLORS = ['#ffe14a', '#ff7ab0', '#7dff7a', '#7ad8ff', '#ffffff', '#ffa04a'];

/**
 * The ending, shown after King Magmaw is beaten for the first time (and
 * again from the world map's last level if the player replays it).
 * Fireworks over the fortress, Rishi's victory pose, the eight worlds and
 * their bosses scroll past, then the player's totals and THE END.
 * JUMP / ENTER / tap: back to the world map (only once the roll is done,
 * so a held button from the boss fight does not skip it).
 */
export class EndingScene {
  enter(game) {
    this.g = game;
    this.t = 0;
    this.sparks = [];
    this.nextBurst = 0.3;
    game.audio.playMusic('ending');
    game.touch.show(false);
    game.touch.showPause(false);
    if (game.art.useTheme) game.art.useTheme('meadow');
    const prof = game.profile || { completedLevels: {}, score: 0 };
    const done = LEVEL_ORDER.filter((id) => prof.completedLevels[id]);
    this.stats = {
      levels: done.length,
      coins: done.reduce((n, id) => n + (prof.completedLevels[id].bestCoins || 0), 0),
      time: done.reduce((n, id) => n + (prof.completedLevels[id].bestTime || 0), 0),
      score: prof.score || 0,
    };
    if (game.profile) {
      game.profile.gameComplete = true;
      game.saveProfile();
    }
  }

  /** Seconds until the whole roll has been shown. */
  get rollTime() {
    return 4 + WORLDS.length * 1.1 + 3;
  }

  frame(dt) {
    this.t += dt;
    this.updateFireworks(dt);
    const input = this.g.input;
    const taps = input.takeTaps();
    const go = input.pressed('confirm') || input.pressed('back') || taps.length > 0;
    if (go) {
      if (this.t < this.rollTime) this.t = this.rollTime; // first press: show everything
      else this.g.go('worldmap', {});
    }
  }

  update() {}

  updateFireworks(dt) {
    const view = this.g.renderer;
    this.nextBurst -= dt;
    if (this.nextBurst <= 0) {
      this.nextBurst = 0.5 + Math.random() * 0.7;
      const cx = 30 + Math.random() * (view.w - 60);
      const cy = 20 + Math.random() * view.h * 0.35;
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const sp = 40 + Math.random() * 30;
        this.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2 + Math.random() * 0.4, color });
      }
      if (this.t > 0.2) this.g.audio.play('coin');
    }
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 40 * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  render(ctx) {
    const view = this.g.renderer;
    const W = view.w;
    const H = view.h;
    // night sky
    const bands = ['#0c0a26', '#141036', '#1c1646', '#261c56', '#322266'];
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, Math.floor((i * H) / bands.length), W, Math.ceil(H / bands.length) + 1);
    });
    for (let i = 0; i < 60; i++) {
      if (Math.floor(this.t * 2 + i) % 5 === 0) continue;
      ctx.fillStyle = i % 4 ? '#c8c8ff' : '#ffe9a0';
      ctx.fillRect((i * 97) % W, (i * 53) % Math.floor(H * 0.7), 1, 1);
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 1.5);
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }
    ctx.globalAlpha = 1;
    // a hill and Rishi celebrating on top of it
    ctx.fillStyle = '#1d3a2a';
    ctx.beginPath();
    ctx.ellipse(W / 2, H + 18, W * 0.42, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.round(Math.abs(Math.sin(this.t * 3)) * 4);
    const frame = this.g.art.rishi.has('victory') ? 'victory' : 'idle';
    this.g.art.rishi.draw(ctx, frame, false, Math.round(W / 2), H - 34 - bob);

    const t = this.t;
    const top = Math.max(view.safe.top, 4) + 6;
    const fadeIn = (start) => Math.max(0, Math.min(1, (t - start) * 2));
    ctx.globalAlpha = fadeIn(0.3);
    drawText(ctx, 'CONGRATULATIONS!', W / 2, top, { align: 'center', scale: 2, color: '#ffe14a', shadow: '#1a1030' });
    drawText(ctx, 'RISHI SAVED ALL EIGHT WORLDS!', W / 2, top + 20, { align: 'center', color: '#ffffff', shadow: '#1a1030' });
    ctx.globalAlpha = 1;

    // the worlds and their bosses, one by one: two columns, name over boss
    const colW = Math.min(200, Math.floor((W - 16) / 2));
    const x0 = Math.round(W / 2 - colW);
    WORLDS.forEach((w, i) => {
      const a = fadeIn(2 + i * 1.1);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      const x = x0 + (i < 4 ? 0 : colW) + 10;
      const y = top + 34 + (i % 4) * 19;
      const boss = BOSS_KINDS[WORLD_BOSSES[i]];
      drawText(ctx, `${w.id} ${w.name.toUpperCase()}`, x, y, { color: '#7dff7a' });
      if (boss) drawText(ctx, `  BEAT ${boss.name}`, x, y + 9, { color: '#ff9ac0' });
    });
    ctx.globalAlpha = 1;

    const tStats = 2 + WORLDS.length * 1.1 + 0.4;
    if (t > tStats) {
      ctx.globalAlpha = fadeIn(tStats);
      const s = this.stats;
      const bw = 210;
      const by = top + 112;
      panel(ctx, Math.round(W / 2 - bw / 2), by, bw, 30, 'rgba(26,16,48,0.75)', '#ffe14a');
      const mins = Math.floor(s.time / 60);
      const secs = Math.floor(s.time % 60);
      drawText(ctx, `LEVELS ${s.levels}/${LEVEL_ORDER.length}   COINS ${s.coins}`, W / 2, by + 6, { align: 'center', color: '#ffffff' });
      drawText(ctx, `TOTAL TIME ${mins}:${String(secs).padStart(2, '0')}   SCORE ${s.score}`, W / 2, by + 17, { align: 'center', color: '#bfe6ff' });
      ctx.globalAlpha = 1;
    }
    if (t > this.rollTime - 2) {
      ctx.globalAlpha = fadeIn(this.rollTime - 2);
      // either side of Rishi, on the hill
      drawText(ctx, 'THE END', W / 2 - 34, H - 52, { align: 'right', scale: 2, color: '#ffe14a', shadow: '#1a1030' });
      drawText(ctx, 'THANKS FOR', W / 2 + 34, H - 54, { color: '#ffffff', shadow: '#1a1030' });
      drawText(ctx, 'PLAYING!', W / 2 + 34, H - 45, { color: '#ffffff', shadow: '#1a1030' });
      ctx.globalAlpha = 1;
    }
    if (t >= this.rollTime && Math.floor(t * 2) % 2 === 0) {
      const hint = this.g.touch.enabled ? 'TAP TO CONTINUE' : 'PRESS JUMP TO CONTINUE';
      drawText(ctx, hint, W / 2, H - 12, { align: 'center', color: '#bfe6ff' });
    }
  }
}
