import { TILE } from './constants.js';

const EPS = 0.0001;
const CORNER_CORRECTION = 5; // px Rishi is nudged around ceiling corners

/**
 * Tile collision for an axis-aligned body {x, y, w, h, vx, vy}.
 * Movement is resolved one axis at a time (X then Y). Per-step speed never
 * exceeds 7.5px (450px/s at 60Hz) so a 16px tile can never be tunnelled.
 *
 * After moveBody() the body carries collision flags:
 *   onGround, hitWall (-1/0/1), hitCeiling, ceilingTile {tx, ty} | null
 */
export function moveBody(body, map, dt, opts = {}) {
  body.hitWall = 0;
  body.hitCeiling = false;
  body.ceilingTile = null;
  const wasOnGround = body.onGround;
  body.onGround = false;

  moveX(body, map, body.vx * dt);
  moveY(body, map, body.vy * dt, opts);

  // Stay grounded when standing still on a surface.
  if (!body.onGround && body.vy >= 0 && probeGround(body, map, opts)) {
    body.onGround = true;
  }
  body.justLanded = body.onGround && !wasOnGround;
  return body;
}

export function moveX(body, map, dx) {
  if (dx === 0) return;
  body.x += dx;
  const ty0 = Math.floor(body.y / TILE);
  const ty1 = Math.floor((body.y + body.h - EPS) / TILE);
  if (dx > 0) {
    const tx = Math.floor((body.x + body.w - EPS) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      if (map.isSolid(tx, ty)) {
        body.x = tx * TILE - body.w;
        body.vx = 0;
        body.hitWall = 1;
        return;
      }
    }
  } else {
    const tx = Math.floor(body.x / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      if (map.isSolid(tx, ty)) {
        body.x = (tx + 1) * TILE;
        body.vx = 0;
        body.hitWall = -1;
        return;
      }
    }
  }
}

export function moveY(body, map, dy, opts = {}) {
  if (dy === 0) return;
  const prevY = body.y;
  body.y += dy;
  const tx0 = Math.floor(body.x / TILE);
  const tx1 = Math.floor((body.x + body.w - EPS) / TILE);

  if (dy > 0) {
    const bottom = body.y + body.h;
    const prevBottom = prevY + body.h;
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
    return;
  }

  // Moving up: ceilings and hidden blocks.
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

/** True if there is something standable 1px under the body. */
export function probeGround(body, map, opts = {}) {
  const bottom = body.y + body.h;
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
