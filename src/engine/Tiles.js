// Tile type registry. Level JSON uses single characters (the legend) that map
// to these tile ids. Pure data - no DOM.

export const T = Object.freeze({
  EMPTY: 0,
  GROUND: 1,
  PLATFORM: 2,
  BRICK: 3,
  GEM_COIN: 4,
  GEM_HEART: 5,
  GEM_LIFE: 6,
  HIDDEN_COIN: 7,
  HIDDEN_LIFE: 8,
  USED: 9,
  STONE: 10,
  COIN: 11,
  GEM_MULTI: 12,
  // Phase 2
  SLOPE_UP: 13, // '/'  rises to the right (45 degrees)
  SLOPE_DOWN: 14, // '\\' falls to the right (45 degrees)
  SLOPE_UP_LO: 15, // 'a' gentle rise, lower half  (16 -> 8)
  SLOPE_UP_HI: 16, // 'b' gentle rise, upper half  (8 -> 0)
  SLOPE_DOWN_HI: 17, // 'c' gentle fall, upper half (0 -> 8)
  SLOPE_DOWN_LO: 18, // 'd' gentle fall, lower half (8 -> 16)
  FAKE_WALL: 19, // 'w' looks like ground, but you can walk through it
  GEM_GROWTH: 20,
  GEM_SPARK: 21,
  GEM_CAPE: 22,
  GEM_STAR: 23,
  GEM_SPEED: 24,
  // Phase 3
  THORNS: 25, // 'x' bramble: solid, hurts on touch
  CANOPY: 26, // '~' leafy treetop: one-way platform
  TRUNK: 27, // 't' tree trunk: scenery only (not solid)
  GATE: 28, // '|' boss gate: solid until the boss is beaten
  GATE_OPEN: 29, // '!' raised boss gate: open until the boss fight starts
  // Phase 4
  ICE: 30, // 'k' ice block: solid and slippery
  QUICKSAND: 31, // 'q' quicksand: Rishi sinks slowly; sinking under is fatal
  LAVA: 32, // 'v' lava: fatal on touch
  VINE: 33, // 'V' climbable vine (not solid)
  BOUNCE: 34, // 'm' bouncy mushroom cap: solid, launches Rishi up
  CLOUD: 35, // 'n' cloud: one-way platform
  CRYSTAL: 36, // 'K' crystal block: solid (cave scenery)
});

/**
 * solid      - blocks movement from every side
 * oneWay     - semi-solid: only lands on it from above
 * hidden     - invisible; only collides when hit from below while rising
 * bump       - reacts when hit from below
 * breakable  - shatters when bumped
 * contents   - what pops out when bumped
 * collect    - picked up on overlap
 * slope      - [left, right] surface height in px below the tile top at the
 *              tile's left and right edges. Slopes are walked on from above
 *              only; the tile under a slope should be ground.
 * fake       - drawn like ground but not solid (secret passages)
 * hazard     - hurts Rishi when he touches it (thorns)
 * slippery   - low-friction floor (ice)
 * sink       - Rishi sinks into it slowly (quicksand)
 * lethal     - touching it loses a life at once (lava)
 * climb      - Rishi can climb it (vines)
 * bounce     - launches Rishi upward when he lands on it
 * gate       - boss-arena gate: 'closed' opens when the boss is defeated,
 *              'open' closes when the fight starts
 */
