import { TILE, FIXED_DT, PLAYER_PHYSICS as P } from '../engine/constants.js';
import { TileMap } from '../engine/TileMap.js';
import { T } from '../engine/Tiles.js';
import { Rishi } from '../entities/Rishi.js';

/**
 * Physics-based reachability analysis for level validation.
 *
 * Rather than guessing jump distances, this runs the REAL player physics
 * (Rishi.update + tile collision) from every standing position, trying a set
 * of macro-moves (walk, short/medium/full jumps, spin jumps, from standing /
 * walking / running starts). Positions where Rishi lands become new search
 * nodes. Enemies are ignored and breakable/hidden blocks are treated as they
 * are at level start, so the result is conservative about terrain.
 *
 * Phase 2 terrain:
 *  - slopes are handled by the real collision code;
 *  - moving platforms are sampled along their path; every sample is a place
 *    Rishi can stand, and standing on one sample reaches the others (riding);
 *  - springs are nodes whose moves start with the spring launch;
 *  - standing in a portal reaches its partner portal;
 *  - fake walls are simply not solid.
 * Phase 3 terrain:
 *  - thorns are never stood on, and any move that touches thorns is
 *    discarded (it would hurt Rishi);
 *  - boss gates are treated as open (the boss has been beaten), and the
 *    analysis reports whether the boss arena itself can be reached.
 * Power-ups are NOT assumed (no cape gliding), so every result holds for
 * plain Rishi.
 *
 * Returns { reachedGoal, reachedCheckpoints:Set, reachableNodes:Set,
 *           standableNodes:Set, unreachedCoins:[[x,y]], coinTotal,
 *           hasBoss, reachedArena }
 */
