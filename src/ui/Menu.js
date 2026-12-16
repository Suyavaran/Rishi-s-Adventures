import { drawText, textWidth } from '../gfx/Font.js';

/**
 * Canvas menu list used by every menu screen. Works with keyboard, gamepad
 * and touch (tap a row to choose it; tap the left/right side of a value row
 * to change the value).
 *
 * item: { label, onSelect?, onLeft?, onRight?, value?: () => string,
 *         disabled?: () => bool, hint?: string }
 */
export class MenuList {
  constructor(items, opts = {}) {
    this.items = items;
    this.index = opts.index || 0;
    this.scale = opts.scale || 1;
    this.rowH = opts.rowH || 14 * this.scale;
    this.width = opts.width || 160;
    this.onBack = opts.onBack || null;
    // long lists scroll: only `maxRows` rows are shown, around the selection
    this.maxRows = opts.maxRows || 0;
    this.top = 0;
    this.rects = [];
    this.t = 0;
    this.skipDisabled(1);
  }

  isDisabled(i) {
    const it = this.items[i];
    return !it || (it.disabled && it.disabled());
  }

  skipDisabled(dir) {
    for (let n = 0; n < this.items.length && this.isDisabled(this.index); n++) {
      this.index = (this.index + dir + this.items.length) % this.items.length;
    }
  }

  move(dir, audio) {
    const start = this.index;
    do {
      this.index = (this.index + dir + this.items.length) % this.items.length;
    } while (this.isDisabled(this.index) && this.index !== start);
    if (audio && this.index !== start) audio.play('menu');
  }

  activate(i, audio, side = 0) {
    const it = this.items[i];
    if (!it || this.isDisabled(i)) {
      if (audio) audio.play('error');
      return;
    }
    if (side < 0 && it.onLeft) {
      it.onLeft();
      if (audio) audio.play('menu');
    } else if (side > 0 && it.onRight) {
      it.onRight();
      if (audio) audio.play('menu');
    } else if (it.onSelect) {
      if (audio) audio.play('select');
      it.onSelect();
    } else if (it.onRight) {
      it.onRight();
      if (audio) audio.play('menu');
    }
  }

  /** Process input for this frame. `taps` are logical-pixel points. */
  handle(input, audio, taps = []) {
    for (let i = input.pressCount('up'); i > 0; i--) this.move(-1, audio);
    for (let i = input.pressCount('down'); i > 0; i--) this.move(1, audio);
    const it = this.items[this.index];
    if (input.pressed('left') && it && it.onLeft) this.activate(this.index, audio, -1);
    if (input.pressed('right') && it && it.onRight) this.activate(this.index, audio, 1);
    if (input.pressed('confirm')) this.activate(this.index, audio);
    else if (input.pressed('back') && this.onBack) {
      if (audio) audio.play('menu');
      this.onBack();
    }
    for (const tap of taps) {
      const r = this.rects.find((rc) => tap.x >= rc.x && tap.x < rc.x + rc.w && tap.y >= rc.y && tap.y < rc.y + rc.h);
      if (!r) continue;
      this.index = r.i;
      const item = this.items[r.i];
      let side = 0;
      if (item.onLeft || item.onRight) {
        const rel = (tap.x - r.x) / r.w;
        side = rel < 0.4 ? -1 : rel > 0.6 ? 1 : 0;
        if (side === 0 && !item.onSelect) side = 1;
      }
      this.activate(r.i, audio, side);
      break;
    }
  }

  /** Extra height under the list for the selected row's hint, if any row has one. */
  get hintSpace() {
    return this.items.some((it) => it.hint) ? 15 : 0;
  }

  /** Rows on screen (all of them unless the list scrolls). */
  get visibleRows() {
    return this.maxRows && this.items.length > this.maxRows ? this.maxRows : this.items.length;
  }

