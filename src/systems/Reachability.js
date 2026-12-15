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
 * Returns { reachedGoal, reachedCheckpoints:Set, reachableNodes:Set,
 *           standableNodes:Set, unreachedCoins:[[x,y]], coinTotal }
 */
export function analyzeReachability(level, options = {}) {
  const map = TileMap.fromRows(level.rows, level.legend || {});
  const ents = level.entities || [];
  const spawn = ents.find((e) => e.type === 'spawn');
  const goal = ents.find((e) => e.type === 'goal');
  const cps = ents.filter((e) => e.type === 'checkpoint');
  const maxNodes = options.maxNodes ?? 20000;

  const key = (tx, ty) => ty * map.width + tx;
  const standable = new Set();
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      if (!map.isSolid(tx, ty) && !map.isSolid(tx, ty - 1) && map.isStandable(tx, ty + 1)) standable.add(key(tx, ty));
    }
  }

  const goalRect = goal ? { x: goal.x * TILE, y: (goal.y + 1) * TILE - 200, w: TILE * 2, h: 200 } : null;
  const cpRects = cps.map((c) => ({ id: c.id, x: c.x * TILE, y: (c.y + 1) * TILE - 48, w: TILE, h: 48 }));
  const coinTiles = new Set();
  for (let i = 0; i < map.data.length; i++) if (map.data[i] === T.COIN) coinTiles.add(i);
  const touchedCoins = new Set();
  const reachedCheckpoints = new Set();
  let reachedGoal = false;

  const visited = new Set();
  const queue = [];
  const push = (tx, ty) => {
    const k = key(tx, ty);
    if (visited.has(k)) return;
    visited.add(k);
    queue.push([tx, ty]);
  };
  if (spawn) push(spawn.x, spawn.y);

  const runway = (tx, ty, dir) => {
    let n = 0;
    for (let i = 1; i <= 6; i++) {
      if (standable.has(key(tx - dir * i, ty))) n++;
      else break;
    }
    return n;
  };

  const overlap = (p, r) => p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y;
  const controls = { left: false, right: false, down: false, run: false, jump: false, spin: false, jumpPressed: false, spinPressed: false };
  const player = new Rishi(0, 0);

  const simulate = (tx, ty, dir, holdFrames, startSpeed, spin) => {
    player.reset(tx * TILE + TILE / 2 - P.width / 2, (ty + 1) * TILE - P.height);
    player.onGround = true;
    player.vx = dir * startSpeed;
    const run = startSpeed > P.walkSpeed || options.alwaysRun;
    const startTx = tx;
    const walkOnly = holdFrames === 0;
    for (let f = 0; f < 240; f++) {
      controls.left = dir < 0;
      controls.right = dir > 0;
      controls.run = run;
      controls.jumpPressed = !walkOnly && f === 0 && !spin;
      controls.spinPressed = !walkOnly && f === 0 && spin;
      controls.jump = !walkOnly && !spin && f < holdFrames;
      controls.spin = !walkOnly && spin && f < holdFrames;
      player.update(FIXED_DT, controls, map, null);

      // record touched coins / checkpoints / goal
      const x0 = Math.floor(player.x / TILE);
      const x1 = Math.floor((player.x + player.w - 0.01) / TILE);
      const y0 = Math.floor(player.y / TILE);
      const y1 = Math.floor((player.y + player.h - 0.01) / TILE);
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const k = key(xx, yy);
          if (xx >= 0 && yy >= 0 && xx < map.width && yy < map.height && coinTiles.has(k)) touchedCoins.add(k);
        }
      }
      if (goalRect && overlap(player, goalRect)) reachedGoal = true;
      for (const r of cpRects) if (overlap(player, r)) reachedCheckpoints.add(r.id);

      if (player.y > map.pixelHeight) return; // fell in a pit
      if (f > 0 && player.onGround) {
        const node = supportNode(player);
        if (node && (!walkOnly || node[0] !== startTx)) {
          push(node[0], node[1]);
          return;
        }
        if (!walkOnly && !node) return;
      }
    }
  };

  // The standing node for a grounded player: the tile under the centre if it
  // is standable, otherwise whichever tile under the feet is.
  const supportNode = (p) => {
    const nty = Math.floor((p.bottom - 1) / TILE);
    const cx = Math.floor(p.cx / TILE);
    if (standable.has(key(cx, nty))) return [cx, nty];
    const a = Math.floor(p.x / TILE);
    const b = Math.floor((p.x + p.w - 0.01) / TILE);
    for (const tx of [a, b]) if (standable.has(key(tx, nty))) return [tx, nty];
    return null;
  };

  while (queue.length && visited.size < maxNodes) {
    const [tx, ty] = queue.shift();
    for (const dir of [-1, 1]) {
      const rw = runway(tx, ty, dir);
      const speeds = [0];
      if (rw >= 2) speeds.push(P.walkSpeed);
      if (rw >= 5) speeds.push(P.runSpeed);
      simulate(tx, ty, dir, 0, speeds[speeds.length - 1], false); // walk / run off
      for (const s of speeds) {
        for (const hold of [4, 10, 40]) simulate(tx, ty, dir, hold, s, false);
      }
      simulate(tx, ty, dir, 40, speeds[speeds.length - 1], true);
    }
    simulate(tx, ty, 0, 40, 0, false);
  }

  const unreachedCoins = [...coinTiles]
    .filter((k) => !touchedCoins.has(k))
    .map((k) => [k % map.width, Math.floor(k / map.width)]);
  return {
    reachedGoal,
    reachedCheckpoints,
    reachableNodes: visited,
    standableNodes: standable,
    unreachedCoins,
    coinTotal: coinTiles.size,
    checkpointIds: cps.map((c) => c.id),
  };
}
