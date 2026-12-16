import { CHAR_TO_TILE, TILE_DEFS, T } from '../engine/Tiles.js';
import { ENEMY_KINDS } from '../entities/Enemy.js';
import { TRAP_KINDS } from '../entities/Trap.js';
import { PLATFORM_PATHS } from '../entities/Platform.js';
import { BOSS_KINDS } from '../entities/Boss.js';
import level_1_1 from '../levels/world1/1-1.json' with { type: 'json' };
import level_1_2 from '../levels/world1/1-2.json' with { type: 'json' };
import level_1_3 from '../levels/world1/1-3.json' with { type: 'json' };
import level_1_4 from '../levels/world1/1-4.json' with { type: 'json' };
import level_2_1 from '../levels/world2/2-1.json' with { type: 'json' };
import level_2_2 from '../levels/world2/2-2.json' with { type: 'json' };
import level_2_3 from '../levels/world2/2-3.json' with { type: 'json' };
import level_2_4 from '../levels/world2/2-4.json' with { type: 'json' };
import level_3_1 from '../levels/world3/3-1.json' with { type: 'json' };
import level_3_2 from '../levels/world3/3-2.json' with { type: 'json' };
import level_3_3 from '../levels/world3/3-3.json' with { type: 'json' };
import level_3_4 from '../levels/world3/3-4.json' with { type: 'json' };
import level_4_1 from '../levels/world4/4-1.json' with { type: 'json' };
import level_4_2 from '../levels/world4/4-2.json' with { type: 'json' };
import level_4_3 from '../levels/world4/4-3.json' with { type: 'json' };
import level_4_4 from '../levels/world4/4-4.json' with { type: 'json' };
import level_5_1 from '../levels/world5/5-1.json' with { type: 'json' };
import level_5_2 from '../levels/world5/5-2.json' with { type: 'json' };
import level_5_3 from '../levels/world5/5-3.json' with { type: 'json' };
import level_5_4 from '../levels/world5/5-4.json' with { type: 'json' };
import level_6_1 from '../levels/world6/6-1.json' with { type: 'json' };
import level_6_2 from '../levels/world6/6-2.json' with { type: 'json' };
import level_6_3 from '../levels/world6/6-3.json' with { type: 'json' };
import level_6_4 from '../levels/world6/6-4.json' with { type: 'json' };
import level_7_1 from '../levels/world7/7-1.json' with { type: 'json' };
import level_7_2 from '../levels/world7/7-2.json' with { type: 'json' };
import level_7_3 from '../levels/world7/7-3.json' with { type: 'json' };
import level_7_4 from '../levels/world7/7-4.json' with { type: 'json' };
import level_8_1 from '../levels/world8/8-1.json' with { type: 'json' };
import level_8_2 from '../levels/world8/8-2.json' with { type: 'json' };
import level_8_3 from '../levels/world8/8-3.json' with { type: 'json' };
import level_8_4 from '../levels/world8/8-4.json' with { type: 'json' };

/**
 * Level registry, world metadata, progression order and level validation.
 * Level layouts live in src/levels/worldN/*.json (data, not code).
 */

export const WORLDS = [
  { id: 1, name: 'Sunny Meadows', theme: 'meadow', music: 'meadow' },
  { id: 2, name: 'Crystal Caverns', theme: 'cave', music: 'cave' },
  { id: 3, name: 'Golden Desert', theme: 'desert', music: 'desert' },
  { id: 4, name: 'Ocean Kingdom', theme: 'ocean', music: 'ocean' },
  { id: 5, name: 'Enchanted Forest', theme: 'forest', music: 'forest' },
  { id: 6, name: 'Frost Mountains', theme: 'snow', music: 'snow' },
  { id: 7, name: 'Sky Islands', theme: 'sky', music: 'sky' },
  { id: 8, name: 'Volcanic Fortress', theme: 'castle', music: 'castle' },
].map((w) => ({ ...w, levels: [1, 2, 3, 4].map((n) => `${w.id}-${n}`) }));

