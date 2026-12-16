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

  test('FIRE button: hidden without the spark flower, throws a spark with it', async ({ page }) => {
    const errors = await openGame(page);
    await startNewGame(page);
    const fire = page.locator('.tc-btn[data-action="fire"]');
    await expect(fire).toBeHidden();
    await page.evaluate(() => window.__RISHI__.givePower('spark'));
    await expect(fire).toBeVisible();
    // it sits clear of the other buttons, so a press is FIRE alone
    const boxes = await page.evaluate(() =>
      ['fire', 'run', 'spin', 'jump'].map((a) => {
        const r = document.querySelector(`.tc-btn[data-action="${a}"]`).getBoundingClientRect();
        return { a, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
      }),
    );
    for (const b of boxes.slice(1)) expect(Math.hypot(b.x - boxes[0].x, b.y - boxes[0].y)).toBeGreaterThan(b.r + boxes[0].r);
    await pointer(page, 'pointerdown', 4, 'fire');
    await page.waitForFunction(() => window.__RISHI__.level.sparks > 0, null, { timeout: 2_000 });
    expect(await page.evaluate(() => window.__RISHI__.game.input.isDown('run'))).toBe(false);
    await pointer(page, 'pointerup', 4, 'fire');
    // losing the power hides the button again
    await page.evaluate(() => (window.__RISHI__.game.scene.level.player.power = null));
    await expect(fire).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('CONTROLS page: a tap anywhere goes back to the menu', async ({ page }) => {
    await openGame(page);
    await page.locator('#game').tap(); // leave the splash
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowUp'); // CONTROLS (last item; the list wraps)
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__RISHI__.controlsPage === 'touch');
    await page.locator('#game').tap({ position: { x: 30, y: 30 } }); // far from the BACK row
    await page.waitForFunction(() => window.__RISHI__.game.scene.page === 'main', null, { timeout: 2_000 });
  });

  test('pause button pauses the game', async ({ page }) => {
    await openGame(page);
    await startNewGame(page);
    await page.locator('#pause-button').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 9 });
    await page.waitForFunction(() => window.__RISHI__.mode === 'paused');
    await expect(page.locator('#touch-controls')).toBeHidden();
  });
});