  render(ctx, x, y, opts = {}) {
    this.t += 1 / 60;
    const s = this.scale;
    const w = this.width;
    this.rects = [];
    const rows = this.visibleRows;
    if (rows < this.items.length) {
      if (this.index < this.top) this.top = this.index;
      if (this.index >= this.top + rows) this.top = this.index - rows + 1;
      this.top = Math.max(0, Math.min(this.items.length - rows, this.top));
      const bob = Math.floor(this.t * 3) % 2;
      if (this.top > 0) arrow(ctx, x + w / 2, y - 5 - bob, -1);
      if (this.top + rows < this.items.length) arrow(ctx, x + w / 2, y + rows * this.rowH + 1 + bob, 1);
    } else this.top = 0;
    this.items.forEach((it, i) => {
      if (i < this.top || i >= this.top + rows) return;
      const ry = y + (i - this.top) * this.rowH;
      const sel = i === this.index;
      const dis = this.isDisabled(i);
      this.rects.push({ i, x, y: ry, w, h: this.rowH });
      if (sel) {
        ctx.fillStyle = opts.selBg || 'rgba(255,210,63,0.92)';
        ctx.fillRect(x, ry + 1, w, this.rowH - 2);
        ctx.fillStyle = '#1a1030';
        ctx.fillRect(x, ry + this.rowH - 2, w, 1);
      }
      const ty = ry + Math.floor((this.rowH - 7 * s) / 2);
      const color = dis ? '#8a8aa8' : sel ? '#1a1030' : opts.color || '#ffffff';
      const shadow = sel || dis ? null : '#1a1030';
      if (it.value) {
        drawText(ctx, it.label, x + 6, ty, { scale: s, color, shadow });
        const v = it.value();
        const vx = x + w - 6;
        drawText(ctx, `< ${v} >`, vx, ty, { scale: s, color, shadow, align: 'right' });
      } else {
        const align = opts.align || 'center';
        const tx = align === 'center' ? x + w / 2 : x + 6;
        drawText(ctx, it.label, tx, ty, { scale: s, color, shadow, align });
      }
      if (sel && !it.value) {
        const bob = Math.floor(this.t * 4) % 2;
        const tw = textWidth(it.label, s);
        const ax = (opts.align || 'center') === 'center' ? x + w / 2 - tw / 2 - 10 * s + bob : x + 1 + bob;
        drawText(ctx, '>', ax, ty, { scale: s, color: '#1a1030' });
      }
    });
    const cur = this.items[this.index];
    if (cur && cur.hint) drawText(ctx, cur.hint, x + w / 2, y + rows * this.rowH + 8, { align: 'center', color: '#bfe6ff' });
    return rows * this.rowH + this.hintSpace;
  }
}

/** Small pixel triangle pointing up (dir -1) or down (dir 1): "more rows". */
function arrow(ctx, cx, y, dir) {
  cx = Math.round(cx);
  y = Math.round(y);
  for (let i = 0; i < 4; i++) {
    const half = dir < 0 ? i : 3 - i;
    ctx.fillStyle = '#1a1030';
    ctx.fillRect(cx - half - 1, y + i, half * 2 + 3, 1);
  }
  for (let i = 0; i < 3; i++) {
    const half = dir < 0 ? i : 2 - i;
    ctx.fillStyle = '#ffe14a';
    ctx.fillRect(cx - half, y + i + (dir < 0 ? 1 : 0), half * 2 + 1, 1);
  }
}

/** Rounded pixel panel with a border. */
export function panel(ctx, x, y, w, h, fill = 'rgba(20,24,72,0.92)', border = '#ffffff') {
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = '#0e0a24';
  ctx.fillRect(x + 1, y - 1, w - 2, h + 2);
  ctx.fillRect(x - 1, y + 1, w + 2, h - 2);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = border;
  ctx.fillRect(x + 1, y, w - 2, 1);
  ctx.fillRect(x + 1, y + h - 1, w - 2, 1);
  ctx.fillRect(x, y + 1, 1, h - 2);
  ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
}
