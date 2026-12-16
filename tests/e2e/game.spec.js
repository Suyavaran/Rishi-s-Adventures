import { test } from '@playwright/test';
import { openGame, startNewGame, player, level, readSlotFromIndexedDB, expect } from './helpers.js';

test.describe('boot & PWA', () => {
  test('loads the title screen without errors', async ({ page }) => {
    const errors = await openGame(page);
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
    const canvas = page.locator('#game');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    const vp = page.viewportSize();
    // canvas fills (almost) the whole screen
    expect(box.width / vp.width > 0.9 || box.height / vp.height > 0.9).toBe(true);
    const rendering = await canvas.evaluate((c) => getComputedStyle(c).imageRendering);
    expect(['pixelated', 'crisp-edges']).toContain(rendering);
  });

  test('manifest, icons and iOS meta tags are valid', async ({ page, request }) => {
    await openGame(page);
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const manifest = await (await request.get(href)).json();
    expect(manifest.name).toBe("Rishi's Adventure");
    expect(manifest.short_name).toBe('Rishi Adventure');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('./');
    for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
    const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
    expect((await request.get(apple)).status()).toBe(200);
    await expect(page.locator('meta[name=apple-mobile-web-app-capable]')).toHaveAttribute('content', 'yes');
    const vp = await page.locator('meta[name=viewport]').getAttribute('content');
    expect(vp).toContain('viewport-fit=cover');
    expect(vp).toContain('user-scalable=no');
  });

  test('service worker caches everything and the game starts offline', async ({ page, context }) => {
    await openGame(page);
    await page.waitForFunction(() => window.__RISHI__.offlineStatus === 'OFFLINE READY', null, { timeout: 20_000 });
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.__RISHI__ && window.__RISHI__.scene === 'title', null, { timeout: 20_000 });
    await startNewGame(page);
    expect((await level(page)).id).toBe('1-1');
    await context.setOffline(false);
  });
});

test.describe('gameplay', () => {
  test('Rishi idles, runs, jumps and the camera follows', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    const p0 = await player(page);
    expect(p0.onGround).toBe(true);
    expect(p0.frame).toBe('idle');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(400);
    const p1 = await player(page);
    expect(p1.x).toBeGreaterThan(p0.x + 20);
    expect(['run1', 'run2', 'run3']).toContain(p1.frame);
    await page.keyboard.down('Space');
    await page.waitForTimeout(150);
    const p2 = await player(page);
    expect(p2.onGround).toBe(false);
    expect(p2.y).toBeLessThan(p0.y);
    expect(['jump', 'rise']).toContain(p2.frame);
    await page.keyboard.up('Space');
    await page.waitForTimeout(1000);
    const p3 = await player(page);
    expect(p3.onGround).toBe(true);
    // keep going: once Rishi passes the screen centre the camera scrolls
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(1500);
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('ArrowRight');
    const cam = await page.evaluate(() => window.__RISHI__.game.scene.camera);
    expect(cam.x).toBeGreaterThan(0);
    const p4 = await player(page);
    const screenX = p4.x - cam.x;
    expect(screenX).toBeGreaterThan(cam.w * 0.3);
    expect(screenX).toBeLessThan(cam.w * 0.7);
  });

  test('running and jumping at the same time (running jump)', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(500);
    await page.keyboard.down('Space');
    await page.waitForTimeout(120);
    const p = await player(page);
    expect(p.onGround).toBe(false);
    expect(p.vx).toBeGreaterThan(150); // faster than walking speed (110)
    await page.keyboard.up('Space');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ShiftLeft');
  });

  test('coins can be collected', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    // coin arc above x=9..12 - run under it and jump
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(350);
    await page.keyboard.down('Space');
    await page.waitForTimeout(500);
    await page.keyboard.up('Space');
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(600);
    expect((await level(page)).coins).toBeGreaterThan(0);
  });

  test('pause menu stops the game and autosaves', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__RISHI__.mode === 'paused');
    const t0 = (await level(page)).time;
    await page.waitForTimeout(400);
    expect((await level(page)).time).toBe(t0);
    expect(await readSlotFromIndexedDB(page, 1)).not.toBeNull();
    await page.keyboard.press('Enter'); // RESUME
    await page.waitForFunction(() => window.__RISHI__.mode === 'play');
  });
});

test.describe('saving & progression', () => {
  test('checkpoint is saved to IndexedDB and CONTINUE restores it', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.evaluate(() => window.__RISHI__.teleport(108, 13));
    await page.waitForFunction(() => window.__RISHI__.level.checkpoint === 'mid');
    await page.waitForTimeout(300);
    const saved = await readSlotFromIndexedDB(page, 1);
    expect(saved.checkpoint).toEqual({ levelId: '1-1', checkpointId: 'mid' });

    await page.reload();
    await page.waitForFunction(() => window.__RISHI__ && window.__RISHI__.scene === 'title');
    await page.keyboard.press('Enter'); // splash
    await page.waitForTimeout(150);
    await page.keyboard.press('ArrowDown'); // CONTINUE GAME
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.scene === 'level');
    const p = await player(page);
    expect(p.tx).toBeGreaterThanOrEqual(108);
    expect(p.tx).toBeLessThanOrEqual(110);
    expect((await level(page)).checkpoint).toBe('mid');
  });

  test('reaching the goal completes 1-1, saves and unlocks 1-2', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.evaluate(() => window.__RISHI__.teleport(226, 13));
    await page.waitForFunction(() => window.__RISHI__.mode === 'clear', null, { timeout: 10_000 });
    await page.waitForTimeout(300);
    const saved = await readSlotFromIndexedDB(page, 1);
    expect(saved.completedLevels['1-1']).toBeTruthy();
    expect(saved.unlockedLevels).toContain('1-2');
    expect(saved.checkpoint).toBeNull();
    await page.waitForTimeout(700);
    await page.keyboard.press('Enter'); // PLAY 1-2 (first option now that 1-2 is built)
    await page.waitForFunction(
      () => window.__RISHI__.scene === 'level' && window.__RISHI__.level && window.__RISHI__.level.id === '1-2',
      null,
      { timeout: 10_000 },
    );
  });

  test('NEW GAME uses an empty slot and never overwrites another slot', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.evaluate(() => window.__RISHI__.teleport(108, 13));
    await page.waitForFunction(() => window.__RISHI__.level.checkpoint === 'mid');
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__RISHI__.mode === 'paused');
    await page.keyboard.press('ArrowUp'); // TITLE SCREEN: the last item (the list wraps)
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.scene === 'title');
    await page.keyboard.press('Enter'); // NEW GAME
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter'); // highlighted slot = first EMPTY slot (2)
    await page.waitForFunction(() => window.__RISHI__.scene === 'level');
    expect(await page.evaluate(() => window.__RISHI__.slot)).toBe(2);
    const slot1 = await readSlotFromIndexedDB(page, 1);
    expect(slot1.checkpoint).toEqual({ levelId: '1-1', checkpointId: 'mid' });
  });
});

test('CONTROLS page shows the iPhone button diagram on touch devices, the key table otherwise', async ({ page }, info) => {
  const errors = await openGame(page);
  await page.keyboard.press('Enter'); // splash
  await page.waitForTimeout(150);
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__RISHI__.controlsPage !== null);
  const layout = await page.evaluate(() => window.__RISHI__.controlsPage);
  expect(layout).toBe(info.project.use.hasTouch ? 'touch' : 'keys');
  expect(errors).toEqual([]);
});
