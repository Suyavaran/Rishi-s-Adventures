import { TileMap } from '../../src/engine/TileMap.js';
import { FIXED_DT } from '../../src/engine/constants.js';

export const DT = FIXED_DT;

/** Build a TileMap from ASCII rows (same legend as level files). */
export function mapOf(rows) {
  return TileMap.fromRows(rows);
}

export function controls(over = {}) {
  return { left: false, right: false, down: false, run: false, jump: false, spin: false, jumpPressed: false, spinPressed: false, runPressed: false, ...over };
}

/** Run `n` fixed steps of a player on a map with a controls factory. */
export function runSteps(player, map, n, ctl) {
  for (let i = 0; i < n; i++) player.update(DT, typeof ctl === 'function' ? ctl(i) : ctl, map, []);
}

/** A flat test arena: 40 wide, 12 tall, ground on the last two rows. */
export function flatArena(extraRows) {
  const rows = [];
  for (let y = 0; y < 10; y++) rows.push('.'.repeat(40));
  rows.push('#'.repeat(40));
  rows.push('#'.repeat(40));
  if (extraRows) extraRows(rows);
  return rows;
}

/** Minimal valid level for LevelState tests. */
export function testLevel(rows, entities) {
  return { id: '1-1', name: 'Test', theme: 'meadow', music: 'meadow', rows, entities };
}
