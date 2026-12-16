/**
 * Canvas setup and pixel-perfect scaling.
 *
 * The game renders at a low "logical" resolution (SNES-like, ~224-256px tall)
 * and the canvas element is scaled up by an INTEGER number of device pixels,
 * so every game pixel is an identical square (nearest-neighbour, no blur).
 * The logical width adapts to the screen's aspect ratio (wide iPhones see more
 * of the level horizontally instead of stretched pixels).
 */
export const MIN_LOGICAL_H = 216;
export const MAX_LOGICAL_H = 270;
export const MAX_LOGICAL_W = 560;
export const MIN_LOGICAL_W = 256;

export function computeLayout(cssW, cssH, dpr) {
  const devW = Math.round(cssW * dpr);
  const devH = Math.round(cssH * dpr);
  let k = Math.max(1, Math.floor(devH / MIN_LOGICAL_H));
  let h = Math.floor(devH / k);
  if (h > MAX_LOGICAL_H) h = MAX_LOGICAL_H;
  let w = Math.floor(devW / k);
  if (w > MAX_LOGICAL_W) w = MAX_LOGICAL_W;
  if (w < MIN_LOGICAL_W) {
    // very narrow (portrait): shrink the scale so 256px fit
    k = Math.max(1, Math.floor(devW / MIN_LOGICAL_W));
    w = Math.min(MAX_LOGICAL_W, Math.floor(devW / k));
    h = Math.min(MAX_LOGICAL_H, Math.floor(devH / k));
  }
  // Integer scaling keeps every pixel identical. If it would leave a big
  // border (low-DPR desktop windows), fit with a fractional scale instead;
  // on iPhones (DPR 2-3) the integer path normally fills the screen.
  let s = k;
  if ((w * k) / devW < 0.92 && (h * k) / devH < 0.92) s = Math.min(devW / w, devH / h);
  const cssCanvasW = (w * s) / dpr;
  const cssCanvasH = (h * s) / dpr;
  // centre, snapped to whole device pixels
  const left = Math.floor((devW - w * s) / 2) / dpr;
  const top = Math.floor((devH - h * s) / 2) / dpr;
  return { w, h, scale: s, integer: s === k, dpr, cssCanvasW, cssCanvasH, left, top };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.w = canvas.width;
    this.h = canvas.height;
    this.layout = null;
    this.safe = { left: 0, right: 0, top: 0, bottom: 0 };
    this.listeners = new Set();
    this.probe = document.getElementById('safe-area-probe');
    this._resize = () => this.resize();
  }

  attach() {
    window.addEventListener('resize', this._resize);
    window.addEventListener('orientationchange', () => {
      this.resize();
      setTimeout(this._resize, 150);
      setTimeout(this._resize, 500);
    });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this._resize);
    // devicePixelRatio changes (moving windows between displays, zoom)
    const watchDpr = () => {
      const mq = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      const onChange = () => {
        this.resize();
        watchDpr();
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange, { once: true });
    };
    watchDpr();
    this.resize();
  }

  onResize(fn) {
    this.listeners.add(fn);
  }

  resize() {
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const L = computeLayout(cssW, cssH, dpr);
    this.layout = L;
    if (this.canvas.width !== L.w || this.canvas.height !== L.h) {
      this.canvas.width = L.w;
      this.canvas.height = L.h;
    }
    this.w = L.w;
    this.h = L.h;
    const s = this.canvas.style;
    s.width = `${L.cssCanvasW}px`;
    s.height = `${L.cssCanvasH}px`;
    s.left = `${L.left}px`;
    s.top = `${L.top}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.updateSafeArea();
    for (const fn of this.listeners) fn(L);
  }

  /** Safe-area insets (notch, Dynamic Island, home indicator) in logical px. */
  updateSafeArea() {
    const L = this.layout;
    let st = { top: 0, right: 0, bottom: 0, left: 0 };
    if (this.probe) {
      const cs = getComputedStyle(this.probe);
      st = {
        top: parseFloat(cs.paddingTop) || 0,
        right: parseFloat(cs.paddingRight) || 0,
        bottom: parseFloat(cs.paddingBottom) || 0,
        left: parseFloat(cs.paddingLeft) || 0,
      };
    }
    const toLogical = (cssPx, offsetCss) => Math.max(0, Math.ceil(((cssPx - offsetCss) * L.dpr) / L.scale));
    const rightGap = window.innerWidth - L.left - L.cssCanvasW;
    const bottomGap = window.innerHeight - L.top - L.cssCanvasH;
    this.safe = {
      left: toLogical(st.left, L.left),
      right: toLogical(st.right, rightGap),
      top: toLogical(st.top, L.top),
      bottom: toLogical(st.bottom, bottomGap),
    };
  }

  /** Convert a client (CSS) point to logical canvas coordinates. */
  toLogical(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * this.w,
      y: ((clientY - r.top) / r.height) * this.h,
    };
  }
}
