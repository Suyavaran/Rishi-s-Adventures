// Usage: npm run difficulty
// Prints static difficulty metrics for every level and the per-world curve.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { levelMetrics, worldCurve } from '../src/systems/Difficulty.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'levels');
const all = [];
for (const world of readdirSync(root).sort()) {
  for (const file of readdirSync(path.join(root, world)).filter((f) => f.endsWith('.json')).sort()) {
    all.push(levelMetrics(JSON.parse(readFileSync(path.join(root, world, file), 'utf8'))));
  }
}
const f = (n, w = 6, d = 1) => n.toFixed(d).padStart(w);
console.log('level  span  enemy/100  trap/100  pits  pit%/100  maxGap  hazard/100  power  maxStretch  SCORE');
for (const m of all) {
  console.log(
    `${m.id.padEnd(5)}${String(m.span).padStart(6)}${f(m.enemyDensity, 10)}${f(m.trapDensity, 10)}${String(m.pits).padStart(6)}` +
      `${f(m.pitDensity, 10)}${String(m.maxGap).padStart(8)}${f(m.hazardDensity, 12)}${String(m.powerBlocks).padStart(7)}` +
      `${String(m.maxStretch).padStart(12)}${f(m.score, 7)}${m.boss ? '  (boss)' : ''}${m.vertical ? '  (vertical)' : ''}`,
  );
}
console.log('\nworld curve (mean score of side-scrolling stages; boss and vertical levels left out):');
for (const w of worldCurve(all)) console.log(`  world ${w.world}: ${w.mean.toFixed(1)}`);
