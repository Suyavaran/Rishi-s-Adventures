# Rishi's Adventure

A 16-bit style side-scrolling platform adventure for iPhone Safari, built as an
installable, offline-capable Progressive Web App (HTML5 Canvas, JavaScript, CSS3,
Web Audio, IndexedDB). All art, music and level design are original; Rishi's
sprites come from `assets/characters/rishi_sprites.png`.

**Status: Phase 1 complete.** World 1-1 "Hello Hills" is fully playable. The
other 31 levels appear on the world map as "coming soon" (see the roadmap).

## Quick start

Requires Node 22 and npm. Python 3 with Pillow and numpy is needed only to
re-generate the sprites or icons.

```bash
npm install
```

```bash
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload (no service worker) |
| `npm run build` | Production build into `dist/` (also writes `dist/service-worker.js`) |
| `npm run preview` | Serves `dist/` at http://localhost:4173 |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright browser tests (needs a build; starts `preview` itself) |
| `npm run test:all` | Unit tests, then build, then browser tests |
| `npm run validate:levels` | Static checks plus a physics-based reachability check of every level |
| `npm run sprites` | Re-extracts Rishi's frames from the sprite sheet into the atlas |
| `npm run icons` | Re-generates the app icons |

## Controls

| Action | iPhone (landscape) | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Move | Left/right pad (bottom left) | Arrows / A D | D-pad / left stick |
| Jump (hold for higher) | JUMP | Space / Z / K | A |
| Spin jump | SPIN | X / L | B |
| Run | RUN (hold) | Shift / C / J | X / Y |
| Pause | Pause button (top right) | Enter / Esc / P | Start |

The touch controls are multitouch, so you can hold RUN and a direction while
pressing JUMP. They sit inside the iPhone safe areas. You can change their
size and see-through level, and turn on "always run", in **Settings**. In
portrait orientation, the game asks you to rotate the phone.

## Installing on iPhone

1. Host the `dist/` folder over HTTPS (for example, GitHub Pages; see below).
   Service workers do not run over plain `http://` except on `localhost`, so
   a LAN address such as `http://192.168.x.x:4173` will load but not install
   for offline use.
2. Open the URL in **Safari** (not an in-app browser).
3. Wait for the title screen footer to say **OFFLINE READY**.
4. Tap **Share**, then **Add to Home Screen**, then **Add**.
5. Launch it from the Home Screen icon. It runs full screen in landscape and
   works in Airplane Mode.

## GitHub Pages

`.github/workflows/pages.yml` builds and tests on every push to `main` and on
pull requests. **It never deploys automatically.** To publish:

1. In the repository, go to **Settings → Pages** and set **Source** to
   **GitHub Actions**.
2. Go to **Actions → "Build, test and deploy (manual)" → Run workflow**, tick
   **deploy**, then run it.

All paths are relative (`base: './'`), so the game works from
`https://<user>.github.io/<repo>/`. Note that GitHub Pages sites are public
even when the repository is private (unless you have an Enterprise plan).

## Saves and backups

* There are three save slots. They are stored in IndexedDB on the device
  and are never sent anywhere.
* The game autosaves at checkpoints, at the end of each level, on game
  over, and when the app is hidden or closed.
* **Continue** resumes from the last checkpoint you reached.
* Each save has a version number and a checksum. A backup copy is kept
  automatically, and the game falls back to it if the main copy is damaged.

**Backing up a save (recommended on iPhone).** iOS may clear website data for
apps that have not been opened for several weeks. To protect a save:

1. Go to **Title → SAVE SLOTS → pick a slot → EXPORT BACKUP**.
2. On iPhone this opens the Share sheet. Choose **Save to Files** (or AirDrop
   or Mail). On a computer, a `.json` file is downloaded.

**Restoring a save.** Go to **SAVE SLOTS → pick a slot → IMPORT BACKUP**, then choose the
`.json` file. The file's format and checksum are checked before it replaces
the slot.

## Project layout

```
index.html                 Page shell, touch-control markup, rotate overlay
service-worker.js          Service-worker template (filled in at build time)
public/                    Manifest, icons, generated sprite atlas
assets/characters/         Original sprite sheet (source only; not deployed)
src/engine/                Loop, fixed-step physics, collision, camera, input, audio, renderer
src/entities/              Rishi, enemies, power-up items
src/systems/               Level simulation, levels and validation, saves, progress, reachability
src/gfx/                   Procedural pixel art: tiles, enemies, backgrounds, bitmap font
src/scenes/, src/ui/       Level scene and renderer, title, world map, pause, settings, HUD, touch
src/levels/world1/1-1.json Level data
tools/                     Sprite extraction, icon generation, level validator
tests/unit, tests/e2e      Vitest and Playwright tests
```