export const TILE_DEFS = {
  [T.EMPTY]: { name: 'empty', char: '.' },
  [T.GROUND]: { name: 'ground', char: '#', solid: true },
  [T.PLATFORM]: { name: 'platform', char: '=', oneWay: true },
  [T.BRICK]: { name: 'brick', char: 'B', solid: true, bump: true, breakable: true },
  [T.GEM_COIN]: { name: 'gem-coin', char: '?', solid: true, bump: true, contents: 'coin' },
  [T.GEM_HEART]: { name: 'gem-heart', char: 'H', solid: true, bump: true, contents: 'heart' },
  [T.GEM_LIFE]: { name: 'gem-life', char: 'L', solid: true, bump: true, contents: 'life' },
  [T.HIDDEN_COIN]: { name: 'hidden-coin', char: 'i', hidden: true, bump: true, contents: 'coin' },
  [T.HIDDEN_LIFE]: { name: 'hidden-life', char: 'I', hidden: true, bump: true, contents: 'life' },
  [T.USED]: { name: 'used', char: 'U', solid: true },
  [T.STONE]: { name: 'stone', char: 'S', solid: true },
  [T.COIN]: { name: 'coin', char: 'o', collect: 'coin' },
  [T.GEM_MULTI]: { name: 'gem-multi', char: 'M', solid: true, bump: true, contents: 'multicoin' },
  [T.SLOPE_UP]: { name: 'slope-up', char: '/', slope: [16, 0] },
  [T.SLOPE_DOWN]: { name: 'slope-down', char: '\\', slope: [0, 16] },
  [T.SLOPE_UP_LO]: { name: 'slope-up-gentle-low', char: 'a', slope: [16, 8] },
  [T.SLOPE_UP_HI]: { name: 'slope-up-gentle-high', char: 'b', slope: [8, 0] },
  [T.SLOPE_DOWN_HI]: { name: 'slope-down-gentle-high', char: 'c', slope: [0, 8] },
  [T.SLOPE_DOWN_LO]: { name: 'slope-down-gentle-low', char: 'd', slope: [8, 16] },
  [T.FAKE_WALL]: { name: 'fake-wall', char: 'w', fake: true },
  [T.GEM_GROWTH]: { name: 'gem-growth', char: 'G', solid: true, bump: true, contents: 'growth' },
  [T.GEM_SPARK]: { name: 'gem-spark', char: 'F', solid: true, bump: true, contents: 'spark' },
  [T.GEM_CAPE]: { name: 'gem-cape', char: 'C', solid: true, bump: true, contents: 'cape' },
  [T.GEM_STAR]: { name: 'gem-star', char: '*', solid: true, bump: true, contents: 'star' },
  [T.GEM_SPEED]: { name: 'gem-speed', char: 'Z', solid: true, bump: true, contents: 'speed' },
  [T.THORNS]: { name: 'thorns', char: 'x', solid: true, hazard: true },
  [T.CANOPY]: { name: 'canopy', char: '~', oneWay: true },
  [T.TRUNK]: { name: 'trunk', char: 't' },
  [T.GATE]: { name: 'gate', char: '|', solid: true, gate: 'closed' },
  [T.GATE_OPEN]: { name: 'gate-open', char: '!', gate: 'open' },
  [T.ICE]: { name: 'ice', char: 'k', solid: true, slippery: true },
  [T.QUICKSAND]: { name: 'quicksand', char: 'q', sink: true },
  [T.LAVA]: { name: 'lava', char: 'v', lethal: true },
  [T.VINE]: { name: 'vine', char: 'V', climb: true },
  [T.BOUNCE]: { name: 'bounce', char: 'm', solid: true, bounce: true },
  [T.CLOUD]: { name: 'cloud', char: 'n', oneWay: true },
  [T.CRYSTAL]: { name: 'crystal', char: 'K', solid: true },
};

/**
 * Water is a separate layer (level JSON `water: [{x, y, w, h, flow}]`), so
 * coins and other tiles can sit inside it. Layer values:
 */
export const LIQUID = Object.freeze({ NONE: 0, STILL: 1, LEFT: 2, RIGHT: 3, UP: 4, DOWN: 5 });
export const FLOW_NAMES = { left: LIQUID.LEFT, right: LIQUID.RIGHT, up: LIQUID.UP, down: LIQUID.DOWN };

/** Surface y (world px) of slope tile (tx, ty) at world x, or null. */
export function slopeSurface(def, tx, ty, x, tile) {
  if (!def.slope) return null;
  let f = (x - tx * tile) / tile;
  f = f < 0 ? 0 : f > 1 ? 1 : f;
  return ty * tile + def.slope[0] + (def.slope[1] - def.slope[0]) * f;
}

export const CHAR_TO_TILE = Object.fromEntries(
  Object.entries(TILE_DEFS).map(([id, def]) => [def.char, Number(id)]),
);

export function tileDef(id) {
  return TILE_DEFS[id] || TILE_DEFS[T.EMPTY];
}
