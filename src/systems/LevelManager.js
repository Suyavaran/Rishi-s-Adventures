import { CHAR_TO_TILE, TILE_DEFS, T } from '../engine/Tiles.js';
import { ENEMY_KINDS } from '../entities/Enemy.js';
import level_1_1 from '../levels/world1/1-1.json' with { type: 'json' };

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
};

/** Things a level file may reference, used for "missing asset" validation. */
export const KNOWN_THEMES = ['meadow'];
export const KNOWN_MUSIC = ['title', 'meadow'];
export const DECO_KINDS = ['bush', 'bigbush', 'flowers', 'tulips', 'fence', 'tree', 'rock', 'mushrooms'];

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
    return !!(d && (d.solid || d.oneWay));
  };
  const inBounds = (e) => Number.isInteger(e.x) && Number.isInteger(e.y) && e.x >= 0 && e.y >= 0 && e.x < w && e.y < h;

  if (level.theme && !KNOWN_THEMES.includes(level.theme)) err(`unknown theme "${level.theme}"`);
  if (level.music && !KNOWN_MUSIC.includes(level.music)) err(`unknown music "${level.music}"`);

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
    if (!standable(e.x, e.y + 1)) err(`${label} at ${e.x},${e.y} is not standing on ground`);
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

  for (const e of ents) {
    if (!['spawn', 'goal', 'checkpoint', 'enemy', 'deco', 'sign'].includes(e.type)) err(`unknown entity type "${e.type}"`);
    if (!inBounds(e)) err(`${e.type} out of bounds at ${e.x},${e.y}`);
    if (e.type === 'enemy') {
      if (!ENEMY_KINDS[e.kind]) err(`unknown enemy kind "${e.kind}"`);
      else if (inBounds(e) && solid(e.x, e.y)) err(`enemy ${e.kind} at ${e.x},${e.y} inside solid terrain`);
    }
    if (e.type === 'deco' && !DECO_KINDS.includes(e.kind)) err(`unknown deco kind "${e.kind}"`);
  }

  // Collision geometry sanity
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = TILE_DEFS[at(x, y)];
      if ((d.bump || d.hidden) && solid(x, y + 1)) warn(`block at ${x},${y} cannot be hit from below`);
    }
  }
  let floorCols = 0;
  for (let x = 0; x < w; x++) if (standable(x, h - 1)) floorCols++;
  if (floorCols === 0) err('level has no floor at all');

  return { errors, warnings };
}