export function analyzeReachability(level, options = {}) {
  const map = TileMap.fromRows(level.rows, level.legend || {});
  // assume the boss is beaten: closed gates are open
  for (let i = 0; i < map.data.length; i++) if (map.data[i] === T.GATE) map.data[i] = T.EMPTY;
  const isThorn = (tx, ty) => map.get(tx, ty) === T.THORNS;
  const ents = level.entities || [];
  const spawn = ents.find((e) => e.type === 'spawn');
  const goal = ents.find((e) => e.type === 'goal');
  const cps = ents.filter((e) => e.type === 'checkpoint');
  const portals = ents.filter((e) => e.type === 'portal');
  const maxNodes = options.maxNodes ?? 30000;
  const boss = ents.find((e) => e.type === 'boss');
  const arenaTrigger = boss && level.arena ? (level.arena.trigger ?? level.arena.x + 4) * TILE : null;
  let reachedArena = false;

  const tkey = (tx, ty) => ty * map.width + tx;
  const standable = new Set();
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      if (map.isSolid(tx, ty) || map.isSolid(tx, ty - 1)) continue;
      const onSlope = map.isSlope(tx, ty);
      const above = map.isStandable(tx, ty + 1) && !map.isSlope(tx, ty + 1) && !isThorn(tx, ty + 1);
      if (onSlope || above) standable.add(tkey(tx, ty));
    }
  }

  // ---- platform samples (static stand-ins along each path) and springs
  const proxies = [];
  const platSamples = []; // [platformIndex] -> [proxy...]
  ents
    .filter((e) => e.type === 'platform')
    .forEach((e, pi) => {
      const w = (e.w || 3) * TILE;
      const hx = e.x * TILE;
      const hy = e.y * TILE;
      const range = (e.range ?? 4) * TILE;
      const pts = [];
      if (e.path === 'h' || e.path === 'v' || !e.path) {
        const n = Math.max(1, Math.ceil(Math.abs(range) / 8));
        for (let k = 0; k <= n; k++) {
          const d = (range * k) / n;
          pts.push(e.path === 'v' ? [hx, hy + d] : [hx + d, hy]);
        }
      } else if (e.path === 'circle') {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          pts.push([hx + Math.cos(a) * range, hy + Math.sin(a) * range]);
        }
      } else if (e.path === 'fall') {
        for (let y = hy; y < map.pixelHeight; y += 8) pts.push([hx, y]);
      }
      platSamples[pi] = pts.map(([x, y], si) => {
        const pr = { x, y, prevY: y, w, h: 8, pi, si, tilesW: e.w || 3 };
        proxies.push(pr);
        return pr;
      });
    });
  const springs = ents
    .filter((e) => e.type === 'spring')
    .map((e, i) => {
      const y = (e.y + 1) * TILE - 12;
      const s = { x: e.x * TILE, y, w: TILE, h: 12, prevY: y, spring: true, idx: i };
      proxies.push(s);
      return s;
    });

  const goalRect = goal ? { x: goal.x * TILE, y: (goal.y + 1) * TILE - 200, w: TILE * 2, h: 200 } : null;
  const cpRects = cps.map((c) => ({ id: c.id, x: c.x * TILE, y: (c.y + 1) * TILE - 48, w: TILE, h: 48 }));
  const coinTiles = new Set();
  for (let i = 0; i < map.data.length; i++) if (map.data[i] === T.COIN) coinTiles.add(i);
  const touchedCoins = new Set();
  const reachedCheckpoints = new Set();
  let reachedGoal = false;

  // ---- nodes
  // tile node:     { kind:'t', tx, ty }
  // platform node: { kind:'p', pi, si, col }
  // spring node:   { kind:'s', idx }
  const visited = new Set();
  const visitedTiles = new Set();
  const queue = [];
  const keyOf = (n) => (n.kind === 't' ? `t${n.tx},${n.ty}` : n.kind === 'p' ? `p${n.pi}.${n.si}.${n.col}` : `s${n.idx}`);
  const push = (n) => {
    const k = keyOf(n);
    if (visited.has(k)) return;
    visited.add(k);
    if (n.kind === 't') visitedTiles.add(tkey(n.tx, n.ty));
    queue.push(n);
  };
  if (spawn) push({ kind: 't', tx: spawn.x, ty: spawn.y });

  /** Feet position {x, y} for standing on a node. */
  const standAt = (n) => {
    if (n.kind === 't') {
      const x = n.tx * TILE + TILE / 2;
      return { x, y: map.floorY(x, n.ty) };
    }
    if (n.kind === 'p') {
      const s = platSamples[n.pi][n.si];
      return { x: s.x + n.col * TILE + TILE / 2, y: s.y };
    }
    const s = springs[n.idx];
    return { x: s.x + TILE / 2, y: s.y };
  };

  const runway = (n, dir) => {
    if (n.kind === 'p') return dir > 0 ? n.col : platSamples[n.pi][n.si].tilesW - 1 - n.col;
    if (n.kind === 's') return 0;
    let c = 0;
    for (let i = 1; i <= 6; i++) {
      if (standable.has(tkey(n.tx - dir * i, n.ty))) c++;
      else break;
    }
    return c;
  };

  const touchesThorns = (p) => {
    const x0 = Math.floor((p.x - 1) / TILE);
    const x1 = Math.floor((p.x + p.w + 1) / TILE);
    const y0 = Math.floor((p.y - 1) / TILE);
    const y1 = Math.floor((p.y + p.h + 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isThorn(tx, ty)) return true;
    return false;
  };
  const overlap = (p, r) => p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y;
  const controls = { left: false, right: false, down: false, run: false, jump: false, spin: false, jumpPressed: false, spinPressed: false, runPressed: false };
  const player = new Rishi(0, 0);
  const events = [];

  // The node a grounded player is standing on.
  const supportNode = (p) => {
    if (p.riding && p.riding.pi !== undefined) {
      const s = p.riding;
      const col = Math.min(s.tilesW - 1, Math.max(0, Math.floor((p.cx - s.x) / TILE)));
      return { kind: 'p', pi: s.pi, si: s.si, col };
    }
    const nty = Math.floor((p.bottom - 1) / TILE);
    const cx = Math.floor(p.cx / TILE);
    if (standable.has(tkey(cx, nty))) return { kind: 't', tx: cx, ty: nty };
    const a = Math.floor(p.x / TILE);
    const b = Math.floor((p.x + p.w - 0.01) / TILE);
    for (const tx of [a, b]) if (standable.has(tkey(tx, nty))) return { kind: 't', tx, ty: nty };
    return null;
  };

  const simulate = (start, dir, holdFrames, startSpeed, spin) => {
    const at = standAt(start);
    player.reset(at.x - P.width / 2, at.y - P.height);
    player.onGround = true;
    player.vx = dir * startSpeed;
    const fromSpring = start.kind === 's';
    if (fromSpring) player.launch(P.springVelocity);
    const run = startSpeed > P.walkSpeed || options.alwaysRun;
    const startKey = keyOf(start);
    const walkOnly = holdFrames === 0 && !fromSpring;
    for (let f = 0; f < 300; f++) {
      controls.left = dir < 0;
      controls.right = dir > 0;
      controls.run = run;
      controls.jumpPressed = !walkOnly && !fromSpring && f === 0 && !spin;
      controls.spinPressed = !walkOnly && !fromSpring && f === 0 && spin;
      controls.jump = !walkOnly && !spin && f < holdFrames;
      controls.spin = !walkOnly && spin && f < holdFrames;
      events.length = 0;
      player.update(FIXED_DT, controls, map, events, proxies);

      // record touched coins / checkpoints / goal
      const x0 = Math.floor(player.x / TILE);
      const x1 = Math.floor((player.x + player.w - 0.01) / TILE);
      const y0 = Math.floor(player.y / TILE);
      const y1 = Math.floor((player.y + player.h - 0.01) / TILE);
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const k = tkey(xx, yy);
          if (xx >= 0 && yy >= 0 && xx < map.width && yy < map.height && coinTiles.has(k)) touchedCoins.add(k);
        }
      }
      if (goalRect && overlap(player, goalRect)) reachedGoal = true;
      for (const r of cpRects) if (overlap(player, r)) reachedCheckpoints.add(r.id);

      if (player.y > map.pixelHeight) return; // fell in a pit
      if (touchesThorns(player)) return; // would get hurt
      if (arenaTrigger !== null && player.cx >= arenaTrigger) reachedArena = true;
      if (events.includes('spring')) {
        const s = springs.find((q) => Math.abs(q.x + TILE / 2 - player.cx) < TILE);
        if (s) push({ kind: 's', idx: s.idx });
        return;
      }
      if (f > 0 && player.onGround) {
        const node = supportNode(player);
        if (node && (!walkOnly || keyOf(node) !== startKey)) {
          push(node);
          return;
        }
        if (!walkOnly && !node) return;
      }
    }
  };

  while (queue.length && visited.size < maxNodes) {
    const n = queue.shift();
    // riding: every other sample of the same platform, same column
    if (n.kind === 'p') for (let si = 0; si < platSamples[n.pi].length; si++) push({ ...n, si });
    // portals
    if (n.kind === 't') {
      for (const po of portals) {
        if (po.x !== n.tx || po.y !== n.ty) continue;
        const to = portals.find((q) => q.id === po.to);
        if (to) push({ kind: 't', tx: to.x, ty: to.y });
      }
    }
    if (n.kind === 's') {
      for (const dir of [-1, 0, 1]) {
        for (const hold of [0, 12, 300]) simulate(n, dir, hold, dir ? P.walkSpeed : 0, false);
      }
      continue;
    }
    for (const dir of [-1, 1]) {
      const rw = runway(n, dir);
      const speeds = [0];
      if (rw >= 2) speeds.push(P.walkSpeed);
      if (rw >= 5) speeds.push(P.runSpeed);
      simulate(n, dir, 0, speeds[speeds.length - 1], false); // walk / run off
      for (const s of speeds) {
        for (const hold of [4, 10, 40]) simulate(n, dir, hold, s, false);
      }
      simulate(n, dir, 40, speeds[speeds.length - 1], true);
    }
    simulate(n, 0, 40, 0, false);
  }

  const unreachedCoins = [...coinTiles]
    .filter((k) => !touchedCoins.has(k))
    .map((k) => [k % map.width, Math.floor(k / map.width)]);
  return {
    reachedGoal,
    reachedCheckpoints,
    reachableNodes: visitedTiles,
    standableNodes: standable,
    unreachedCoins,
    coinTotal: coinTiles.size,
    checkpointIds: cps.map((c) => c.id),
    hasBoss: !!boss,
    reachedArena,
  };
}
