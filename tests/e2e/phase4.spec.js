import { test } from '@playwright/test';
import { openGame, startNewGame, readSlotFromIndexedDB, expect } from './helpers.js';

// Phase 4: Worlds 2-8, their mechanics, the final boss and the ending,
// exercised in the real production build.
async function goLevel(page, id) {
  await page.evaluate((lid) => window.__RISHI__.goLevel(lid), id);
  await page.waitForFunction((lid) => window.__RISHI__.level && window.__RISHI__.level.id === lid && window.__RISHI__.mode === 'play', id, {
    timeout: 10_000,
  });
}

const lvState = (page, fn) => page.evaluate(fn);

test.describe('phase 4 (Worlds 2-8)', () => {
  test('a level from every world loads with its own theme and renders without errors', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    const expected = { '2-1': 'cave', '3-2': 'desert', '4-2': 'ocean', '5-2': 'forest', '6-3': 'snow', '7-1': 'sky', '8-3': 'castle' };
    for (const [id, theme] of Object.entries(expected)) {
      await goLevel(page, id);
      await page.waitForTimeout(250);
      const art = await page.evaluate(() => ({ theme: window.__RISHI__.game.art.theme, bubbles: !!window.__RISHI__.game.art.background.bubbles }));
      expect(art.theme).toBe(theme);
      if (id === '4-2') expect(art.bubbles).toBe(true); // the underwater backdrop
    }
    expect(errors).toEqual([]);
  });

  test('4-2: Rishi swims in the grotto and strokes upward with JUMP', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    await goLevel(page, '4-2');
    await page.evaluate(() => window.__RISHI__.teleport(20, 20));
    await page.waitForFunction(() => window.__RISHI__.game.scene.level.player.swimming, null, { timeout: 3_000 });
    const y0 = await lvState(page, () => window.__RISHI__.player.y);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(160);
    }
    const y1 = await lvState(page, () => window.__RISHI__.player.y);
    expect(y1).toBeLessThan(y0);
    expect(errors).toEqual([]);
  });

  test('8-1: falling into lava costs a life even with hearts left', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    await goLevel(page, '8-1');
    const lives = (await lvState(page, () => window.__RISHI__.level)).lives;
    await page.evaluate(() => window.__RISHI__.teleport(23, 15));
    await page.waitForFunction((l) => window.__RISHI__.level && window.__RISHI__.level.lives < l, lives, { timeout: 5_000 });
    expect(errors).toEqual([]);
  });

  test('8-4: beating King Magmaw rolls the ending and marks the game complete', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await openGame(page);
    await startNewGame(page);
    await goLevel(page, '8-4');
    await page.evaluate(() => window.__RISHI__.teleport(108, 15)); // past the arena trigger
    for (let hit = 0; hit < 5; hit++) {
      const hp0 = await lvState(page, () => window.__RISHI__.boss.hp);
      await page.evaluate(() => window.__RISHI__.teleport(120, 7)); // the high ledge
      // wait for a window where he can be stomped; the star keeps the test
      // from failing on a stray fireball (that is not what is tested here)
      for (let k = 0; k < 80; k++) {
        const st = await lvState(page, () => window.__RISHI__.boss.state);
        if (st === 'stunned' || st === 'tired') break;
        await page.evaluate(() => window.__RISHI__.givePower('star'));
        await page.waitForTimeout(400);
      }
      await page.evaluate(() => window.__RISHI__.dropOnBoss());
      await page.waitForFunction((h) => window.__RISHI__.boss.hp < h, hp0, { timeout: 5_000 });
    }
    await page.waitForFunction(() => window.__RISHI__.boss.fight === 'won', null, { timeout: 8_000 });
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__RISHI__.teleport(148, 15));
    await page.waitForFunction(() => window.__RISHI__.mode === 'clear', null, { timeout: 10_000 });
    await page.waitForTimeout(1_000);
    await page.keyboard.press('Enter'); // THE END (first option after the final boss)
    await page.waitForFunction(() => window.__RISHI__.scene === 'ending', null, { timeout: 5_000 });
    // the save is written asynchronously, so poll IndexedDB briefly
    await expect.poll(async () => (await readSlotFromIndexedDB(page, 1)).gameComplete, { timeout: 5_000 }).toBe(true);
    const saved = await readSlotFromIndexedDB(page, 1);
    expect(saved.completedLevels['8-4']).toBeTruthy();
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter'); // first press: show the whole roll
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter'); // second: back to the map
    await page.waitForFunction(() => window.__RISHI__.scene === 'worldmap', null, { timeout: 5_000 });
    expect(errors).toEqual([]);
  });
});
