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
 * Phase 4 terrain:
 *  - water: every water cell Rishi can swim to is a node; from it he sinks,
 *    strokes slowly or quickly, and leaps out at the surface;
 *  - vines: every vine cell he can grab is a node; from it he climbs up or
 *    down, leaps off either side or lets go;
 *  - bouncy mushrooms are never stood on (they launch him), and moves that
 *    hold JUMP the whole time are added so big bounces are tried;
 *  - lava is avoided like thorns; quicksand only slows him (real physics)
 *    and is avoided once it would close over his head; ice uses real physics;
 *  - the run-up before a jump may follow slopes (running down a dune);
 *  - wind is ignored: gusts always have calm gaps.
 * Power-ups are NOT assumed (no cape gliding), so every result holds for
 * plain Rishi.
 *
 * Returns { reachedGoal, reachedCheckpoints:Set, reachableNodes:Set,
 *           standableNodes:Set, unreachedCoins:[[x,y]], coinTotal,
 *           hasBoss, reachedArena }
 */
export function analyzeReachability(level, options = {}) {
  const map = TileMap.fromLevel(level);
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
      const below = map.get(tx, ty + 1);
      const above = map.isStandable(tx, ty + 1) && !map.isSlope(tx, ty + 1) && !isThorn(tx, ty + 1) && below !== T.BOUNCE;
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
  const keyOf = (n) =>
    n.kind === 't' || n.kind === 'w' || n.kind === 'v' ? `${n.kind}${n.tx},${n.ty}` : n.kind === 'p' ? `p${n.pi}.${n.si}.${n.col}` : `s${n.idx}`;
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
    // count standable cells behind him; slopes count too (he runs down or
    // up a dune into the jump), so the row may change by one per tile
    let c = 0;
    let ty = n.ty;
    for (let i = 1; i <= 6; i++) {
      const tx = n.tx - dir * i;
      const prevX = tx + dir;
      const next = [ty, ty - 1, ty + 1].find(
        (y) => standable.has(tkey(tx, y)) && (y === ty || map.isSlope(tx, y) || map.isSlope(prevX, ty)),
      );
      if (next === undefined) break;
      ty = next;
      c++;
    }
    return c;
  };

  // Thorns are solid: touching them (1 px margin) hurts. Lava is soft: it
  // matters once Rishi's body is in it. Quicksand only slows him (the real
  // physics run here); it is fatal when it closes over his head, the same
  // rule LevelState uses.
  const SOLID_BAD = new Set([T.THORNS]);
  const SOFT_BAD = new Set([T.LAVA]);
  const touchesHazard = (p) => {
    const x0 = Math.floor((p.x - 1) / TILE);
    const x1 = Math.floor((p.x + p.w + 1) / TILE);
    const y0 = Math.floor((p.y - 1) / TILE);
    const y1 = Math.floor((p.y + p.h + 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (SOLID_BAD.has(map.get(tx, ty))) return true;
    const sx0 = Math.floor(p.x / TILE);
    const sx1 = Math.floor((p.x + p.w - 1) / TILE);
    const sy0 = Math.floor(p.y / TILE);
    const sy1 = Math.floor((p.y + p.h - 1) / TILE);
    for (let ty = sy0; ty <= sy1; ty++) for (let tx = sx0; tx <= sx1; tx++) if (SOFT_BAD.has(map.get(tx, ty))) return true;
    return map.tileAtPx(p.cx, p.y + 3) === T.QUICKSAND;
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

  /** Put the simulated Rishi on node n (standing, swimming or climbing). */
  const place = (n) => {
    if (n.kind === 'w') {
      player.reset((n.tx + 0.5) * TILE - P.width / 2, (n.ty + 1) * TILE - P.height);
      player.swimming = true;
      return;
    }
    if (n.kind === 'v') {
      player.reset((n.tx + 0.5) * TILE - P.width / 2, n.ty * TILE + 8 - P.height * 0.4);
      player.climbing = true;
      return;
    }
    const at = standAt(n);
    player.reset(at.x - P.width / 2, at.y - P.height);
    player.onGround = true;
  };
  const handCell = (p) => ({ kind: 'v', tx: Math.floor(p.cx / TILE), ty: Math.floor((p.y + p.h * 0.4) / TILE) });
  const waterCell = (p) => ({ kind: 'w', tx: Math.floor(p.cx / TILE), ty: Math.floor((p.bottom - 1) / TILE) });

  /**
   * Run the real physics from node `start` with controls from ctl(f).
   * o.vx       start speed;  o.spring: start with a spring launch
   * o.walkOnly the move is a plain walk (may end on the start node's neighbours)
   * o.climbF   frames of climbing before a climbing Rishi becomes a vine node
   * o.swimF    frames of swimming before a swimming Rishi becomes a water node
   */
  const simulate = (start, ctl, o = {}) => {
    place(start);
    if (o.vx) player.vx = o.vx;
    if (o.spring) player.launch(P.springVelocity);
    const startKey = keyOf(start);
    const climbF = o.climbF ?? 1;
    const swimF = o.swimF ?? 2;
    for (let f = 0; f < (o.frames ?? 300); f++) {
      ctl(f, controls);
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
      if (touchesHazard(player)) return; // would get hurt (or worse)
      if (arenaTrigger !== null && player.cx >= arenaTrigger) reachedArena = true;
      if (events.includes('spring')) {
        const sp = springs.find((q) => Math.abs(q.x + TILE / 2 - player.cx) < TILE);
        if (sp) push({ kind: 's', idx: sp.idx });
        return;
      }
      if (player.climbing && f + 1 >= climbF) {
        const n = handCell(player);
        if (keyOf(n) !== startKey) push(n);
        return;
      }
      if (player.swimming && !player.onGround && f + 1 >= swimF) {
        const n = waterCell(player);
        if (keyOf(n) !== startKey) push(n);
        return;
      }
      if (f > 0 && player.onGround) {
        const node = supportNode(player);
        if (node && (!o.walkOnly || keyOf(node) !== startKey)) {
          push(node);
          return;
        }
        if (!o.walkOnly && !node) return;
      }
    }
  };

  const set = (c, dir, run, jump, jumpPressed, spin, spinPressed, down = false, up = false) => {
    c.left = dir < 0;
    c.right = dir > 0;
    c.run = run;
    c.jump = jump;
    c.jumpPressed = jumpPressed;
    c.spin = spin;
    c.spinPressed = spinPressed;
    c.down = down;
    c.up = up;
  };
  /** A ground move: walk off, or (spin) jump holding the button `hold` frames. */
  const groundMove = (n, dir, hold, speed, spin) => {
    const run = speed > P.walkSpeed || !!options.alwaysRun;
    const walk = hold === 0;
    simulate(
      n,
      (f, c) => set(c, dir, run, !walk && !spin && f < hold, !walk && !spin && f === 0, !walk && spin && f < hold, !walk && spin && f === 0),
      { vx: dir * speed, walkOnly: walk },
    );
  };
  const hasBounce = map.data.some((id) => id === T.BOUNCE);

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
        for (const hold of [0, 12, 300]) simulate(n, (f, c) => set(c, dir, false, f < hold, false, false, false), { vx: dir ? P.walkSpeed : 0, spring: true });
      }
      continue;
    }
    if (n.kind === 'w') {
      // swimming: sink, slow strokes, fast strokes; and leap out at the surface
      for (const dir of [-1, 0, 1]) {
        simulate(n, (f, c) => set(c, dir, true, false, false, false, false), { swimF: 20 });
        simulate(n, (f, c) => set(c, dir, true, true, f % 20 === 0, false, false), { swimF: 20 });
        simulate(n, (f, c) => set(c, dir, true, true, f % 9 === 0, false, false), { swimF: 20 });
        simulate(n, (f, c) => set(c, dir, true, f < 40, f === 0, false, false), { swimF: 30 });
      }
      continue;
    }
    if (n.kind === 'v') {
      // climbing: up, down, leap off either side, let go
      simulate(n, (f, c) => set(c, 0, false, true, false, false, false), { climbF: 18 });
      simulate(n, (f, c) => set(c, 0, false, false, false, false, false, true), { climbF: 12 });
      for (const dir of [-1, 1]) {
        for (const hold of [8, 40]) simulate(n, (f, c) => set(c, dir, false, f < hold, f === 0, false, false), { climbF: 1 });
        simulate(n, (f, c) => set(c, f < 2 ? 0 : dir, false, false, false, false, f === 0), { climbF: 1 });
      }
      continue;
    }
    for (const dir of [-1, 1]) {
      const rw = runway(n, dir);
      const speeds = [0];
      if (rw >= 2) speeds.push(P.walkSpeed);
      if (rw >= 5) speeds.push(P.runSpeed);
      const top = speeds[speeds.length - 1];
      groundMove(n, dir, 0, top, false); // walk / run off
      for (const sp of speeds) {
        for (const hold of [4, 10, 40]) groundMove(n, dir, hold, sp, false);
      }
      groundMove(n, dir, 40, top, true);
      if (hasBounce) groundMove(n, dir, 300, top, false);
    }
    groundMove(n, 0, 40, 0, false);
    if (hasBounce) groundMove(n, 0, 300, 0, false);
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
