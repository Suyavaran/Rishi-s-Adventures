// Usage: npm run validate:levels [-- filter]   e.g. "-- world2" or "-- 3-2"
// Runs static validation + physics reachability on every built level.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateLevel } from '../src/systems/LevelManager.js';
import { analyzeReachability } from '../src/systems/Reachability.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'levels');
const filter = process.argv[2] || '';
let failed = false;
for (const world of readdirSync(root).sort()) {
  const dir = path.join(root, world);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    if (filter && !`${world}/${file}`.includes(filter)) continue;
    const level = JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
    const { errors, warnings } = validateLevel(level);
    const t0 = Date.now();
    const r = analyzeReachability(level);
    const ms = Date.now() - t0;
    const unreachedStand = [...r.standableNodes].filter((k) => !r.reachableNodes.has(k)).length;
    console.log(`\n${world}/${file}  "${level.name}"`);
    console.log(`  goal reachable: ${r.reachedGoal ? 'yes' : 'NO'}`);
    console.log(`  checkpoints reachable: ${r.checkpointIds.map((id) => `${id}=${r.reachedCheckpoints.has(id) ? 'yes' : 'NO'}`).join(', ')}`);
    if (r.hasBoss) console.log(`  boss arena reachable: ${r.reachedArena ? 'yes' : 'NO'}`);
    console.log(`  coins reachable: ${r.coinTotal - r.unreachedCoins.length}/${r.coinTotal}`);
    console.log(`  standing spots reached: ${r.reachableNodes.size}/${r.standableNodes.size} (${unreachedStand} potentially unreachable)  [${ms}ms]`);
    for (const e of errors) console.log('  ERROR  ' + e);
    for (const w of warnings) console.log('  warn   ' + w);
    if (r.unreachedCoins.length) console.log('  warn   unreachable coins at ' + r.unreachedCoins.map((c) => c.join(',')).join(' '));
    if (r.hasBoss && !r.reachedArena) failed = true;
    if (errors.length || !r.reachedGoal || r.checkpointIds.some((id) => !r.reachedCheckpoints.has(id))) failed = true;
  }
}
process.exit(failed ? 1 : 0);
