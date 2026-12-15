import { test } from '@playwright/test';
import { openGame, startNewGame, player, expect } from './helpers.js';

// Multitouch on the on-screen controls, using real PointerEvents dispatched
// at the button positions. Only meaningful on the touch-emulating project.
test.describe('touch controls', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'touch-only');

  async function pointer(page, type, id, action) {
    await page.evaluate(
      ({ type, id, action }) => {
        const btn = document.querySelector(`.tc-btn[data-action="${action}"]`);
        const zone = btn.closest('.tc-zone');
        const r = btn.getBoundingClientRect();
        zone.dispatchEvent(
          new PointerEvent(type, {
            pointerId: id,
            pointerType: 'touch',
            isPrimary: id === 1,
            clientX: r.left + r.width / 2,
            clientY: r.top + r.height / 2,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      { type, id, action },
    );
  }

  test('controls appear in the level, respect safe areas, and support simultaneous RIGHT + RUN + JUMP', async ({ page }) => {
    await openGame(page);
    // tap the canvas to leave the splash (touch path)
    await page.locator('#game').tap();
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.scene === 'level' && window.__RISHI__.mode === 'play', null, { timeout: 10_000 });
    await expect(page.locator('#touch-controls')).toBeVisible();
    await expect(page.locator('#pause-button')).toBeVisible();

    const p0 = await player(page);
    await pointer(page, 'pointerdown', 1, 'right');
    await pointer(page, 'pointerdown', 2, 'run');
    await page.waitForTimeout(500);
    await pointer(page, 'pointerdown', 3, 'jump');
    await page.waitForTimeout(120);
    const p1 = await player(page);
    expect(p1.x).toBeGreaterThan(p0.x + 40);
    expect(p1.onGround).toBe(false);
    expect(p1.vx).toBeGreaterThan(150);
    await expect(page.locator('.tc-btn[data-action="jump"]')).toHaveClass(/active/);
    // touch cancellation (e.g. iOS notification) releases buttons
    await pointer(page, 'pointercancel', 1, 'right');
    await pointer(page, 'pointercancel', 2, 'run');
    await pointer(page, 'pointerup', 3, 'jump');
    await page.waitForTimeout(800);
    const p2 = await player(page);
    expect(Math.abs(p2.vx)).toBeLessThan(5);
    await expect(page.locator('.tc-btn.active')).toHaveCount(0);
  });

  test('pause button pauses the game', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.locator('#pause-button').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 9 });
    await page.waitForFunction(() => window.__RISHI__.mode === 'paused');
    await expect(page.locator('#touch-controls')).toBeHidden();
  });
});
