# Rishi's Adventure

A 16-bit style side-scrolling platform adventure for iPhone Safari, built as an
installable, offline-capable Progressive Web App (HTML5 Canvas, JavaScript, CSS3,
Web Audio, IndexedDB). All art, music and level design are original; Rishi's
sprites come from `assets/characters/rishi_sprites.png`.

**Status: Phase 3 complete. World 1, Sunny Meadows, is fully playable:**

| Level | Name | What's in it |
| --- | --- | --- |
| 1-1 | Hello Hills | The basics: running, jumping, coins, gem blocks, first enemies |
| 1-2 | Rolling Ridge | Slopes, moving platforms, springs, every power-up, a secret bonus room |
| 1-3 | Treetop Trail | Thorns, treetop canopies to climb, canopy islands, a bramble pit, a hidden tunnel |
| 1-4 | Thornhorn's Keep | A harder approach with a secret 1UP, then the World 1 boss |

Beating the boss clears the world: a **WORLD 1 CLEAR!** screen appears and
World 2 unlocks. The world map shows a medal for each cleared world and how
many levels of each world are done. Worlds 2–8 appear on the map as "coming
soon" (see the roadmap).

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
| Throw a spark (spark flower) | RUN (tap) | Shift / C / J | X / Y |
| Cape: glide / flap | Hold JUMP while falling / SPIN in the air | same | same |
| Pause | Pause button (top right) | Enter / Esc / P | Start |

The touch controls are multitouch, so you can hold RUN and a direction while
pressing JUMP. They sit inside the iPhone safe areas. You can change their
size and see-through level, and turn on "always run", in **Settings**. In
portrait orientation, the game asks you to rotate the phone.

### Power-ups

Power-ups come out of the blue gem blocks; a gem with a symbol shows which
one. Rishi keeps his own look in every form. The striped shirt is never
recoloured: each form gives him a coloured outline instead, and the cape is
drawn behind him.

| Item | Effect |
| --- | --- |
| Sprout (growth) | Green outline. The next hit takes the form away instead of a heart. Also adds a heart. |
| Spark flower | Orange outline. Tap RUN to throw a bouncing spark (at most 2 at a time). Sparks defeat any enemy that is above ground and destroy acorns. |
| Golden leaf (cape) | Gold cape and outline. Hold JUMP while falling to glide. Press SPIN in the air for one flap upward per jump. |
| Shine star | 10 s invincibility: touching enemies defeats them. Rainbow outline and its own music. |
| Zoom shoes | 12 s of 35 % faster running, with after-images. |

Growth, spark and cape are "forms": only one at a time, and a hit removes
the form. The form is saved at checkpoints and carried into the next level.
It is lost when Rishi loses a life. Star and shoes are timed and stack with
a form. The HUD shows the active form and timer bars. While Rishi has any
form, landing from a spin jump drills through the bricks under his feet.

### Enemies

| Enemy | Behaviour | How to beat it |
| --- | --- | --- |
| Grumbug | Walks | Stomp, spin, spark |
| Pricklet | Spiky walker | Spin jump or spark (a plain stomp hurts) |
| Buzzwing | Flies in a wave | Stomp, spin, spark |
| Boingo | Hops | Stomp, spin, spark |
| Shellback | Armoured | Stomp to curl it into a shell, then kick the shell. A rolling shell defeats enemies and breaks blocks. Spin jumping on it defeats it at once. |
| Nutling | Throws acorns at Rishi | Stomp, spin or spark; sparks also destroy acorns |
| Moundmole | Hides underground and bursts out when Rishi is near | Stomp, spin or spark once it is out |

### The World 1 boss: Thornhorn

Thornhorn is a huge rhino beetle with a crown of brambles. It sleeps in its
keep until Rishi walks in. Then the gate slams shut behind him, the camera
locks to the arena, the boss music starts, and a health bar appears.

* **Its moves:** it plods towards Rishi, then scrapes the ground (it shakes
  and snorts) before it **charges**. A charge ends when it slams into a wall,
  and leaves it **dizzy** for a moment. After its first hit it also
  **leaps** at Rishi. The landing sends two **shockwaves** along the floor;
  jump over them.
* **How to hurt it:** stomp or spin-jump on its back. Each stomp is one hit,
  and the dizzy moment after a charge is the safest time. Four sparks also
  make one hit, and so does touching it with the shine star. Touching it any
  other way hurts Rishi.
* It takes 3 hits, and it gets faster after each one. Once beaten, it falls
  away, the exit gate opens, and the goal is just beyond it.
* The ledges in the arena are for dodging. The highest one is out of its
  reach.