### Sprites

`tools/extract_sprites.py` reads the 4 × 3 sprite sheet, separates each pose
by connected-component analysis, and removes the background (the alpha
channel). It scales all frames by the same factor, using nearest-colour
sampling, and aligns them on a shared pivot (feet centred under the head). It
writes `public/assets/characters/rishi_atlas.png` and `rishi_atlas.json`
(12 frames, 50 × 42 cells). The original sheet is never modified, and it is
not part of the deployed build.

### Levels

Levels are JSON files: a tile grid using characters, plus lists of entities
(enemies, coins, checkpoints, signs, goal and decorations).
`npm run validate:levels` checks the structure. It also simulates Rishi's
real jump physics to prove that the goal, every checkpoint and every coin can
be reached. The unit tests run the same validation.

## iPhone behaviour that needs testing on a real device

Phase 1 was tested in desktop Chromium and in Chromium with iPhone emulation
(844 × 390, touch, DPR 3). **It has not been tested on a physical iPhone or
in real Safari.** These behaviours need a manual check on a device:

* Audio starts on the first tap. The ring/silent switch mutes Web Audio.
  Audio resumes after a phone call or after switching apps.
* Layout around the notch or Dynamic Island and the home indicator in both
  landscape directions. The pause button and touch buttons must stay
  reachable.
* Multitouch feel and latency, and that holding buttons doesn't trigger text
  selection, the magnifier, double-tap zoom or the edge-swipe back gesture.
* Add to Home Screen: icon, standalone launch, landscape lock, and the status
  bar.
* Offline launch from the Home Screen in Airplane Mode, and updating to a new
  version after a redeploy.
* IndexedDB persistence in standalone mode (separate storage from Safari) and
  storage eviction after long inactivity.
* EXPORT through the Share sheet (Save to Files) and IMPORT through the file
  picker.
* Frame pacing on 120 Hz ProMotion displays and in Low Power Mode (30 fps).
  Physics is frame-rate independent by design, and the unit tests cover this.
* Rotating mid-game, and the portrait rotate prompt.

## Roadmap

| Phase | Content |
| --- | --- |
| **1 (done)** | Engine, Rishi movement and animation, 4 enemy types, coins, gem blocks, checkpoints, goal, HUD, saves (3 slots, export/import), PWA and offline, touch/keyboard/gamepad, World 1-1, tests |
| 2 | Power-ups: Super Rishi (grow), projectile power, the golden cape glide (uses the existing glide frame), star invincibility, speed boots; `Projectile.js` |
| 3 | Terrain: slopes, moving and falling platforms, springs, pipes and portals, water and swimming, ladders |
| 4 | Rest of World 1 (1-2 … 1-4), World 2 and World 3, each ending in a boss level (`Boss.js`) |
| 5 | Worlds 4–8, secret exits, hidden collectibles |
| 6 | Polish: more music, accessibility options, a time-attack mode, final ending |

Remaining 31 levels, 4 per world:

| World | Name (theme) | Levels |
| --- | --- | --- |
| 1 | Sunny Meadows (meadow) | 1-1 ✔ built; 1-2, 1-3, 1-4 (boss) |
| 2 | Crystal Caverns (cave) | 2-1 … 2-4 |
| 3 | Golden Desert (desert) | 3-1 … 3-4 |
| 4 | Ocean Kingdom (ocean) | 4-1 … 4-4 |
| 5 | Enchanted Forest (forest) | 5-1 … 5-4 |
| 6 | Frost Mountains (snow) | 6-1 … 6-4 |
| 7 | Sky Islands (sky) | 7-1 … 7-4 |
| 8 | Volcanic Fortress (castle) | 8-1 … 8-4 (final boss) |

Each new world also needs its own tileset and background art, plus a music
track. These are added to `KNOWN_THEMES` / `KNOWN_MUSIC` in `LevelManager.js`
so the validator accepts them.

To add a level: create `src/levels/worldN/N-M.json`, then register it in
`LEVELS` in `src/systems/LevelManager.js`. It must pass
`npm run validate:levels`. The world map then unlocks it automatically.
