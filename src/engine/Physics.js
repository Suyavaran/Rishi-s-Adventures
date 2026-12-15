// Small, allocation-free physics helpers shared by Rishi and enemies.

/** Move `value` toward `target` by at most `delta`. */
export function approach(value, target, delta) {
  if (value < target) return Math.min(value + delta, target);
  if (value > target) return Math.max(value - delta, target);
  return target;
}

export function sign(v) {
  return v > 0 ? 1 : v < 0 ? -1 : 0;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Apply gravity with terminal velocity. */
export function applyGravity(body, gravity, maxFall, dt) {
  body.vy = Math.min(body.vy + gravity * dt, maxFall);
}

/** Axis-aligned bounding-box overlap test (strict: touching edges do not overlap). */
export function aabbOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Peak height of a jump launched at `v0` (negative = up) under constant
 * gravity `g`. Used by tests and level design tools.
 */
export function jumpApex(v0, g) {
  return (v0 * v0) / (2 * g);
}
