import { test } from '@playwright/test';
import { openGame, startNewGame, player, level, readSlotFromIndexedDB, expect } from './helpers.js';

// Phase 2 features exercised in the real production build, in level 1-2.
async function startLevel12(page) {
  const errors = await openGame(page);
  await startNewGame(page);
  await page.evaluate(() => window.__RISHI__.goLevel('1-2'));
  await page.waitForFunction(
    () => window.__RISHI__.level && window.__RISHI__.level.id === '1-2' && window.__RISHI__.mode === 'play',
    null,
    { timeout: 10_000 },
  );
  return errors;
}

test.describe('phase 2 (level 1-2)', () => {
  test('1-2 loads and Rishi walks up and down the hills without errors', async ({ page }) => {
    const errors = await startLevel12(page);
    await page.evaluate(() => window.__RISHI__.teleport(24, 13));
    await page.waitForTimeout(300);
    const y0 = (await player(page)).y;
    await page.keyboard.down('ArrowRight');
    // climb the gentle hill (cols 26-36)
    await page.waitForFunction(() => window.__RISHI__.player.tx >= 31, null, { timeout: 6_000 });
    const onHill = await player(page);
    expect(onHill.y).toBeLessThan(y0 - 16); // he really climbed
    expect(onHill.onGround).toBe(true);
    await page.keyboard.up('ArrowRight');
    expect(errors).toEqual([]);
  });

  test('spark power: RUN throws sparks and the checkpoint saves the power', async ({ page }) => {
    const errors = await startLevel12(page);
    expect(await page.evaluate(() => window.__RISHI__.givePower('spark'))).toBeTruthy();
    expect((await player(page)).power).toBe('spark');
    await page.keyboard.press('ShiftLeft');
    await page.waitForFunction(() => window.__RISHI__.level.sparks >= 1, null, { timeout: 3_000 });
    // touch the mid checkpoint (col 95): the power is written to the save
    await page.evaluate(() => window.__RISHI__.teleport(95, 13));
    await page.waitForFunction(() => window.__RISHI__.level.checkpoint === 'mid', null, { timeout: 5_000 });
    await page.waitForTimeout(400);
    const saved = await readSlotFromIndexedDB(page, 1);
    expect(saved.checkpoint && saved.checkpoint.levelId).toBe('1-2');
    expect(saved.abilities.powerup).toBe('spark');
    expect(errors).toEqual([]);
  });

  test('golden cape: holding JUMP in the air glides slowly', async ({ page }) => {
    const errors = await startLevel12(page);
    await page.evaluate(() => window.__RISHI__.givePower('cape'));
    await page.evaluate(() => window.__RISHI__.teleport(92, 6));
    await page.keyboard.down('KeyZ');
    await page.waitForFunction(() => window.__RISHI__.player.gliding, null, { timeout: 3_000 });
    const p = await player(page);
    expect(p.vy).toBeLessThanOrEqual(60);
    await page.keyboard.up('KeyZ');
    expect(errors).toEqual([]);
  });

  test('hollow hill: secret wall is discovered and the portal leads to the bonus room and back', async ({ page }) => {
    const errors = await startLevel12(page);
    await page.evaluate(() => window.__RISHI__.teleport(161, 13));
    await page.waitForFunction(() => window.__RISHI__.level.secrets >= 1, null, { timeout: 3_000 });
    // step onto the portal at col 163
    await page.evaluate(() => window.__RISHI__.teleport(163, 13));
    await page.waitForFunction(() => window.__RISHI__.level.room === 'bonus' && !window.__RISHI__.level.warping, null, {
      timeout: 5_000,
    });
    expect((await player(page)).tx).toBeGreaterThanOrEqual(254);
    // the exit portal (col 286) returns him to the main area
    await page.evaluate(() => window.__RISHI__.teleport(286, 13));
    await page.waitForFunction(() => window.__RISHI__.level.room === 'main' && !window.__RISHI__.level.warping, null, {
      timeout: 5_000,
    });
    const back = await player(page);
    expect(back.tx).toBeLessThan(254);
    expect((await level(page)).status).toBe('playing');
    expect(errors).toEqual([]);
  });

  test('reaching the 1-2 goal completes it and unlocks 1-3', async ({ page }) => {
    const errors = await startLevel12(page);
    await page.evaluate(() => window.__RISHI__.teleport(243, 13));
    await page.waitForFunction(() => window.__RISHI__.mode === 'clear', null, { timeout: 10_000 });
    await page.waitForTimeout(300);
    const saved = await readSlotFromIndexedDB(page, 1);
    expect(saved.completedLevels['1-2']).toBeTruthy();
    expect(saved.unlockedLevels).toContain('1-3');
    // 1-3 is built, so the first option is PLAY 1-3
    await page.waitForTimeout(700);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.level && window.__RISHI__.level.id === '1-3', null, { timeout: 10_000 });
    expect(errors).toEqual([]);
  });
});
