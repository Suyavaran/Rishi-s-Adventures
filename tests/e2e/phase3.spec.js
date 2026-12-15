import { test } from '@playwright/test';
import { openGame, startNewGame, player, readSlotFromIndexedDB, expect } from './helpers.js';

// Phase 3: the rest of World 1 (1-3, the 1-4 boss) and world progression,
// exercised in the real production build.
async function startLevel(page, id) {
  const errors = await openGame(page);
  await startNewGame(page);
  await page.evaluate((lid) => window.__RISHI__.goLevel(lid), id);
  await page.waitForFunction((lid) => window.__RISHI__.level && window.__RISHI__.level.id === lid && window.__RISHI__.mode === 'play', id, {
    timeout: 10_000,
  });
  return errors;
}

const boss = (page) => page.evaluate(() => window.__RISHI__.boss);

test.describe('phase 3 (World 1 complete)', () => {
  test('1-3: thorns hurt, and the cliff hides a secret tunnel', async ({ page }) => {
    const errors = await startLevel(page, '1-3');
    const hearts = (await player(page)).hearts;
    await page.evaluate(() => window.__RISHI__.teleport(16, 15)); // standing on the bramble patch
    await page.waitForFunction((h) => window.__RISHI__.player.hearts < h, hearts, { timeout: 3_000 });
    await page.evaluate(() => window.__RISHI__.teleport(138, 15));
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => window.__RISHI__.level.secrets >= 1, null, { timeout: 5_000 });
    await page.keyboard.up('ArrowRight');
    expect(errors).toEqual([]);
  });

  test('1-4: beating Thornhorn opens the gate, clears World 1 and unlocks World 2', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await startLevel(page, '1-4');
    expect((await boss(page)).state).toBe('sleep');
    // walk in: the gate shuts and the camera locks to the arena
    await page.evaluate(() => window.__RISHI__.teleport(113, 13));
    await page.waitForFunction(() => window.__RISHI__.boss.fight === 'active' && window.__RISHI__.level.room === 'arena', null, { timeout: 5_000 });
    const ledge = () => page.evaluate(() => window.__RISHI__.teleport(123, 6)); // out of the boss's reach
    await ledge();
    for (let hit = 1; hit <= 3; hit++) {
      // wait until it can be hurt and is on the floor (walking or dizzy)
      await page.waitForFunction(
        () => {
          const b = window.__RISHI__.boss;
          return b.state === 'stunned' || b.state === 'walk';
        },
        null,
        { timeout: 20_000 },
      );
      await page.evaluate(() => window.__RISHI__.dropOnBoss()); // a real stomp follows
      await page.waitForFunction((n) => window.__RISHI__.boss.hp <= 3 - n, hit, { timeout: 3_000 });
      if (hit < 3) await ledge();
    }
    expect((await boss(page)).state).toBe('defeated');
    await page.waitForFunction(() => window.__RISHI__.boss.fight === 'won', null, { timeout: 8_000 });
    expect((await page.evaluate(() => window.__RISHI__.level)).room).toBe('main');
    // through the open exit gate to the goal
    await page.evaluate(() => window.__RISHI__.teleport(149, 13));
    await page.waitForFunction(() => window.__RISHI__.mode === 'clear', null, { timeout: 10_000 });
    await page.waitForTimeout(300);
    const saved = await readSlotFromIndexedDB(page, 1);
    expect(saved.completedLevels['1-4']).toBeTruthy();
    expect(saved.unlockedLevels).toContain('2-1');
    expect(saved.currentLevel).toBe('2-1');
    // 2-1 is not built yet, so the first option is WORLD MAP: it opens on World 2
    await page.waitForTimeout(700);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.scene === 'worldmap', null, { timeout: 10_000 });
    expect(await page.evaluate(() => window.__RISHI__.mapWorld)).toBe(2);
    expect(errors).toEqual([]);
  });
});
