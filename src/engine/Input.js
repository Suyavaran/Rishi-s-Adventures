/**
 * Unified input: keyboard, on-screen touch controls and gamepads all feed the
 * same set of actions.
 *
 * Gameplay reads a controls snapshot once per FIXED physics step through
 * consumeStep(): "pressed" flags are latched until a step consumes them, so a
 * tap is never lost even if a rendered frame runs zero physics steps
 * (e.g. 120Hz displays) and never doubled if it runs several.
 * Menus use pressed(action), latched per rendered frame (endFrame clears).
 */

export const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'spin', 'run', 'fire', 'pause', 'confirm', 'back'];

const KEYMAP = {
  ArrowLeft: ['left'],
  KeyA: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['up'],
  KeyW: ['up'],
  ArrowDown: ['down'],
  KeyS: ['down'],
  Space: ['jump', 'confirm'],
  KeyZ: ['jump', 'confirm'],
  KeyK: ['jump'],
  KeyX: ['spin'],
  KeyL: ['spin'],
  ShiftLeft: ['run'],
  ShiftRight: ['run'],
  KeyC: ['run'],
  KeyJ: ['run'],
  KeyF: ['fire'],
  KeyV: ['fire'],
  Enter: ['confirm', 'pause'],
  Escape: ['pause', 'back'],
  KeyP: ['pause'],
  Backspace: ['back'],
};

// Standard Gamepad mapping
const PAD_BUTTONS = {
  0: ['jump', 'confirm'], // A / Cross
  1: ['spin', 'back'], // B / Circle
  2: ['run'], // X / Square
  3: ['run'], // Y / Triangle
  5: ['fire'], // right shoulder (RB / R1)
  7: ['fire'], // right trigger (RT / R2)
  9: ['pause'], // Start / Options
  8: ['back'], // Select
  12: ['up'],
  13: ['down'],
  14: ['left'],
  15: ['right'],
};

export class Input {
  constructor() {
    this.keys = new Set(); // held physical keys
    this.kbActions = new Map(); // action -> count of held keys
    this.touch = new Set();
    this.pad = new Set();
    this.padPrev = new Set();
    this.stepLatch = new Set();
    this.frameLatch = new Map(); // action -> presses this frame
    this.taps = [];
    this.alwaysRun = false;
    this.lastDevice = 'keyboard';
    this.gamepadConnected = false;
    this._controls = {
      left: false,
      right: false,
      up: false,
      down: false,
      run: false,
      jump: false,
      spin: false,
      jumpPressed: false,
      spinPressed: false,
      runPressed: false,
      firePressed: false,
    };
  }

  attach(target = window) {
    this._onKeyDown = (e) => {
      const acts = KEYMAP[e.code];
      if (!acts) return;
      e.preventDefault();
      if (e.repeat || this.keys.has(e.code)) return;
      this.keys.add(e.code);
      this.lastDevice = 'keyboard';
      for (const a of acts) {
        this.kbActions.set(a, (this.kbActions.get(a) || 0) + 1);
        this.latch(a);
      }
    };
    this._onKeyUp = (e) => {
      const acts = KEYMAP[e.code];
      if (!acts) return;
      e.preventDefault();
      if (!this.keys.delete(e.code)) return;
      for (const a of acts) this.kbActions.set(a, Math.max(0, (this.kbActions.get(a) || 0) - 1));
    };
    this._onBlur = () => this.releaseAll();
    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    target.addEventListener('blur', this._onBlur);
    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', () => (this.gamepadConnected = true));
      window.addEventListener('gamepaddisconnected', () => {
        this.pad.clear();
        this.gamepadConnected = false;
      });
    }
  }

  latch(action) {
    this.stepLatch.add(action);
    this.frameLatch.set(action, (this.frameLatch.get(action) || 0) + 1);
  }

  /** Called by TouchControls. */
  setTouch(action, down) {
    if (down) {
      if (!this.touch.has(action)) {
        this.touch.add(action);
        this.latch(action);
        this.lastDevice = 'touch';
      }
    } else this.touch.delete(action);
  }

  /** Canvas tap at logical coordinates (used by menus). */
  addTap(x, y) {
    this.taps.push({ x, y });
    this.lastDevice = 'touch';
  }

  takeTaps() {
    const t = this.taps;
    this.taps = [];
    return t;
  }

  releaseAll() {
    this.keys.clear();
    this.kbActions.clear();
    this.touch.clear();
    this.pad.clear();
  }

  clearLatches() {
    this.stepLatch.clear();
    this.frameLatch.clear();
    this.taps.length = 0;
  }

  isDown(action) {
    return (this.kbActions.get(action) || 0) > 0 || this.touch.has(action) || this.pad.has(action);
  }

  /** Per-frame "pressed" for menus. */
  pressed(action) {
    return this.frameLatch.has(action);
  }

  /** How many times `action` was pressed this frame (fast menu navigation). */
  pressCount(action) {
    return this.frameLatch.get(action) || 0;
  }

  endFrame() {
    this.frameLatch.clear();
  }

  /** Poll connected gamepads (call once per rendered frame). */
  pollGamepads() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    // getGamepads() builds a new list every call: only poll once a pad has
    // been seen (browsers announce it on its first button press)
    if (!this.padSeen) {
      if (!this._padListen && typeof window !== 'undefined') {
        this._padListen = true;
        window.addEventListener('gamepadconnected', () => (this.padSeen = true));
      }
      return;
    }
    const pads = navigator.getGamepads();
    const now = new Set();
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      gp.buttons.forEach((b, i) => {
        if (b && (b.pressed || b.value > 0.5) && PAD_BUTTONS[i]) for (const a of PAD_BUTTONS[i]) now.add(a);
      });
      const ax = gp.axes[0] || 0;
      const ay = gp.axes[1] || 0;
      if (ax < -0.4) now.add('left');
      if (ax > 0.4) now.add('right');
      if (ay < -0.5) now.add('up');
      if (ay > 0.5) now.add('down');
    }
    for (const a of now) if (!this.padPrev.has(a)) {
      this.latch(a);
      this.lastDevice = 'gamepad';
    }
    this.pad = now;
    this.padPrev = now;
  }

  /** Controls snapshot for ONE physics step; consumes latched presses. */
  consumeStep() {
    const c = this._controls;
    c.left = this.isDown('left');
    c.right = this.isDown('right');
    if (c.left && c.right) c.left = c.right = false;
    c.up = this.isDown('up');
    c.down = this.isDown('down');
    c.run = this.isDown('run') || this.alwaysRun;
    c.jump = this.isDown('jump');
    c.spin = this.isDown('spin');
    c.jumpPressed = this.stepLatch.has('jump');
    c.spinPressed = this.stepLatch.has('spin');
    c.runPressed = this.stepLatch.has('run'); // throws a spark with the spark power
    c.firePressed = this.stepLatch.has('fire'); // the dedicated FIRE button does the same
    this.stepLatch.delete('jump');
    this.stepLatch.delete('spin');
    this.stepLatch.delete('run');
    this.stepLatch.delete('fire');
    return c;
  }

  /** Drop gameplay latches that weren't consumed (e.g. while paused). */
  clearStepLatch() {
    this.stepLatch.clear();
  }
}
