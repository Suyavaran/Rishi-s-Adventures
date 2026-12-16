// Usage: npm run build && npm run check:pages
//
// Checks the production build the way GitHub Pages will serve it: from a
// sub-folder (https://<user>.github.io/<repo>/), case-sensitive, with no
// server-side rewrites. A small local server serves dist/ under /<repo>/ and
// answers 404 everywhere else, then headless Chromium (emulating an iPhone in
// landscape) checks:
//   1. every request stays inside the sub-folder and succeeds
//   2. the PWA install requirements (manifest fields, icons, Apple meta tags)
//   3. the service worker's scope and that it caches every file
//   4. the game starts and plays offline, including a level from World 8
//   5. a save written online is still there after an offline reload
// This is a local check in Chromium. It is not a test on an iPhone or in
// Safari, and it cannot check HTTPS or the real github.io host.
import { createServer } from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const BASE = '/' + (process.env.PAGES_REPO || path.basename(ROOT)) + '/';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
};

const results = [];
const check = (ok, what, detail = '') => {
  results.push({ ok: !!ok, what, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`);
};

async function listFiles(dir, prefix = '') {
  const out = [];
  for (const name of await readdir(dir)) {
    const full = path.join(dir, name);
    if ((await stat(full)).isDirectory()) out.push(...(await listFiles(full, prefix + name + '/')));
    else out.push(prefix + name);
  }
  return out;
}

function pngSize(buf) {
  // width and height from the IHDR chunk
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

// ---------------------------------------------------------------- server
const served = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let rel = decodeURIComponent(url.pathname);
  if (!rel.startsWith(BASE)) {
    served.push({ path: rel, status: 404 });
    res.writeHead(404).end('not found');
    return;
  }
  rel = rel.slice(BASE.length) || 'index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(DIST, rel);
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(file);
    served.push({ path: url.pathname, status: 200 });
    // GitHub Pages sends a 10-minute cache lifetime
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
    res.end(body);
  } catch {
    served.push({ path: url.pathname, status: 404 });
    res.writeHead(404).end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const home = origin + BASE;
console.log(`Serving dist/ at ${home}\n`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const failed = [];
page.on('requestfailed', (r) => failed.push(r.url()));

try {
  // ---------------------------------------------------------- 1. paths
  const distFiles = await listFiles(DIST);
  check(distFiles.every((f) => !/[A-Z]/.test(path.extname(f))), 'file extensions are lower case', `${distFiles.length} files`);
  await page.goto(home);
  await page.waitForFunction(() => window.__RISHI__ && window.__RISHI__.scene === 'title', null, { timeout: 20_000 });
  await page.waitForFunction(() => window.__RISHI__.offlineStatus === 'OFFLINE READY', null, { timeout: 30_000 });
  const outside = served.filter((s) => !s.path.startsWith(BASE));
  const missing = served.filter((s) => s.status !== 200);
  check(outside.length === 0, 'every request stays inside ' + BASE, outside.map((s) => s.path).join(' '));
  check(missing.length === 0, 'every request succeeds', missing.map((s) => s.path).join(' '));

  // ---------------------------------------------------------- 2. install requirements
  const head = await page.evaluate(() => {
    const meta = (n) => document.querySelector(`meta[name="${n}"]`)?.content || null;
    return {
      manifest: document.querySelector('link[rel="manifest"]')?.href,
      appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.href,
      capable: meta('apple-mobile-web-app-capable'),
      viewport: meta('viewport'),
      themeColor: meta('theme-color'),
      title: meta('apple-mobile-web-app-title'),
    };
  });
  check(head.capable === 'yes', 'apple-mobile-web-app-capable is yes');
  check(/viewport-fit=cover/.test(head.viewport || ''), 'viewport covers the notch area (viewport-fit=cover)');
  check(!!head.themeColor && !!head.title, 'theme colour and Home Screen title set', head.title);
  const manRes = await page.request.get(head.manifest);
  const man = await manRes.json();
  check(manRes.ok(), 'manifest loads', head.manifest.replace(origin, ''));
  check(man.name && man.short_name && man.short_name.length <= 15, 'manifest has name and a short_name of 15 characters or fewer', man.short_name);
  check(man.display === 'standalone', 'manifest display is standalone');
  check(man.orientation === 'landscape', 'manifest orientation is landscape');
  const startUrl = new URL(man.start_url, head.manifest).href;
  const scope = new URL(man.scope, head.manifest).href;
  check(startUrl === home && scope === home, 'start_url and scope are the sub-folder', startUrl.replace(origin, ''));
  const sizes = new Set();
  for (const icon of man.icons) {
    const r = await page.request.get(new URL(icon.src, head.manifest).href);
    const dim = r.ok() ? pngSize(await r.body()) : null;
    const want = icon.sizes.split('x').map(Number);
    check(dim && dim[0] === want[0] && dim[1] === want[1], `icon ${icon.src} is a ${icon.sizes} PNG`, dim ? dim.join('x') : 'missing');
    sizes.add(icon.sizes);
  }
  check(sizes.has('192x192') && sizes.has('512x512'), 'manifest has 192 and 512 px icons');
  const apple = await page.request.get(head.appleIcon);
  const appleDim = apple.ok() ? pngSize(await apple.body()) : null;
  check(appleDim && appleDim[0] === 180 && appleDim[1] === 180, 'apple-touch-icon is 180x180', appleDim ? appleDim.join('x') : 'missing');

  // ---------------------------------------------------------- 3. service worker
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    const cache = await caches.open(keys.find((k) => k.startsWith('rishis-adventure-')));
    const cached = (await cache.keys()).map((r) => new URL(r.url).pathname);
    return { scope: reg && reg.scope, controlled: !!navigator.serviceWorker.controller, keys, cached };
  });
  check(sw.scope === home, 'service worker scope is the sub-folder', sw.scope && sw.scope.replace(origin, ''));
  check(sw.keys.length === 1, 'exactly one game cache', sw.keys.join(', '));
  const shouldCache = distFiles.filter((f) => f !== 'service-worker.js' && f !== 'version.json');
  const notCached = shouldCache.filter((f) => !sw.cached.includes(BASE + f));
  check(notCached.length === 0, `every game file is cached (${shouldCache.length})`, notCached.join(' '));

  // ---------------------------------------------------------- 5a. a save, online
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__RISHI__.scene === 'level' && window.__RISHI__.mode === 'play', null, { timeout: 10_000 });
  await page.evaluate(() => window.__RISHI__.saveNow());
  const slotOnline = await page.evaluate(() => window.__RISHI__.slot);

  // ---------------------------------------------------------- 4. offline
  await context.setOffline(true);
  served.length = 0;
  await page.reload();
  await page.waitForFunction(() => window.__RISHI__ && window.__RISHI__.scene === 'title', null, { timeout: 20_000 });
  check(served.length === 0, 'offline reload made no network requests', served.map((s) => s.path).join(' '));
  const slots = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('rishis-adventure', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const g = req.result.transaction('kv', 'readonly').objectStore('kv').getAllKeys();
          g.onsuccess = () => resolve(g.result);
        };
      }),
  );
  check(slots.includes('slot' + slotOnline), 'the save made online is there after an offline reload', slots.join(', '));
  await page.keyboard.press('Enter'); // splash
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown'); // CONTINUE GAME
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__RISHI__.scene === 'level' || window.__RISHI__.scene === 'worldmap', null, { timeout: 10_000 });
  check(true, 'CONTINUE works offline', await page.evaluate(() => window.__RISHI__.scene));
  await page.evaluate(() => window.__RISHI__.goLevel('8-3'));
  await page.waitForFunction(() => window.__RISHI__.level && window.__RISHI__.level.id === '8-3' && window.__RISHI__.mode === 'play', null, { timeout: 10_000 });
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowRight');
  check(await page.evaluate(() => window.__RISHI__.player.x > 40), 'a World 8 level loads and plays offline');
  await context.setOffline(false);

  check(failed.length === 0, 'no failed requests', failed.join(' '));
  check(errors.length === 0, 'no errors in the console', errors.join(' | '));
} catch (e) {
  check(false, 'check script ran to the end', e.message);
} finally {
  await browser.close();
  server.close();
}

const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} checks passed`);
process.exit(bad.length ? 1 : 0);
