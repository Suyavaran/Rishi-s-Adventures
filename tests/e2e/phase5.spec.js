import { test } from '@playwright/test';
import { openGame, startNewGame, expect } from './helpers.js';

// Phase 5: polish features, exercised in the real production build.
async function goLevel(page, id) {
  await page.evaluate((lid) => window.__RISHI__.goLevel(lid), id);
  await page.waitForFunction((lid) => window.__RISHI__.level && window.__RISHI__.level.id === lid && window.__RISHI__.mode === 'play', id, {
    timeout: 10_000,
  });
}

async function pause(page) {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__RISHI__.mode === 'paused');
}

test.describe('phase 5 (polish)', () => {
  test('a setting changed in the pause menu applies at once and survives a reload', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    expect((await page.evaluate(() => window.__RISHI__.settings)).assist).toBe(false);
    await pause(page);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); // SETTINGS
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown'); // ASSIST MODE
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => window.__RISHI__.settings.assist === true);
    await page.waitForTimeout(600); // settings are saved shortly after a change
    await page.reload();
    await page.waitForFunction(() => window.__RISHI__ && window.__RISHI__.scene === 'title', null, { timeout: 20_000 });
    expect((await page.evaluate(() => window.__RISHI__.settings)).assist).toBe(true);
    expect(errors).toEqual([]);
  });

  test('assist mode: lava costs a heart, not a life, and Rishi is put back on firm ground', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    await page.evaluate(() => (window.__RISHI__.game.settings.assist = true));
    await goLevel(page, '8-1');
    await page.waitForTimeout(400); // stand on the start ground for a moment
    const before = await page.evaluate(() => ({ lives: window.__RISHI__.level.lives, hearts: window.__RISHI__.player.hearts }));
    await page.evaluate(() => window.__RISHI__.teleport(23, 15)); // into the first lava pit
    await page.waitForFunction((h) => window.__RISHI__.player.hearts < h, before.hearts, { timeout: 5_000 });
    const after = await page.evaluate(() => ({ lives: window.__RISHI__.level.lives, status: window.__RISHI__.level.status, tx: window.__RISHI__.player.tx }));
    expect(after.lives).toBe(before.lives);
    expect(after.status).toBe('playing');
    expect(after.tx).toBeLessThan(21); // back on the ground before the pit
    expect(errors).toEqual([]);
  });

  test('RESTART LEVEL in the pause menu starts again from the beginning, not the checkpoint', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    await page.evaluate(() => window.__RISHI__.teleport(108, 13));
    await page.waitForFunction(() => window.__RISHI__.level.checkpoint === 'mid');
    await pause(page);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown'); // RESTART LEVEL
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.mode === 'play' && window.__RISHI__.level.checkpoint === null && window.__RISHI__.player.tx < 10, null, {
      timeout: 5_000,
    });
    expect(await page.evaluate(() => window.__RISHI__.profile.checkpoint)).toBe(null);
    expect(errors).toEqual([]);
  });

  test('the world map shows each world in its own scenery', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    await page.evaluate(() => window.__RISHI__.game.go('worldmap', {}));
    await page.waitForFunction(() => window.__RISHI__.scene === 'worldmap');
    await page.waitForTimeout(300);
    const at = () => page.evaluate(() => ({ world: window.__RISHI__.mapWorld, theme: window.__RISHI__.game.art.theme }));
    expect(await at()).toEqual({ world: 1, theme: 'meadow' });
    const themes = ['meadow', 'cave', 'desert', 'ocean', 'forest', 'snow', 'sky', 'castle'];
    for (let w = 2; w <= 8; w++) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(80);
      expect(await at()).toEqual({ world: w, theme: themes[w - 1] });
    }
    // leaving the map puts the meadow tiles back
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__RISHI__.scene === 'title');
    expect(await page.evaluate(() => window.__RISHI__.game.art.theme)).toBe('meadow');
    expect(errors).toEqual([]);
  });

  test('SHOW FPS draws the frame-rate readout at the top of the screen', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    await pause(page); // a still picture to compare against
    await page.waitForTimeout(300);
    const strip = () =>
      page.evaluate(() => {
        const c = document.getElementById('game');
        const d = c.getContext('2d').getImageData(Math.floor(c.width / 2 - 70), 10, 140, 26).data;
        return Array.from(d);
      });
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      return n;
    };
    const off1 = await strip();
    await page.waitForTimeout(200);
    const off2 = await strip();
    const noise = diff(off1, off2);
    await page.evaluate(() => (window.__RISHI__.game.settings.showFps = true));
    await page.waitForTimeout(200);
    const on = await strip();
    expect(diff(off2, on)).toBeGreaterThan(noise + 60);
    expect(await page.evaluate(() => window.__RISHI__.fps)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
