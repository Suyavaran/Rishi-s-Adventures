/**
 * On-screen controls for iPhone (HTML overlay, Pointer Events).
 *
 * - Full multitouch: each finger is tracked by pointerId; any number of
 *   buttons can be held at once (e.g. RIGHT + RUN + JUMP).
 * - Fingers can slide between buttons (pointer capture + re-hit-testing).
 * - The whole left zone is the d-pad: left half = LEFT, right half = RIGHT.
 * - Right-side buttons have generous, overlapping hit circles, so a thumb
 *   resting between RUN and JUMP presses both (run-jumping with one thumb).
 * - pointercancel / lostpointercapture release buttons (iOS interruptions).
 */
const RIGHT_BUTTONS = ['jump', 'spin', 'run'];
const RIGHT_WITH_FIRE = ['jump', 'spin', 'run', 'fire'];
const ALL_BUTTONS = ['left', 'right', 'jump', 'spin', 'run', 'fire'];

export class TouchControls {
  constructor(root, input, pauseButton) {
    this.root = root;
    this.input = input;
    this.pauseButton = pauseButton;
    this.pointers = new Map();
    this.active = new Set();
    this.visible = false;
    this.enabled = TouchControls.isTouchDevice();
    this.onPause = null;
    this.fireShown = false; // the FIRE button is shown only with the spark power
    this.buttons = {};
    root.querySelectorAll('.tc-btn').forEach((b) => (this.buttons[b.dataset.action] = b));
  }

  static isTouchDevice() {
    return (
      (typeof window !== 'undefined' && 'ontouchstart' in window) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches)
    );
  }

  attach() {
    for (const zone of this.root.querySelectorAll('.tc-zone')) {
      zone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.enabled = true;
        try {
          zone.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        this.pointers.set(e.pointerId, { zone: zone.dataset.zone, x: e.clientX, y: e.clientY });
        this.refresh();
      });
      zone.addEventListener('pointermove', (e) => {
        const p = this.pointers.get(e.pointerId);
        if (!p) return;
        e.preventDefault();
        p.x = e.clientX;
        p.y = e.clientY;
        this.refresh();
      });
      const end = (e) => {
        if (this.pointers.delete(e.pointerId)) this.refresh();
      };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
      zone.addEventListener('lostpointercapture', end);
      zone.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    if (this.pauseButton) {
      this.pauseButton.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.onPause) this.onPause();
      });
    }
  }

  hitTest(p) {
    const hits = [];
    if (p.zone === 'dpad') {
      const l = this.buttons.left.getBoundingClientRect();
      const r = this.buttons.right.getBoundingClientRect();
      const mid = (l.right + r.left) / 2;
      hits.push(p.x < mid ? 'left' : 'right');
      return hits;
    }
    let nearest = null;
    let nearestD = Infinity;
    for (const a of this.fireShown ? RIGHT_WITH_FIRE : RIGHT_BUTTONS) {
      const rc = this.buttons[a].getBoundingClientRect();
      const cx = rc.left + rc.width / 2;
      const cy = rc.top + rc.height / 2;
      const r = rc.width / 2;
      const d = Math.hypot(p.x - cx, p.y - cy) / r;
      if (d < 1.18) hits.push(a);
      if (d < nearestD) {
        nearestD = d;
        nearest = a;
      }
    }
    if (!hits.length && nearestD < 1.9) hits.push(nearest);
    return hits;
  }

  refresh() {
    const now = new Set();
    for (const p of this.pointers.values()) for (const a of this.hitTest(p)) now.add(a);
    for (const a of ALL_BUTTONS) {
      if (!this.buttons[a]) continue;
      const on = now.has(a);
      this.input.setTouch(a, on);
      if (on !== this.active.has(a)) this.buttons[a].classList.toggle('active', on);
    }
    this.active = now;
  }

  releaseAll() {
    this.pointers.clear();
    this.refresh();
  }

  /** Show controls during gameplay on touch devices only. */
  show(visible) {
    const v = visible && this.enabled;
    if (v === this.visible) return;
    this.visible = v;
    this.root.classList.toggle('hidden', !v);
    this.root.setAttribute('aria-hidden', String(!v));
    if (!v) this.releaseAll();
  }

  /** Show or hide the FIRE button (only while Rishi can throw sparks). */
  setFire(on) {
    on = !!on;
    if (on === this.fireShown || !this.buttons.fire) return;
    this.fireShown = on;
    this.buttons.fire.classList.toggle('tc-off', !on);
    this.refresh();
  }

  showPause(visible) {
    if (this.pauseButton) this.pauseButton.classList.toggle('hidden', !(visible && this.enabled));
  }

  applySettings(s) {
    this.root.style.setProperty('--tc-scale', String(s.controlSize));
    this.root.style.setProperty('--tc-opacity', String(s.controlOpacity));
    if (this.pauseButton) this.pauseButton.style.setProperty('--tc-opacity', String(s.controlOpacity));
  }
}
