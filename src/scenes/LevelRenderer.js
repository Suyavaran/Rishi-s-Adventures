import { TILE } from '../engine/constants.js';
import { T, TILE_DEFS } from '../engine/Tiles.js';
import { LAYER_W } from '../gfx/Backgrounds.js';
import { drawText, wrapText } from '../gfx/Font.js';
import { groundMasks } from '../gfx/TileArt.js';
import { panel } from '../ui/Menu.js';

const lerp = (a, b, t) => a + (b - a) * t;
const STAR_COLOURS = ['#ff4a6a', '#ff9c3f', '#ffe14a', '#6cd24c', '#4aa8ff', '#a07aff'];

/** Draws a LevelState: parallax background, terrain, entities. */
/** Water tint by depth below the surface (0..10): deeper water is darker. */
const WATER_FILLS = Array.from({ length: 11 }, (_, d) => `rgba(${30 - d * 2},${120 - d * 6},${225 - d * 6},${(0.34 + d * 0.035).toFixed(3)})`);

const NO_SHAPE = { dw: 0, dh: 0, breathe: 0 };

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

  /** Bonus rooms: a dark cavern backdrop with twinkling crystals. */
  drawCaveBackground(ctx, view, camX, time) {
    const bands = ['#120c2c', '#160f36', '#1a1240', '#1e154a'];
    const bh = Math.ceil(view.h / bands.length);
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * bh, view.w, bh + 1);
    });
    for (let i = 0; i < 40; i++) {
      const span = view.w + 40;
      const x = ((Math.round(i * 61 - camX * 0.3) % span) + span) % span - 20;
      const y = (i * 37) % view.h;
      const on = Math.floor(time * 3 + i) % 5 !== 0;
      ctx.fillStyle = i % 3 === 0 ? '#c8b6ff' : '#7a5cff';
      if (on) ctx.fillRect(x, y, 1, 1);
      if (i % 7 === 0) ctx.fillRect(x - 1, y, 3, 1);
    }
  }

  /** Sky + parallax layers. Shared with the title screen. */
  drawBackground(ctx, view, camX, camY, horizonWorldY, time, room) {
    if (room && room.bg === 'cave') {
      this.drawCaveBackground(ctx, view, camX, time);
      return;
    }
    const bg = this.art.background;
    const bands = bg.skyBands;
    const bandH = Math.ceil(view.h / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bandH, view.w, bandH + 1);
    }
    if (bg.sun) {
      const k = bg.sun.big ? 1.6 : 1;
      const sunX = Math.round(view.w * 0.82 - camX * 0.02);
      const r = (n) => Math.round(n * k);
      ctx.fillStyle = bg.sun.color;
      ctx.fillRect(sunX - r(9), 16, r(18), r(18));
      ctx.fillRect(sunX - r(11), 16 + r(2), r(22), r(14));
      ctx.fillRect(sunX - r(7), 16 - r(2), r(14), r(22));
      ctx.fillStyle = bg.sun.core;
      ctx.fillRect(sunX - r(7), 16 + r(2), r(14), r(14));
    }
    if (bg.twinkle) this.drawTwinkles(ctx, view, camX, time);
    if (bg.bubbles) this.drawBubbles(ctx, view, camX, time);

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
      ctx.fillStyle = bg.ground || '#2c8c44';
      ctx.fillRect(0, lowest, view.w, view.h - lowest);
    }
  }

  /** Little bubbles drifting up through the underwater backdrop. */
  drawBubbles(ctx, view, camX, time) {
    ctx.fillStyle = 'rgba(200,235,255,0.6)';
    for (let i = 0; i < 24; i++) {
      const x = Math.round((((i * 71.3 - camX * 0.2 + Math.sin(time * 1.5 + i) * 3) % view.w) + view.w) % view.w);
      const y = Math.round(view.h - ((time * (14 + (i % 5) * 4) + i * 37) % (view.h + 10)));
      const r = 1 + (i % 3 === 0 ? 1 : 0);
      ctx.fillRect(x, y, r, r);
    }
  }

  drawTwinkles(ctx, view, camX, time) {
    for (let i = 0; i < 40; i++) {
      const x = Math.round((((i * 97.3 - camX * 0.05) % view.w) + view.w) % view.w);
      const y = Math.round((i * 53.7) % (view.h * 0.7));
      if (Math.floor(time * 2 + i) % 4 === 0) continue;
      ctx.fillStyle = i % 3 ? '#7a5cff' : '#9ff7e0';
      ctx.fillRect(x, y, 1, 1);
    }
  }

  /** Weather / ambience in front of the background (snow, embers, fireflies). */
  drawAmbience(ctx, view, camX, camY, time, level) {
    const bg = this.art.background;
    const wind = level && level.windAt ? level.windAt(level.time) : 0;
    if (bg.snowfall || wind) {
      ctx.fillStyle = '#ffffff';
      const drift = wind ? wind * 2.2 : -12;
      const flakes = (wind ? 70 : 40) >> (this.low ? 1 : 0);
      for (let i = 0; i < flakes; i++) {
        const sp = 18 + (i % 5) * 7;
        const x = Math.round((((i * 61.7 + time * drift - camX * 0.6) % view.w) + view.w) % view.w);
        const y = Math.round((((i * 37.3 + time * sp - camY * 0.6) % view.h) + view.h) % view.h);
        ctx.fillRect(x, y, wind && i % 2 ? 3 : 1, 1);
      }
    }
    if (bg.embers) {
      for (let i = 0; i < (this.low ? 15 : 30); i++) {
        const x = Math.round((((i * 71.3 + Math.sin(time + i) * 8 - camX * 0.5) % view.w) + view.w) % view.w);
        const y = Math.round((((i * 43.1 - time * (14 + (i % 4) * 6)) % view.h) + view.h) % view.h);
        ctx.fillStyle = i % 3 ? '#ff8a3a' : '#ffd84a';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (bg.fireflies) {
      for (let i = 0; i < 16; i++) {
        if (Math.floor(time * 1.5 + i * 0.7) % 3 === 0) continue;
        const x = Math.round((((i * 113.7 + Math.sin(time * 0.7 + i) * 20 - camX * 0.7) % view.w) + view.w) % view.w);
        const y = Math.round(view.h * 0.3 + ((i * 29) % (view.h * 0.5)) + Math.cos(time + i) * 6);
        ctx.fillStyle = '#e8ff8a';
        ctx.fillRect(x, y, 2, 1);
      }
    }
  }

  /** Translucent water over the water layer, with an animated surface. */
  drawWater(ctx, view, level, camX, camY) {
    const map = level.map;
    if (!map.hasWater) return;
    const tx0 = Math.max(0, Math.floor(camX / TILE));
    const tx1 = Math.min(map.width - 1, Math.floor((camX + view.w) / TILE));
    const ty0 = Math.max(0, Math.floor(camY / TILE));
    const ty1 = Math.min(map.height - 1, Math.floor((camY + view.h) / TILE));
    const t = this.time;
    for (let tx = tx0; tx <= tx1; tx++) {
      // depth below the nearest open-air surface above (through rock arches)
      let top = ty0;
      while (top > 0 && (map.waterAt(tx, top - 1) || map.isSolid(tx, top - 1))) top--;
      for (let ty = ty0; ty <= ty1; ty++) {
        const v = map.waterAt(tx, ty);
        if (!v) {
          if (!map.isSolid(tx, ty)) top = ty + 1;
          continue;
        }
        if (map.isSolid(tx, ty)) continue;
        const x = tx * TILE - camX;
        const y = ty * TILE - camY;
        const surface = !map.waterAt(tx, ty - 1) && !map.isSolid(tx, ty - 1);
        const depth = Math.min(10, ty - top);
        const fill = WATER_FILLS[depth];
        ctx.fillStyle = fill;
        if (surface && this.low) {
          // low effects: a flat surface line instead of the moving waves
          ctx.fillRect(x, y + 2, TILE, TILE - 2);
          ctx.fillStyle = 'rgba(200,240,255,0.7)';
          ctx.fillRect(x, y + 2, TILE, 1);
        } else if (surface) {
          for (let i = 0; i < TILE; i += 2) {
            const w = Math.round(2 + Math.sin((tx * TILE + i) * 0.35 + t * 3) * 1.5);
            ctx.fillRect(x + i, y + w, 2, TILE - w);
            ctx.fillStyle = 'rgba(200,240,255,0.7)';
            ctx.fillRect(x + i, y + w, 2, 1);
            ctx.fillStyle = fill;
          }
        } else ctx.fillRect(x, y, TILE, TILE);
        // current streaks
        if (v >= 2) {
          ctx.fillStyle = 'rgba(220,245,255,0.45)';
          const dir = v === 2 ? -1 : v === 3 ? 1 : 0;
          const ph = ((t * 40 * (dir || 1) + tx * 7) % TILE + TILE) % TILE;
          if (dir) ctx.fillRect(x + Math.round(ph), y + ((tx * 5 + ty * 3) % 12) + 2, 4, 1);
          else ctx.fillRect(x + ((tx * 5) % 12) + 2, y + Math.round(v === 4 ? TILE - ph : ph), 1, 4);
        }
      }
    }
  }

  drawTrap(ctx, view, t, camX, camY, alpha) {
    const spr = this.art.sprites.trap;
    switch (t.kind) {
      case 'spinner': {
        if (Math.abs(t.px - camX - view.w / 2) > view.w) return;
        const balls = t.balls();
        // chain links between the balls
        ctx.fillStyle = '#5a5e68';
        for (let i = 0; i < balls.length; i++) {
          const [bx, by] = balls[i];
          const [ax, ay] = i ? balls[i - 1] : [t.px, t.py];
          ctx.fillRect(Math.round((ax + bx) / 2 - camX) - 1, Math.round((ay + by) / 2 - camY) - 1, 2, 2);
        }
        const img = spr.ball[Math.floor(this.time * 8) % 2];
        for (const [bx, by] of balls) ctx.drawImage(img, Math.round(bx - img.width / 2 - camX), Math.round(by - img.height / 2 - camY));
        break;
      }
      case 'crusher': {
        const x = Math.round(lerp(t.prevX, t.x, alpha) - camX + (t.mode === 'shake' ? (Math.floor(t.modeT * 30) % 2 ? 1 : -1) : 0));
        const y = Math.round(lerp(t.prevY, t.y, alpha) - camY);
        if (x > view.w || x + t.w < 0) return;
        const img = spr.crusher[t.mode === 'fall' || t.mode === 'shake' ? 1 : 0];
        ctx.drawImage(img, x, y, t.w, t.h);
        break;
      }
      case 'flamejet': {
        const st = t.jetState;
        const r = t.flameRect();
        if (r.x - camX > view.w || r.x + r.w - camX < 0) return;
        if (st === 'warn') {
          ctx.fillStyle = Math.floor(this.time * 20) % 2 ? '#ffd84a' : '#ff6a1c';
          const ny = t.dir < 0 ? t.ty * TILE - 3 : (t.ty + 1) * TILE + 1;
          ctx.fillRect(Math.round(r.x + 3 - camX), Math.round(ny - camY), r.w - 6, 2);
        } else if (st === 'on') {
          const f = spr.flame[Math.floor(this.time * 12) % 2];
          for (let k = 0; k < t.length; k++) {
            const yy = t.dir < 0 ? t.ty * TILE - (k + 1) * TILE : (t.ty + 1 + k) * TILE;
            ctx.drawImage(f, Math.round(t.tx * TILE - camX), Math.round(yy - camY));
          }
        }
        break;
      }
      case 'lavabubble': {
        if (!t.up) return;
        const img = spr.bubble[t.vy < 0 ? 0 : 1];
        ctx.drawImage(img, Math.round(t.x + t.w / 2 - img.width / 2 - camX), Math.round(t.y + t.h / 2 - img.height / 2 - camY));
        break;
      }
      default:
        break;
    }
  }

  drawBoss(ctx, b, camX, camY, alpha) {
    const set = this.art.sprites[b.kind];
    if (!set) return;
    const t = b.t;
    let pose = 'walk0';
    let dx = 0;
    switch (b.state) {
      case 'sleep':
        pose = 'walk0';
        break;
      case 'intro':
        pose = 'windup';
        dx = Math.floor(t * 30) % 2 ? 1 : -1;
        break;
      case 'walk':
        pose = Math.floor(t * 6) % 2 ? 'walk1' : 'walk0';
        break;
      case 'windup':
        pose = 'windup';
        dx = Math.floor(t * 24) % 2 ? 1 : -1;
        break;
      case 'charge':
        pose = Math.floor(t * 14) % 2 ? 'charge1' : 'charge0';
        break;
      case 'stunned':
        pose = 'stun';
        break;
      case 'crouch':
        pose = 'crouch';
        break;
      case 'leap':
      case 'hop':
      case 'erupt':
        pose = 'leap';
        break;
      case 'shoot':
      case 'dig':
        pose = 'windup';
        if (b.state === 'dig') dx = Math.floor(t * 30) % 2 ? 1 : -1;
        break;
      case 'hover':
      case 'swoop':
      case 'rise':
      case 'perch':
        pose = Math.floor(t * (b.state === 'swoop' ? 14 : 8)) % 2 ? 'charge1' : 'charge0';
        if (b.state === 'perch' && b.onGround) pose = 'walk0';
        break;
      case 'tired':
        pose = 'stun';
        break;
      case 'burrowed': {
        // a moving hump of sand / earth
        const bx = Math.round(lerp(b.prevX, b.x, alpha) + b.w / 2 - camX);
        const by = Math.round(b.floorY - camY);
        ctx.fillStyle = '#c89a56';
        ctx.fillRect(bx - 10, by - 4, 20, 4);
        ctx.fillRect(bx - 6, by - 7, 12, 3);
        ctx.fillStyle = '#f4d896';
        for (let i = 0; i < 4; i++) ctx.fillRect(bx - 12 + ((Math.floor(t * 20) + i * 7) % 24), by - 9 - ((i * 3 + Math.floor(t * 30)) % 6), 2, 2);
        return;
      }
      default:
        pose = 'hurt';
    }
    // flicker while hurt
    if (b.state === 'hurt' && Math.floor(t * 20) % 2) return;
    const img = set[pose][b.dir > 0 ? 'right' : 'left'];
    const x = lerp(b.prevX, b.x, alpha) + b.w / 2 - camX;
    const y = lerp(b.prevY, b.y, alpha) + b.h - camY;
    if (b.state === 'defeated') {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - img.height / 2));
      ctx.scale(1, -1);
      ctx.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2));
      ctx.restore();
      return;
    }
    ctx.drawImage(img, Math.round(x - img.width / 2 + dx), Math.round(y - img.height + 1));
    if (b.guarded && Math.floor(t * 10) % 2) {
      // warning glint: don't stomp now
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x - 1), Math.round(y - img.height - 4), 3, 3);
    }
    if (b.state === 'sleep') {
      // snoring
      const k = Math.floor(t * 1.5) % 3;
      for (let i = 0; i <= k; i++) drawText(ctx, 'Z', Math.round(x - 8 + i * 7), Math.round(y - img.height - 6 - i * 7), { color: '#ffffff', outline: '#1a1030' });
    } else if (b.state === 'stunned' || b.state === 'tired') {
      // dizzy stars circling the head
      const hx = x + (b.dir > 0 ? 14 : -14);
      const hy = y - img.height + 4;
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        const sx = Math.round(hx + Math.cos(a) * 10);
        const sy = Math.round(hy + Math.sin(a) * 3);
        ctx.fillStyle = i % 2 ? '#ffe14a' : '#ffffff';
        ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillRect(sx, sy - 1, 1, 3);
      }
    }
  }

  drawRishi(ctx, level, camX, camY, alpha, realTime, calm = false) {
    const p = level.player;
    const art = this.art;
    // after a hit Rishi blinks; with FLASHING: LESS he is see-through instead
    const hurtGhost = p.invulnT > 0 && !p.dead;
    const blink = hurtGhost && !calm && Math.floor(p.invulnT * 15) % 2 === 0;
    const px = Math.round(lerp(p.prevX, p.x, alpha) + p.w / 2 - camX);
    const py = Math.round(lerp(p.prevY, p.y, alpha) + p.h - camY);
    const { frame, flip } = p.animationFrame();

    // speed shoes: fading after-images
    // (a ring of 12 reused slots, oldest first)
    if (!this.trail) {
      this.trail = [];
      for (let i = 0; i < 12; i++) this.trail.push({ x: 0, y: 0, frame: 'idle', flip: false });
      this.trailN = 0;
      this.trailHead = 0;
    }
    if (p.speedT > 0 && Math.abs(p.vx) > 60 && !p.dead) {
      const slot = this.trail[this.trailHead];
      slot.x = px + camX;
      slot.y = py + camY;
      slot.frame = frame;
      slot.flip = flip;
      this.trailHead = (this.trailHead + 1) % 12;
      this.trailN = Math.min(12, this.trailN + 1);
    } else this.trailN = 0;
    for (let i = 0; i < this.trailN - 2; i += 4) {
      const g = this.trail[(this.trailHead - this.trailN + i + 12) % 12];
      ctx.globalAlpha = 0.18 + i * 0.02;
      art.rishi.draw(ctx, g.frame, g.flip, Math.round(g.x - camX), Math.round(g.y - camY), { white: true });
    }
    ctx.globalAlpha = 1;

    if (blink) return;
    let a = 1;
    const w = level.warp;
    if (w) a = w.phase === 'in' ? Math.max(0, 1 - w.t / 0.45) : Math.min(1, w.t / 0.35);
    if (calm && hurtGhost) a *= 0.55;
    if (a <= 0) return;
    if (a < 1) ctx.globalAlpha = a;

    const shape = p.dead ? NO_SHAPE : p.bodyShape();
    // golden cape behind his shoulders (the glide frame already has it)
    if (p.power === 'cape' && frame !== 'glide' && !p.dead) {
      const still = p.onGround && Math.abs(p.vx) < 20;
      const cf = still ? 0 : 1 + (Math.floor(realTime * 8) % 2);
      const facingRight = !flip;
      const img = art.sprites.capeOverlay[cf][facingRight ? 'left' : 'right'];
      const off = cf === 0 ? 17 : 15;
      const cx = facingRight ? px - off : px + off - img.width;
      ctx.drawImage(img, cx, py - 28 - Math.round((shape.dh * 28) / 42) + (frame === 'idle' ? shape.breathe : 0));
    }
    let glow = null;
    if (p.starT > 0) glow = STAR_COLOURS[Math.floor(realTime * (calm ? 3 : 16)) % STAR_COLOURS.length];
    else if (p.power === 'growth') glow = '#7dff7a';
    else if (p.power === 'spark') glow = Math.floor(realTime * 6) % 2 ? '#ff9c3f' : '#ff7a3a';
    else if (p.power === 'cape') glow = '#ffd84a';
    const o = this._drawOpts || (this._drawOpts = {});
    o.glow = glow;
    o.dw = shape.dw;
    o.dh = shape.dh;
    o.breathe = frame === 'idle' ? shape.breathe : 0;
    art.rishi.draw(ctx, frame, flip, px, py, o);
    ctx.globalAlpha = 1;
  }

  render(ctx, view, level, cam, alpha, opts = {}) {
    this.time = level.time;
    this.low = !!opts.low;
    const map = level.map;
    const camX = cam.x;
    const camY = cam.y;
    const horizon = (map.height - 2) * TILE;
    const room = level.roomAt(level.player.cx);
    this.drawBackground(ctx, view, camX, camY, horizon, opts.realTime || 0, room);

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
        if (id === T.EMPTY) continue;
        const def = TILE_DEFS[id];
        if (def.hidden) continue;
        let src;
        let alpha = 1;
        switch (id) {
          case T.GROUND:
            src = ts.ground(this.masks[idx], this.variants[idx]);
            break;
          case T.FAKE_WALL:
            src = ts.ground(this.masks[idx], this.variants[idx]);
            // see-through while Rishi is inside this secret passage
            if (level.secretRegion && level.secretRegion[idx] === level.activeSecret) alpha = 0.4;
            break;
          case T.PLATFORM: {
            const l = map.get(tx - 1, ty) !== T.PLATFORM;
            const r = map.get(tx + 1, ty) !== T.PLATFORM;
            src = ts.platform(l, r);
            break;
          }
          case T.CANOPY: {
            const l = map.get(tx - 1, ty) !== T.CANOPY;
            const r = map.get(tx + 1, ty) !== T.CANOPY;
            src = ts.canopy(l, r);
            break;
          }
          case T.GATE_OPEN:
            continue; // raised out of sight until the fight starts
          case T.QUICKSAND:
            src = ts.quicksand(map.get(tx, ty - 1) !== T.QUICKSAND, Math.floor(this.time * 3));
            break;
          case T.LAVA:
            src = ts.lava(map.get(tx, ty - 1) !== T.LAVA, Math.floor(this.time * 5) + tx);
            break;
          case T.VINE:
            src = ts.vine(ty);
            break;
          case T.BOUNCE: {
            const squash = level.player.onGround === false && level.player.vy < -300 && Math.abs(level.player.cx - (tx * TILE + 8)) < 24 && level.player.bottom > ty * TILE - 40;
            src = ts.bounce(map.get(tx - 1, ty) !== T.BOUNCE, map.get(tx + 1, ty) !== T.BOUNCE);
            if (squash) {
              ctx.drawImage(tsc, src[0], src[1], TILE, TILE, tx * TILE - camX, ty * TILE - camY + 2, TILE, TILE - 2);
              continue;
            }
            break;
          }
          case T.CLOUD:
            src = ts.cloud(map.get(tx - 1, ty) !== T.CLOUD, map.get(tx + 1, ty) !== T.CLOUD);
            break;
          case T.COIN: {
            // a coin set into a secret wall is drawn in front of wall-coloured
            // ground (a hint), not over a hole showing the sky
            const k = map.get(tx - 1, ty) === T.FAKE_WALL ? idx - 1 : map.get(tx + 1, ty) === T.FAKE_WALL ? idx + 1 : map.get(tx, ty - 1) === T.FAKE_WALL ? idx - map.width : -1;
            if (k >= 0) {
              const see = level.secretRegion && level.secretRegion[k] === level.activeSecret;
              const g = ts.ground(15, this.variants[idx]);
              if (see) ctx.globalAlpha = 0.4;
              ctx.drawImage(tsc, g[0], g[1], TILE, TILE, tx * TILE - camX, ty * TILE - camY, TILE, TILE);
              ctx.globalAlpha = 1;
            }
            src = ts.coin((anim + tx) % 4);
            break;
          }
          default:
            // every "?"-style block (coin, heart, power-ups...) is a gem
            src = def.contents && def.solid ? ts.gem(Math.floor(this.time * 4) % 4) : ts[id];
        }
        if (!src) continue;
        const bump = map.bumps.size ? map.bumpOffset(tx, ty) : 0;
        if (alpha !== 1) ctx.globalAlpha = alpha;
        ctx.drawImage(tsc, src[0], src[1], TILE, TILE, tx * TILE - camX, ty * TILE - camY + bump, TILE, TILE);
        if (alpha !== 1) ctx.globalAlpha = 1;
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

    // ---- portals (Star Gates)
    const spr = art.sprites;
    for (const po of level.portals || []) {
      const img = spr.portal[Math.floor(this.time * 10) % spr.portal.length];
      const x = Math.round(po.x + po.w / 2 - img.width / 2 - camX);
      if (x > view.w || x + img.width < 0) continue;
      ctx.drawImage(img, x, Math.round(po.y + po.h - img.height - camY));
    }
    // ---- springs
    for (const sp of level.springs || []) {
      const img = spr.spring[sp.squashT > 0 ? 1 : 0];
      ctx.drawImage(img, Math.round(sp.x - camX), Math.round(sp.y + sp.h - img.height - camY));
    }
    // ---- moving / falling platforms
    for (const pl of level.platforms || []) {
      if (pl.state === 'gone') continue;
      const set = pl.path === 'fall' ? spr.lift.fall : spr.lift.move;
      const x = Math.round(lerp(pl.prevX, pl.x, alpha) - camX + pl.shake);
      const y = Math.round(lerp(pl.prevY, pl.y, alpha) - camY);
      if (x > view.w || x + pl.w < 0) continue;
      for (let i = 0; i < pl.tilesW; i++) {
        const part = pl.tilesW === 1 ? 'm' : i === 0 ? 'l' : i === pl.tilesW - 1 ? 'r' : 'm';
        ctx.drawImage(set[part], x + i * TILE, y);
      }
    }

    // ---- traps
    for (const t of level.traps || []) this.drawTrap(ctx, view, t, camX, camY, alpha);

    // ---- items
    for (const it of level.items) {
      if (it.collected) continue;
      let img = art.sprites[it.kind];
      if (it.kind === 'spark') img = spr.sparkFrames[Math.floor(this.time * 6) % 2];
      else if (it.kind === 'star') img = spr.starFrames[Math.floor(this.time * 8) % 2];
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
      const set = (art.skin && art.skin[e.kind]) || art.sprites[e.kind];
      let img;
      let dx = 0;
      const side = e.dir > 0 ? 'right' : 'left';
      if (e.kind === 'moundmole' && (e.mode === 'buried' || e.mode === 'emerging')) {
        const m = spr.mound[e.mode === 'emerging' ? Math.floor(e.t * 20) % 2 : 0];
        ctx.drawImage(m, sx - Math.floor(m.width / 2), sy - m.height + 1);
        continue;
      }
      if (e.state === 'squashed' && e.kind === 'grumbug') img = art.sprites.grumbugSquashed[side];
      else if (e.kind === 'boingo') img = set[e.onGround ? 0 : 1][side];
      else if (e.kind === 'shellback' && e.mode === 'shell') {
        img = spr.shell[0];
        if (e.modeT < 1.5) dx = Math.floor(e.t * 24) % 2 ? 1 : -1; // about to wake up
      } else if (e.kind === 'shellback' && e.mode === 'roll') img = spr.shell[Math.floor(e.t * 20) % 4];
      else if (e.kind === 'nutling') img = set[e.windup > 0 ? 1 : 0][side];
      else if (e.kind === 'emberknight') img = (e.mode === 'bare' ? spr.emberknightBare : set)[Math.floor(e.t * 6) % 2][side];
      else if (e.kind === 'crystalbat' && e.mode === 'hang') img = spr.crystalbatHang;
      else if (e.kind === 'stalactite') {
        img = set;
        if (e.shaking) dx = Math.floor(e.t * 30) % 2 ? 1 : -1;
        ctx.drawImage(img, sx - Math.floor(img.width / 2) + dx, Math.round(y - camY));
        continue;
      }
      else img = set[Math.floor(e.t * (e.kind === 'buzzwing' ? 12 : 6)) % 2][side];
      if (e.state === 'defeated' || (e.state === 'squashed' && e.kind !== 'grumbug')) {
        ctx.save();
        ctx.translate(sx, sy - img.height / 2);
        ctx.scale(1, -1);
        ctx.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2));
        ctx.restore();
      } else if (e.kind === 'boingo' && !e.onGround && e.vy < -60) {
        // a hopping boingo stretches as it takes off
        const w = img.width - 2;
        const h = img.height + 2;
        ctx.drawImage(img, sx - Math.floor(w / 2) + dx, sy - h + 1, w, h);
      } else {
        ctx.drawImage(img, sx - Math.floor(img.width / 2) + dx, sy - img.height + 1);
      }
    }

    // ---- boss
    if (level.boss && level.boss.state !== 'gone') this.drawBoss(ctx, level.boss, camX, camY, alpha);

    // ---- projectiles
    for (const pr of level.projectiles || []) {
      if (!pr.alive) continue;
      const frames = spr.projectile[pr.kind];
      const img = frames[Math.floor(pr.t * 16) % frames.length];
      const x = lerp(pr.prevX, pr.x, alpha) + pr.w / 2;
      const y = lerp(pr.prevY, pr.y, alpha) + pr.h / 2;
      ctx.drawImage(img, Math.round(x - img.width / 2 - camX), Math.round(y - img.height / 2 - camY));
    }

    // ---- Rishi
    this.drawRishi(ctx, level, camX, camY, alpha, opts.realTime || 0, !!opts.calm);
    this.drawWater(ctx, view, level, camX, camY);
    this.drawAmbience(ctx, view, camX, camY, opts.realTime || 0, level);

    // ---- sign speech bubbles
    const p = level.player;
    for (const s of level.signs) {
      const sxw = s.tx * TILE + TILE / 2;
      if (Math.abs(p.cx - sxw) > 40 || p.dead) continue;
      // wrapped once per sign, not every frame
      const lines = s._lines || (s._lines = wrapText(s.text, 120));
      const w = s._lineW || (s._lineW = Math.max(...lines.map((l) => l.length * 6)) + 10);
      const h = lines.length * 9 + 8;
      const bx = Math.round(Math.min(Math.max(sxw - w / 2 - camX, 4), view.w - w - 4));
      // sit above the sign AND above Rishi's head so it never hides him
      const headY = lerp(p.prevY, p.y, alpha) + p.h - 46;
      const by = Math.max(22, Math.round(Math.min((s.ty + 1) * TILE - 22, headY) - h - camY));
      panel(ctx, bx, by, w, h, '#fff8e8', '#1a1030');
      lines.forEach((l, i) => drawText(ctx, l, bx + w / 2, by + 5 + i * 9, { align: 'center', color: '#1e2a6e' }));
    }
  }
}
