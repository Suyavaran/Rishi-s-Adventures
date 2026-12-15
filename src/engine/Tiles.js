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
});

/**
 * solid      - blocks movement from every side
 * oneWay     - semi-solid: only lands on it from above
 * hidden     - invisible; only collides when hit from below while rising
 * bump       - reacts when hit from below
 * breakable  - shatters when bumped
 * contents   - what pops out when bumped
 * collect    - picked up on overlap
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
};

export const CHAR_TO_TILE = Object.fromEntries(
  Object.entries(TILE_DEFS).map(([id, def]) => [def.char, Number(id)]),
);

export function tileDef(id) {
  return TILE_DEFS[id] || TILE_DEFS[T.EMPTY];
}
