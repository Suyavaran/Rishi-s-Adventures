// Static difficulty metrics for a level's JSON. Used by the balancing tool
// (tools/difficulty.mjs) and by a unit test that checks the curve rises across
// the eight worlds. These are rough, data-only measures (no simulation): they
// say where a level sits relative to the others, not how a player will feel it.

const SOLID = new Set('#BHL?MSUGFC*Zkm|/\\abcdKt'.split(''));
// anything Rishi can stand on: solid blocks plus one-way clouds, canopies, ledges
const STAND = new Set([...SOLID, 'n', '~', '=', 'V']);
// hazard surfaces: thorns hurt; quicksand only kills if you stay in it; lava
// kills, but a lava pool is also a gap with no footing, which the gap measure
// already counts, so it adds little more here
const HAZARD_WEIGHT = { x: 1, v: 0.6, q: 0.5 };
const POWER_TILES = new Set(['G', 'F', 'C', '*', 'Z', 'H', 'L', 'I']);

// Per-kind weights: how much trouble one of each tends to cause.
export const ENEMY_WEIGHT = {
  grumbug: 1, nutling: 1, boingo: 1.2, buzzwing: 1.3, pricklet: 1.5, shellback: 1.2, moundmole: 1.3,
  stalactite: 0.8, finfish: 1.1, jellybell: 1.3, crystalbat: 1.4, flamewisp: 1.6, emberknight: 1.8,
};
export const TRAP_WEIGHT = { flamejet: 1.4, lavabubble: 1.4, crusher: 1.6, spinner: 1.8 };

/**
 * Measure one level. Distances are in tiles. For vertical levels (more than 40
 * rows) checkpoint spacing is measured along the height.
 */
export function levelMetrics(level) {
  const rows = level.rows;
  const H = rows.length;
  const W = rows[0].length;
  const ents = level.entities || [];
  const vertical = H > 40;
  // the screen shows about twice as many tiles across as down, so a tile of
  // climbing counts as two tiles of walking (rough: vertical levels are left
  // out of the world curve because a static count can't compare them fairly)
  const span = vertical ? H * 2 : W;
  const per100 = (n) => (n * 100) / span;

  let enemyLoad = 0;
  let enemies = 0;
  for (const e of ents) {
    if (e.type !== 'enemy') continue;
    enemies++;
    enemyLoad += ENEMY_WEIGHT[e.kind] ?? 1;
  }
  let trapLoad = 0;
  let traps = 0;
  for (const e of ents) {
    if (e.type !== 'trap') continue;
    traps++;
    trapLoad += TRAP_WEIGHT[e.kind] ?? 1.5;
  }

  // gaps: runs of columns with nothing to stand on anywhere (no tile with
  // headroom, no moving platform, no water to swim in). Not measured for
  // vertical levels, whose challenge is the climb.
  let pitCols = 0;
  let maxGap = 0;
  let pits = 0;
  if (!vertical) {
    const footing = new Uint8Array(W);
    for (let x = 0; x < W; x++) {
      for (let y = 1; y < H; y++) {
        if (STAND.has(rows[y][x]) && !SOLID.has(rows[y - 1][x])) {
          footing[x] = 1;
          break;
        }
      }
    }
    for (const e of ents) {
      if (e.type !== 'platform' && e.type !== 'spring') continue;
      const reach = e.path === 'h' ? e.range || 0 : 0;
      for (let x = e.x; x < e.x + (e.w || 1) + reach && x < W; x++) footing[x] = 1;
    }
    for (const wr of level.water || []) for (let x = wr.x; x < wr.x + wr.w && x < W; x++) footing[x] = 1;
    let gap = 0;
    for (let x = 0; x < W; x++) {
      if (footing[x]) {
        gap = 0;
        continue;
      }
      pitCols++;
      gap++;
      if (gap === 1) pits++;
      maxGap = Math.max(maxGap, gap);
    }
  }

  // world mechanics that push Rishi around
  let mechanics = 0;
  if (level.wind) mechanics += 6;
  for (const wr of level.water || []) if (wr.flow) mechanics += 1.5;

  // hazards: only the exposed top of a pool or patch counts
  let hazardLoad = 0;
  let powerBlocks = 0;
  for (let y = 0; y < H; y++) {
    const r = rows[y];
    for (let x = 0; x < W; x++) {
      const ch = r[x];
      if (POWER_TILES.has(ch)) powerBlocks++;
      else if (HAZARD_WEIGHT[ch] && (y === 0 || rows[y - 1][x] !== ch)) hazardLoad += HAZARD_WEIGHT[ch];
    }
  }

  // checkpoint spacing: the longest stretch with no checkpoint (spawn → cp → … → goal)
  const along = (e) => (vertical ? H - e.y : e.x);
  const marks = ents
    .filter((e) => e.type === 'spawn' || e.type === 'checkpoint' || e.type === 'goal')
    .map(along)
    .sort((a, b) => a - b);
  let maxStretch = 0;
  for (let i = 1; i < marks.length; i++) maxStretch = Math.max(maxStretch, marks[i] - marks[i - 1]);

  const boss = ents.some((e) => e.type === 'boss');
  const m = {
    id: level.id,
    span,
    vertical,
    boss,
    enemies,
    traps,
    enemyDensity: per100(enemyLoad),
    trapDensity: per100(trapLoad),
    pits,
    pitDensity: per100(pitCols),
    maxGap,
    hazardDensity: per100(hazardLoad),
    mechanics,
    powerBlocks,
    maxStretch,
  };
  m.score = difficultyScore(m);
  return m;
}

/**
 * One number per level. Weighted sum of the densities, minus a little for
 * power-up help; a long stretch without a checkpoint adds pressure.
 */
export function difficultyScore(m) {
  return (
    m.enemyDensity * 1.0 +
    m.trapDensity * 1.2 +
    m.pitDensity * 0.35 +
    Math.max(0, m.maxGap - 3) * 1.5 +
    m.hazardDensity * 0.4 +
    m.mechanics +
    Math.max(0, m.maxStretch - 80) * 0.04 -
    m.powerBlocks * 0.3
  );
}

/**
 * Average score per world over its side-scrolling stages: boss levels (mostly
 * an arena) and vertical climbs are left out.
 */
export function worldCurve(metrics) {
  const by = new Map();
  for (const m of metrics) {
    if (m.boss || m.vertical) continue;
    const w = Number(m.id.split('-')[0]);
    if (!by.has(w)) by.set(w, []);
    by.get(w).push(m.score);
  }
  return [...by.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([world, s]) => ({ world, mean: s.reduce((a, b) => a + b, 0) / s.length }));
}
