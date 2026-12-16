import { TILE } from './constants.js';
import { slopeSurface } from './Tiles.js';

const EPS = 0.0001;
const CORNER_CORRECTION = 5; // px Rishi is nudged around ceiling corners
const STEP_UP = 8; // px a grounded body may step up (slope crests, platform edges)

/**
 * Tile collision for an axis-aligned body {x, y, w, h, vx, vy}.
 * Movement is resolved one axis at a time (X then Y). Per-step speed never
 * exceeds 7.5px (450px/s at 60Hz) so a 16px tile can never be tunnelled.
 *
 * Slopes: the floor under a body standing on a slope is found with a single
 * sensor at the centre of its feet, so a body can stand half over a slope and
 * half over the ground beside it without catching on tile corners. Grounded
 * bodies follow slopes downhill instead of launching off them.
 *
 * Moving platforms (opts.platforms: [{x, y, w, prevY}]) are one-way: they are
 * landed on from above only.
 *
 * After moveBody() the body carries collision flags:
 *   onGround, hitWall (-1/0/1), hitCeiling, ceilingTile {tx, ty} | null,
 *   slope (surface gradient dy/dx while standing on a slope, else 0),
 *   riding (the platform stood on, or null), justLanded
 */
export function moveBody(body, map, dt, opts = {}) {
  body.hitWall = 0;
  body.hitCeiling = false;
  body.ceilingTile = null;
  const wasOnGround = !!body.onGround;
  body.onGround = false;
  body.slope = 0;
  body.riding = null;

  const dx = body.vx * dt;
  const dy = body.vy * dt;
  moveX(body, map, dx, wasOnGround ? STEP_UP : 0);
  const snap = wasOnGround && body.vy >= 0 && !opts.noSnap ? Math.abs(dx) + 4 : 0;
  moveY(body, map, dy, opts, snap);

  if (!body.onGround && body.vy >= 0 && opts.platforms) landOnPlatforms(body, opts.platforms, dy, snap);

  // Stay grounded when standing still on a surface.
  if (!body.onGround && body.vy >= 0 && probeGround(body, map, opts)) {
    body.onGround = true;
  }
  body.justLanded = body.onGround && !wasOnGround;
  return body;
}

/** Can a grounded body step up onto the solid tile in row `ty`? */
function steppable(body, map, ty, ty1, bottom, stepUp) {
  return stepUp > 0 && ty === ty1 && bottom - ty * TILE <= stepUp && !rectHitsSolid(map, body.x, ty * TILE - body.h, body.w, body.h);
}

/**
 * Horizontal sweep. `stepUp` > 0 lets a grounded body walk into a solid tile
 * whose top is at most that far above its feet (the Y pass then lifts it).
 */
export function moveX(body, map, dx, stepUp = 0) {
  if (dx === 0) return;
  body.x += dx;
  const ty0 = Math.floor(body.y / TILE);
  const ty1 = Math.floor((body.y + body.h - EPS) / TILE);
  const bottom = body.y + body.h;
  if (dx > 0) {
    const tx = Math.floor((body.x + body.w - EPS) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      if (map.isSolid(tx, ty) && !steppable(body, map, ty, ty1, bottom, stepUp)) {
        body.x = tx * TILE - body.w;
        body.vx = 0;
        body.hitWall = 1;
        return;
      }
    }
  } else {
    const tx = Math.floor(body.x / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      if (map.isSolid(tx, ty) && !steppable(body, map, ty, ty1, bottom, stepUp)) {
        body.x = (tx + 1) * TILE;
        body.vx = 0;
        body.hitWall = -1;
        return;
      }
    }
  }
}

/** Slope tile under the foot sensor, as {sy, grad} or null. */
const SLOPE_HIT = { sy: 0, grad: 0 };

function slopeUnderFeet(body, map, snap) {
  const fx = body.x + body.w / 2;
  const bottom = body.y + body.h;
  const tx = Math.floor(fx / TILE);
  const rb = Math.floor((bottom - EPS) / TILE);
  // Row above (walking up into the next slope tile), own row, row below
  // (walking down onto the next slope tile).
  for (let ty = rb - 1; ty <= rb + 1; ty++) {
    const d = map.def(tx, ty);
    if (!d.slope) continue;
    const sy = slopeSurface(d, tx, ty, fx, TILE);
    const grad = (d.slope[1] - d.slope[0]) / TILE;
    // Inside the slope's solid part: always push out (nothing can be under a
    // slope - the tile beneath it is ground). Above it: snap down if close.
    if ((bottom >= sy && bottom - sy <= TILE + STEP_UP) || (bottom < sy && snap > 0 && sy - bottom <= snap)) {
      SLOPE_HIT.sy = sy; // one shared result object: callers read it at once
      SLOPE_HIT.grad = grad;
      return SLOPE_HIT;
    }
  }
  return null;
}