A unit test plays the real fight using button presses only, as plain Rishi
with no power-ups, and wins. That shows the fight can be beaten fairly.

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
src/entities/              Rishi, enemies, the boss (Boss.js), platforms, projectiles, power-up items
src/systems/               Level simulation, levels and validation, saves, progress, reachability
src/gfx/                   Procedural pixel art: tiles, enemies, backgrounds, bitmap font
src/scenes/, src/ui/       Level scene and renderer, title, world map, pause, settings, HUD, touch
src/levels/world1/*.json   Level data (1-1 ... 1-4)
tools/                     Sprite extraction, icon generation, level validator
tools/levels/              Python builders that generate the level JSON files (levelkit.py has the shared helpers)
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

Levels are JSON files: a tile grid using characters, plus lists of entities.
`npm run validate:levels` checks the structure. It also runs a
reachability search with Rishi's real jump physics, assuming no power-ups.
That search proves the goal, every checkpoint and every coin can be reached.
It follows platforms, springs and portals, and it never routes Rishi across
thorns. For a boss level it also checks that the arena can be reached; the
exit gate is treated as open, because the boss must be beaten first. The
unit tests run the same validation.

Tile characters:

| Characters | Meaning |
| --- | --- |
| `#` | ground |
| `B` | brick |
| `?` | coin gem |
| `M` | multi-coin gem (several coins) |
| `H` | heart gem |
| `L` | 1UP gem |
| `i` `I` | hidden coin / hidden 1UP block |
| `G` | growth gem |
| `F` | spark gem |
| `C` | cape gem |
| `*` | star gem |
| `Z` | speed gem |
| `/` `\` | steep slopes (45°) |
| `a` `b` and `c` `d` | gentle slopes, up and down (two tiles per slope) |
| `w` | fake wall: looks like ground, but Rishi can walk through it |
| `=` | one-way platform |
| `~` | treetop canopy: a one-way platform made of leaves |
| `t` | tree trunk: scenery only, not solid |
| `x` | thorns: solid, and hurt on touch (Rishi bounces off the top) |
| `!` `\|` | boss gates: `!` is open until the fight starts, `\|` is shut until the boss is beaten |

See `src/engine/Tiles.js` for every character.

Entity types:

* enemies, coins, checkpoints, signs, goal and decorations
* `platform`, with a path of `h`, `v`, `circle` or `fall`, a width in tiles,
  a range or radius, a period and a phase
* `spring`
* `portal`, which has an `id` and a `to`, and is paired with another portal
* `boss`, with a `kind` (`thornhorn`). It needs a level `arena`:
  `{x, w, trigger}` in tiles.
  * The arena must be at least 36 tiles wide, so no screen shows past it.
  * Walking past the `trigger` column starts the fight.
  * The goal must be beyond the arena's exit gate.
  * The last level of each world (N-4) must have a boss.

A level can also have `rooms`: column ranges with their own camera limits and
a cave background, used for bonus rooms. Hidden-wall areas are found
automatically. The first time Rishi walks into one, it shows **SECRET!** and
turns see-through.

Each level is generated by a builder script. The JSON can still be edited by
hand. To regenerate a level, then check it:

```bash
python3 tools/levels/build_1_3.py
```

```bash
npm run validate:levels
```

## iPhone behaviour that needs testing on a real device

Phases 1–3 were tested in desktop Chromium and in Chromium with iPhone
emulation (844 × 390, touch, DPR 3). **They have not been tested on a
physical iPhone or in real Safari.** These behaviours need a manual check on
a device:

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
* Phase 2 controls on touch: tapping RUN while holding a direction to throw
  a spark, holding JUMP to glide, and pressing SPIN in the air to flap.
* Readability on a real screen: the power outlines, the see-through secret
  wall and the HUD timer bars.
* The boss fight on touch: jumping over charges and shockwaves with the touch
  buttons. Also check the screen shake is comfortable, the boss health bar
  can be read, and the boss music starts and stops cleanly.

## Roadmap

The phases follow the project specification.

| Phase | Content |
| --- | --- |
| **1 (done)** | Engine, Rishi movement and animation, 4 enemy types, coins, gem blocks, checkpoints, goal, HUD, saves (3 slots, export/import), PWA and offline, touch/keyboard/gamepad, World 1-1, tests |
| **2 (done)** | Slopes, moving/falling/circling platforms, springs, power-ups (growth, spark, golden cape, star, speed shoes), sparks and acorns, shellback/nutling/moundmole, hidden walls, portals, bonus rooms, World 1-2, tests |
| **3 (done)** | World 1 complete: 1-3 and 1-4, thorns, canopies, boss gates, the Thornhorn boss with arena, health bar and boss music, world-clear screen, world medals, World 2 unlock |
| 4 | Worlds 2–8 with their tilesets, music, and underwater and castle enemies |
| 5 | Polish: more music, accessibility options, a time-attack mode, final ending |
| 6 | iPhone deployment and checks on a real device |

**Not done yet:**

* **Swimming and the underwater enemies** are planned for the Ocean Kingdom
  (Phase 4).
* **Sliding down slopes** is not implemented. It needs a DOWN input, which
  the touch layout does not have yet.
* **Bosses for Worlds 2–8** come with those worlds (Phase 4). `Boss.js` is
  built to take more boss kinds.

Levels, 4 per world (28 still to build):

| World | Name (theme) | Levels |
| --- | --- | --- |
| 1 | Sunny Meadows (meadow) | 1-1 ✔, 1-2 ✔, 1-3 ✔, 1-4 ✔ (boss: Thornhorn) |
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
