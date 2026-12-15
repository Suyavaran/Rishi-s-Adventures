import { defineConfig } from 'vite';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

/**
 * Generates dist/service-worker.js from the root service-worker.js template,
 * injecting the list of every built file (precache manifest) and a cache
 * version derived from the content hash of those files. Any change to any
 * asset therefore produces a new cache version automatically.
 */
function serviceWorkerPlugin() {
  let outDir;
  let root;
  const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
  return {
    name: 'rishi-service-worker',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = walk(outDir)
        .map((f) => path.relative(outDir, f).split(path.sep).join('/'))
        .filter((f) => f !== 'service-worker.js' && !f.endsWith('.map'))
        .sort();
      const template = readFileSync(path.join(root, 'service-worker.js'), 'utf8');
      const hash = createHash('sha256');
      hash.update(template);
      for (const f of files) {
        hash.update(f);
        hash.update(readFileSync(path.join(outDir, f)));
      }
      const version = hash.digest('hex').slice(0, 12);
      const precache = ['./', ...files.map((f) => './' + f)];
      const out = template
        .replace("'__CACHE_VERSION__'", JSON.stringify(version))
        .replace("'__PRECACHE_MANIFEST__'", JSON.stringify(precache, null, 0));
      writeFileSync(path.join(outDir, 'service-worker.js'), out);
      writeFileSync(path.join(outDir, 'version.json'), JSON.stringify({ version, files: precache.length }));
      console.log(`[service-worker] cache version ${version}, ${precache.length} files precached`);
    },
  };
}

export default defineConfig({
  // Relative base so the game works from any GitHub Pages sub-directory.
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  plugins: [serviceWorkerPlugin()],
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js'],
  },
});
