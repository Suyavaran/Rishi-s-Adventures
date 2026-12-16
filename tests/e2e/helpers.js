import { expect } from '@playwright/test';

export async function openGame(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('./');
  await page.waitForFunction(() => window.__RISHI__ && window.__RISHI__.scene === 'title', null, { timeout: 20_000 });
  return errors;
}

/** From the title splash: NEW GAME -> first empty slot -> level 1-1 playing. */
export async function startNewGame(page) {
  await page.keyboard.press('Enter'); // dismiss splash (also unlocks audio)
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter'); // NEW GAME
  await page.waitForTimeout(250);
  await page.keyboard.press('Enter'); // pick highlighted (first empty) slot
  await page.waitForFunction(() => window.__RISHI__.scene === 'level' && window.__RISHI__.mode === 'play', null, { timeout: 10_000 });
}

export const player = (page) => page.evaluate(() => window.__RISHI__.player);
export const level = (page) => page.evaluate(() => window.__RISHI__.level);

export async function readSlotFromIndexedDB(page, slot) {
  return page.evaluate(
    (slot) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('rishis-adventure', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readonly');
          const g = tx.objectStore('kv').get('slot' + slot);
          g.onsuccess = () => resolve(g.result ? JSON.parse(g.result.json) : null);
          g.onerror = () => reject(g.error);
        };
      }),
    slot,
  );
}

export { expect };