/** All level ids in play order (1-1 ... 8-4). */
export const LEVEL_ORDER = WORLDS.flatMap((w) => w.levels);

/** Levels that have been built so far. */
export const LEVELS = {
  '1-1': level_1_1,
  '1-2': level_1_2,
  '1-3': level_1_3,
  '1-4': level_1_4,
  '2-1': level_2_1,
  '2-2': level_2_2,
  '2-3': level_2_3,
  '2-4': level_2_4,
  '3-1': level_3_1,
  '3-2': level_3_2,
  '3-3': level_3_3,
  '3-4': level_3_4,
  '4-1': level_4_1,
  '4-2': level_4_2,
  '4-3': level_4_3,
  '4-4': level_4_4,
  '5-1': level_5_1,
  '5-2': level_5_2,
  '5-3': level_5_3,
  '5-4': level_5_4,
  '6-1': level_6_1,
  '6-2': level_6_2,
  '6-3': level_6_3,
  '6-4': level_6_4,
  '7-1': level_7_1,
  '7-2': level_7_2,
  '7-3': level_7_3,
  '7-4': level_7_4,
  '8-1': level_8_1,
  '8-2': level_8_2,
  '8-3': level_8_3,
  '8-4': level_8_4,
};

/** Things a level file may reference, used for "missing asset" validation. */
export const KNOWN_THEMES = ['meadow', 'cave', 'desert', 'ocean', 'forest', 'snow', 'sky', 'castle'];
export const KNOWN_MUSIC = ['title', 'meadow', 'ridge', 'grove', 'cave', 'desert', 'ocean', 'forest', 'snow', 'sky', 'castle', 'underwater', 'fortress'];
/** Optional per-level backdrop (same tiles as the theme, another background). */
export const KNOWN_BACKDROPS = [...KNOWN_THEMES, 'underwater'];
export const DECO_KINDS = [
  'bush', 'bigbush', 'flowers', 'tulips', 'fence', 'tree', 'rock', 'mushrooms',
  // Phase 4
  'crystals', 'stalagmite', 'cactus', 'ruin', 'palm', 'coral', 'seaweed', 'fern', 'glowshroom', 'pine', 'snowbush', 'torch', 'banner', 'cloudpuff',
];

export function getLevel(id) {
  return LEVELS[id] || null;
}

export function isLevelBuilt(id) {
  return !!LEVELS[id];
}

export function nextLevelId(id) {
  const i = LEVEL_ORDER.indexOf(id);
  return i >= 0 && i < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[i + 1] : null;
}

export function parseLevelId(id) {
  const m = /^([1-8])-([1-4])$/.exec(id || '');
  return m ? { world: Number(m[1]), level: Number(m[2]) } : null;
}

export function worldOf(id) {
  const p = parseLevelId(id);
  return p ? WORLDS[p.world - 1] : null;
}

/**
 * Static validation of a level definition. Returns { errors, warnings }.
 * Errors make the level unplayable; warnings are design hints.
 * (Reachability is checked separately by systems/Reachability.js.)
 */