export function moveY(body, map, dy, opts = {}, snap = 0) {
  const prevY = body.y;
  body.y += dy;

  if (dy >= 0) {
    const s = slopeUnderFeet(body, map, snap);
    if (s) {
      body.y = s.sy - body.h;
      body.vy = 0;
      body.onGround = true;
      body.slope = s.grad;
      return;
    }
    if (dy === 0 && snap === 0) return;
    const bottom = body.y + body.h;
    const prevBottom = prevY + body.h;
    const tx0 = Math.floor(body.x / TILE);
    const tx1 = Math.floor((body.x + body.w - EPS) / TILE);
    const ty = Math.floor((bottom - EPS) / TILE);
    const top = ty * TILE;
    for (let tx = tx0; tx <= tx1; tx++) {
      const d = map.def(tx, ty);
      const oneWayLand = d.oneWay && !opts.dropThrough && prevBottom <= top + EPS;
      if (d.solid || oneWayLand) {
        body.y = top - body.h;
        body.vy = 0;
        body.onGround = true;
        return;
      }
    }
    // Grounded bodies follow flat ground down a few px (end of a slope).
    if (snap > 0) {
      const ty2 = Math.floor((bottom + snap) / TILE);
      if (ty2 !== ty) {
        const top2 = ty2 * TILE;
        for (let tx = tx0; tx <= tx1; tx++) {
          const d = map.def(tx, ty2);
          if ((d.solid || (d.oneWay && !opts.dropThrough)) && top2 - bottom <= snap && top2 >= bottom) {
            body.y = top2 - body.h;
            body.vy = 0;
            body.onGround = true;
            return;
          }
        }
      }
    }
    return;
  }

  // Moving up: ceilings and hidden blocks.
  const tx0 = Math.floor(body.x / TILE);
  const tx1 = Math.floor((body.x + body.w - EPS) / TILE);
  const prevTop = prevY;
  const ty = Math.floor(body.y / TILE);
  const blockedAt = (tx) => {
    const d = map.def(tx, ty);
    if (d.solid) return true;
    if (d.hidden && opts.revealHidden !== false && prevTop >= (ty + 1) * TILE - EPS) return true;
    return false;
  };

  let firstHit = -1;
  let lastHit = -1;
  for (let tx = tx0; tx <= tx1; tx++) {
    if (blockedAt(tx)) {
      if (firstHit < 0) firstHit = tx;
      lastHit = tx;
    }
  }
  if (firstHit < 0) return;

  // Corner correction: if only the very edge of the head clips a block, slide
  // around it instead of bonking (feels much better on tight jumps).
  if (opts.cornerCorrection !== false && firstHit === lastHit && tx0 !== tx1) {
    let nx = null;
    if (firstHit === tx0) {
      const overlap = (tx0 + 1) * TILE - body.x;
      if (overlap <= CORNER_CORRECTION) nx = body.x + overlap;
    } else if (firstHit === tx1) {
      const overlap = body.x + body.w - tx1 * TILE;
      if (overlap <= CORNER_CORRECTION) nx = body.x - overlap;
    }
    if (nx !== null && !rectHitsSolid(map, nx, body.y, body.w, body.h)) {
      body.x = nx;
      return;
    }
  }

  body.y = (ty + 1) * TILE;
  body.vy = 0;
  body.hitCeiling = true;
  // The block "hit" is the one under the body's centre when possible.
  const cx = Math.floor((body.x + body.w / 2) / TILE);
  const hitTx = blockedAt(cx) ? cx : firstHit;
  body.ceilingTile = { tx: hitTx, ty };
}

/**
 * Land on (or keep standing on) a one-way moving platform. A platform that
 * rose this step may have moved up to |dy| past the feet, so that much
 * overlap still counts as landing from above.
 */
export function landOnPlatforms(body, platforms, dy, snap = 0) {
  const bottom = body.y + body.h;
  const prevBottom = bottom - dy;
  let best = null;
  for (const p of platforms) {
    if (p.solidTop === false) continue;
    if (body.x + body.w <= p.x || body.x >= p.x + p.w) continue;
    const rise = Math.max(0, (p.prevY ?? p.y) - p.y);
    const above = prevBottom <= p.y + rise + 0.01;
    const reach = bottom >= p.y || (snap > 0 && p.y - bottom <= snap);
    if (above && reach && (!best || p.y < best.y)) best = p;
  }
  if (!best) return false;
  body.y = best.y - body.h;
  body.vy = 0;
  body.onGround = true;
  body.riding = best;
  return true;
}

/** True if there is something standable 1px under the body. */
export function probeGround(body, map, opts = {}) {
  const bottom = body.y + body.h;
  const fx = body.x + body.w / 2;
  const ftx = Math.floor(fx / TILE);
  for (const ty of [Math.floor((bottom - EPS) / TILE), Math.floor((bottom + 0.5) / TILE)]) {
    const d = map.def(ftx, ty);
    if (d.slope && Math.abs(slopeSurface(d, ftx, ty, fx, TILE) - bottom) < 0.01) return true;
  }
  const ty = Math.floor((bottom + 0.5) / TILE);
  // must be resting exactly on the tile top
  if (Math.abs(bottom - ty * TILE) > 0.01) return false;
  const tx0 = Math.floor(body.x / TILE);
  const tx1 = Math.floor((body.x + body.w - EPS) / TILE);
  for (let tx = tx0; tx <= tx1; tx++) {
    const d = map.def(tx, ty);
    if (d.solid || (d.oneWay && !opts.dropThrough)) return true;
  }
  return false;
}

/** True if any solid tile overlaps the rectangle. */
export function rectHitsSolid(map, x, y, w, h) {
  const tx0 = Math.floor(x / TILE);
  const tx1 = Math.floor((x + w - EPS) / TILE);
  const ty0 = Math.floor(y / TILE);
  const ty1 = Math.floor((y + h - EPS) / TILE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (map.isSolid(tx, ty)) return true;
    }
  }
  return false;
}