export function validateLevel(level) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(`${level?.id ?? '?'}: ${m}`);
  const warn = (m) => warnings.push(`${level?.id ?? '?'}: ${m}`);

  if (!level || typeof level !== 'object') return { errors: ['level is not an object'], warnings };
  if (!parseLevelId(level.id)) err(`invalid id "${level.id}"`);
  if (!level.name) err('missing name');
  if (!Array.isArray(level.rows) || level.rows.length === 0) {
    err('missing rows');
    return { errors, warnings };
  }
  const h = level.rows.length;
  const w = level.rows[0].length;
  if (h < 12) err(`level too short (${h} rows, need >= 12)`);
  if (w < 32) err(`level too narrow (${w} cols)`);

  const legend = level.legend || {};
  const tileNames = new Set(Object.values(TILE_DEFS).map((d) => d.name));
  for (const [ch, name] of Object.entries(legend)) {
    if (!tileNames.has(name)) err(`legend "${ch}" -> unknown tile "${name}"`);
  }
  level.rows.forEach((row, y) => {
    if (row.length !== w) err(`row ${y} has length ${row.length}, expected ${w}`);
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (!(ch in CHAR_TO_TILE) && !(ch in legend)) err(`unknown tile char "${ch}" at ${x},${y}`);
    }
  });

  const at = (x, y) => {
    if (x < 0 || x >= w) return T.STONE;
    if (y < 0 || y >= h) return T.EMPTY;
    const ch = level.rows[y][x];
    return CHAR_TO_TILE[ch] ?? T.EMPTY;
  };
  const solid = (x, y) => !!TILE_DEFS[at(x, y)]?.solid;
  const standable = (x, y) => {
    const d = TILE_DEFS[at(x, y)];
    return !!(d && (d.solid || d.oneWay || d.slope));
  };
  const slope = (x, y) => !!TILE_DEFS[at(x, y)]?.slope;
  const inBounds = (e) => Number.isInteger(e.x) && Number.isInteger(e.y) && e.x >= 0 && e.y >= 0 && e.x < w && e.y < h;

  if (level.theme && !KNOWN_THEMES.includes(level.theme)) err(`unknown theme "${level.theme}"`);
  if (level.music && !KNOWN_MUSIC.includes(level.music)) err(`unknown music "${level.music}"`);
  if (level.background && !KNOWN_BACKDROPS.includes(level.background)) err(`unknown background "${level.background}"`);

  const ents = Array.isArray(level.entities) ? level.entities : [];
  if (!Array.isArray(level.entities)) err('missing entities array');
  const spawns = ents.filter((e) => e.type === 'spawn');
  const goals = ents.filter((e) => e.type === 'goal');
  const cps = ents.filter((e) => e.type === 'checkpoint');

  if (spawns.length !== 1) err(`expected exactly 1 spawn, found ${spawns.length}`);
  if (goals.length !== 1) err(`expected exactly 1 goal, found ${goals.length}`);
  if (cps.length < 1) err('level has no checkpoint');

  const standsOnGround = (e, label) => {
    if (!inBounds(e)) return err(`${label} out of bounds at ${e.x},${e.y}`);
    if (solid(e.x, e.y) || solid(e.x, e.y - 1)) err(`${label} at ${e.x},${e.y} is inside solid terrain`);
    if (!standable(e.x, e.y + 1) || slope(e.x, e.y + 1)) err(`${label} at ${e.x},${e.y} is not standing on flat ground`);
    if (slope(e.x, e.y)) err(`${label} at ${e.x},${e.y} is on a slope (needs flat ground)`);
  };
  spawns.forEach((s) => standsOnGround(s, 'spawn'));
  goals.forEach((g) => standsOnGround(g, 'goal'));

  const ids = new Set();
  for (const c of cps) {
    standsOnGround(c, `checkpoint "${c.id}"`);
    if (!c.id) err('checkpoint without id');
    if (ids.has(c.id)) err(`duplicate checkpoint id "${c.id}"`);
    ids.add(c.id);
    if (spawns[0] && goals[0] && !(c.x > spawns[0].x && c.x < goals[0].x)) {
      err(`checkpoint "${c.id}" is not between spawn and goal`);
    }
  }
  if (spawns[0] && goals[0] && goals[0].x <= spawns[0].x) err('goal is not to the right of the spawn');

  // Phase 2 entities
  const portalIds = new Set();
  for (const e of ents.filter((q) => q.type === 'portal')) {
    standsOnGround(e, `portal "${e.id}"`);
    if (!e.id) err('portal without id');
    if (portalIds.has(e.id)) err(`duplicate portal id "${e.id}"`);
    portalIds.add(e.id);
  }
  for (const e of ents.filter((q) => q.type === 'portal')) {
    if (!portalIds.has(e.to)) err(`portal "${e.id}" leads to missing portal "${e.to}"`);
    if (e.to === e.id) err(`portal "${e.id}" leads to itself`);
  }
  for (const e of ents.filter((q) => q.type === 'spring')) standsOnGround(e, 'spring');
  for (const e of ents.filter((q) => q.type === 'platform')) {
    const label = `platform at ${e.x},${e.y}`;
    if (!PLATFORM_PATHS.includes(e.path)) err(`${label}: unknown path "${e.path}"`);
    if (e.w !== undefined && !(Number.isInteger(e.w) && e.w >= 1 && e.w <= 8)) err(`${label}: width must be 1-8 tiles`);
    if (e.period !== undefined && !(e.period > 0.5)) err(`${label}: period must be > 0.5 s`);
    if (e.range !== undefined && typeof e.range !== 'number') err(`${label}: range must be a number`);
    // the whole path must stay inside the map
    const r = e.range ?? 4;
    const w0 = e.w || 3;
    const xs = e.path === 'h' ? [e.x, e.x + r] : e.path === 'circle' ? [e.x - r, e.x + r] : [e.x];
    const ys = e.path === 'v' ? [e.y, e.y + r] : e.path === 'circle' ? [e.y - r, e.y + r] : [e.y];
    if (Math.min(...xs) < 0 || Math.max(...xs) + w0 > w || Math.min(...ys) < 0 || Math.max(...ys) >= h) err(`${label}: path leaves the map`);
  }
  if (level.rooms !== undefined) {
    if (!Array.isArray(level.rooms)) err('rooms must be an array');
    else {
      const sorted = [...level.rooms].sort((a, b) => a.x - b.x);
      sorted.forEach((r, i) => {
        if (!Number.isInteger(r.x) || !Number.isInteger(r.w) || r.w < 4 || r.x < 0 || r.x + r.w > w) err(`room "${r.id}" has an invalid range`);
        if (i > 0 && r.x < sorted[i - 1].x + sorted[i - 1].w) err(`room "${r.id}" overlaps room "${sorted[i - 1].id}"`);
        if (r.bg && !['cave'].includes(r.bg)) err(`room "${r.id}" has unknown background "${r.bg}"`);
      });
      for (const s of spawns) if (level.rooms.some((r) => s.x >= r.x && s.x < r.x + r.w)) err('spawn must be in the main area, not a room');
    }
  }

  // Phase 3: bosses and their arenas
  const bosses = ents.filter((e) => e.type === 'boss');
  const lvNum = parseLevelId(level.id)?.level;
  if (lvNum === 4 && bosses.length === 0) err('the last level of a world needs a boss');
  if (bosses.length > 1) err('only one boss per level');
  let gateOpen = 0;
  let gateClosed = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) === T.GATE_OPEN) gateOpen++;
      if (at(x, y) === T.GATE) gateClosed++;
    }
  }
  for (const b of bosses) {
    if (!BOSS_KINDS[b.kind]) err(`unknown boss kind "${b.kind}"`);
    standsOnGround(b, `boss "${b.kind}"`);
    const a = level.arena;
    if (!a || !Number.isInteger(a.x) || !Number.isInteger(a.w)) {
      err('a boss needs an arena {x, w, trigger}');
      continue;
    }
    // wider than the widest view (560px) so nothing outside it shows
    if (a.w < 36) err(`boss arena must be at least 36 tiles wide (is ${a.w})`);
    if (a.x < 0 || a.x + a.w > w) err('boss arena leaves the map');
    const trig = a.trigger ?? a.x + 4;
    if (!(trig > a.x && trig < a.x + a.w)) err('arena trigger must be inside the arena');
    if (!(b.x > a.x && b.x < a.x + a.w)) err('boss must start inside its arena');
    if (b.x <= trig) err('boss must start to the right of the arena trigger');
    if (gateOpen === 0) err('boss arena needs an entrance gate ("!")');
    if (gateClosed === 0) err('boss arena needs an exit gate ("|")');
    if (goals[0] && goals[0].x < a.x + a.w) err('the goal must be beyond the arena exit gate');
    if (spawns[0] && spawns[0].x >= a.x) err('spawn must be before the arena');
  }
  if ((gateOpen || gateClosed) && bosses.length === 0) err('gates are only for boss arenas');
  if (level.arena && bosses.length === 0) err('arena without a boss');

  for (const e of ents) {
    if (!['spawn', 'goal', 'checkpoint', 'enemy', 'deco', 'sign', 'platform', 'spring', 'portal', 'boss', 'trap'].includes(e.type)) err(`unknown entity type "${e.type}"`);
    if (!inBounds(e)) err(`${e.type} out of bounds at ${e.x},${e.y}`);
    if (e.type === 'enemy') {
      if (!ENEMY_KINDS[e.kind]) err(`unknown enemy kind "${e.kind}"`);
      else if (inBounds(e) && solid(e.x, e.y)) err(`enemy ${e.kind} at ${e.x},${e.y} inside solid terrain`);
      else if (['swooper', 'dropper'].includes(ENEMY_KINDS[e.kind].behavior) && !solid(e.x, e.y - 1)) warn(`${e.kind} at ${e.x},${e.y} should hang under a ceiling`);
    }
    if (e.type === 'trap') {
      if (!TRAP_KINDS.includes(e.kind)) err(`unknown trap kind "${e.kind}"`);
      if (e.kind === 'lavabubble' && inBounds(e) && at(e.x, e.y) !== T.LAVA) err(`lava bubble at ${e.x},${e.y} must sit in lava`);
      if (e.kind === 'spinner' && inBounds(e) && !solid(e.x, e.y)) warn(`spinner at ${e.x},${e.y} should turn around a solid block`);
    }
    if (e.type === 'deco' && !DECO_KINDS.includes(e.kind)) err(`unknown deco kind "${e.kind}"`);
  }

  // Phase 4: water layer and wind
  for (const r of level.water || []) {
    if (![r.x, r.y, r.w, r.h].every(Number.isInteger) || r.w < 1 || r.h < 1) err(`bad water rect ${JSON.stringify(r)}`);
    else if (r.x < 0 || r.y < 0 || r.x + r.w > w || r.y + r.h > h) err(`water rect leaves the map ${JSON.stringify(r)}`);
    if (r.flow && !['left', 'right', 'up', 'down'].includes(r.flow)) err(`unknown water flow "${r.flow}"`);
  }
  if (level.wind) {
    const wd = level.wind;
    if (typeof wd.speed !== 'number' || !(wd.period > 0)) err('wind needs {speed, period}');
    else if (Math.abs(wd.speed) > 90) warn('wind faster than 90 px/s is very hard to walk against');
  }

  // Collision geometry sanity
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = TILE_DEFS[at(x, y)];
      // (bricks are exempt: rolling shells and spin jumps can break them)
      if ((d.bump || d.hidden) && !d.breakable && solid(x, y + 1)) warn(`block at ${x},${y} cannot be hit from below`);
      if (d.slope && !solid(x, y + 1) && !slope(x, y + 1)) warn(`slope at ${x},${y} has no ground under it`);
      if (at(x, y) === T.TRUNK && y < h - 1 && !standable(x, y + 1) && at(x, y + 1) !== T.TRUNK) warn(`tree trunk at ${x},${y} floats in the air`);
    }
  }
  let floorCols = 0;
  for (let x = 0; x < w; x++) if (standable(x, h - 1)) floorCols++;
  if (floorCols === 0) err('level has no floor at all');

  return { errors, warnings };
}
