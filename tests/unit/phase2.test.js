import { describe, it, expect } from 'vitest';
import { LevelState } from '../../src/systems/LevelState.js';
import { Rishi } from '../../src/entities/Rishi.js';
import { TILE, PLAYER_PHYSICS as P } from '../../src/engine/constants.js';
import { T } from '../../src/engine/Tiles.js';
import { DT, mapOf, controls, runSteps, flatArena, testLevel } from './helpers.js';

const GROUND_Y = 10 * TILE;

function level(entities, rowsFn, extra = {}) {
  const rows = flatArena(rowsFn);
  const ents = [{ type: 'spawn', x: 3, y: 9 }, { type: 'goal', x: 38, y: 9 }, { type: 'checkpoint', id: 'a', x: 30, y: 9 }, ...entities];
  return new LevelState({ ...testLevel(rows, ents), ...extra });
}

function steps(lv, n, ctl = controls()) {
  for (let i = 0; i < n; i++) lv.step(DT, typeof ctl === 'function' ? ctl(i) : ctl);
}

function types(lv) {
  return lv.drainEvents().map((e) => e.type);
}

// ------------------------------------------------------------ platforms
describe('moving platforms', () => {
  it('Rishi lands on a horizontal platform and is carried along with it', () => {
    const lv = level([{ type: 'platform', x: 3, y: 6, w: 3, path: 'h', range: 6, period: 4 }]);
    const p = lv.player;
    p.x = 4 * TILE;
    p.y = 2 * TILE;
    p.onGround = false;
    steps(lv, 40);
    expect(p.riding).toBe(lv.platforms[0]);
    expect(p.bottom).toBeCloseTo(lv.platforms[0].y, 5);
    const offset = p.x - lv.platforms[0].x;
    steps(lv, 60);
    expect(p.riding).toBe(lv.platforms[0]);
    expect(p.x - lv.platforms[0].x).toBeCloseTo(offset, 3); // moved with it
    expect(lv.platforms[0].x).toBeGreaterThan(3 * TILE + 20);
  });

  it('vertical platform carries Rishi up and down without him sinking or floating', () => {
    const lv = level([{ type: 'platform', x: 3, y: 6, w: 3, path: 'v', range: -3, period: 3 }]);
    const p = lv.player;
    p.x = 4 * TILE;
    p.y = 6 * TILE - p.h - 20;
    p.onGround = false;
    steps(lv, 30);
    for (let i = 0; i < 180; i++) {
      steps(lv, 1);
      expect(p.riding).toBe(lv.platforms[0]);
      expect(Math.abs(p.bottom - lv.platforms[0].y)).toBeLessThan(0.01);
    }
  });

  it('platforms are one-way: Rishi jumps up through them from below', () => {
    const lv = level([{ type: 'platform', x: 3, y: 7, w: 3, path: 'h', range: 0.01, period: 10 }]);
    const p = lv.player;
    steps(lv, 2);
    steps(lv, 30, (i) => controls({ jump: true, jumpPressed: i === 0 }));
    steps(lv, 60);
    expect(p.riding).toBe(lv.platforms[0]);
    expect(p.bottom).toBeCloseTo(7 * TILE, 3);
  });

  it('jumping off a platform works like jumping off the ground', () => {
    const lv = level([{ type: 'platform', x: 3, y: 6, w: 3, path: 'h', range: 4, period: 4 }]);
    const p = lv.player;
    p.x = 4 * TILE;
    p.y = 6 * TILE - p.h - 2;
    steps(lv, 20);
    expect(p.riding).not.toBeNull();
    const y0 = p.bottom;
    steps(lv, 20, (i) => controls({ jump: true, jumpPressed: i === 0 }));
    expect(p.riding).toBeNull();
    expect(p.bottom).toBeLessThan(y0 - 40);
  });

  it('a falling platform drops after being stood on and respawns later', () => {
    const lv = level([{ type: 'platform', x: 3, y: 6, w: 2, path: 'fall' }]);
    const pl = lv.platforms[0];
    const p = lv.player;
    p.x = 3.5 * TILE;
    p.y = 6 * TILE - p.h - 2;
    steps(lv, 10);
    expect(p.riding).toBe(pl);
    steps(lv, 30);
    expect(pl.state).toBe('falling');
    expect(pl.y).toBeGreaterThan(6 * TILE);
    steps(lv, 60);
    expect(p.onGround).toBe(true); // rode it down, then landed on the floor
    expect(p.bottom).toBe(GROUND_Y);
    steps(lv, 60 * 6);
    expect(pl.state).toBe('idle');
    expect(pl.y).toBe(6 * TILE);
  });
});

// -------------------------------------------------------------- springs
describe('springboards', () => {
  const setup = () => {
    const lv = level([{ type: 'spring', x: 8, y: 9 }]);
    const p = lv.player;
    p.x = 8 * TILE + 1;
    p.y = 3 * TILE;
    p.onGround = false;
    return lv;
  };

  it('bounce Rishi much higher than a jump when JUMP is held', () => {
    const lv = setup();
    let minY = Infinity;
    let sprung = false;
    for (let i = 0; i < 180; i++) {
      lv.step(DT, controls({ jump: true }));
      if (types(lv).includes('spring')) sprung = true;
      if (sprung) minY = Math.min(minY, lv.player.bottom);
    }
    expect(sprung).toBe(true);
    const springTop = 10 * TILE - 12;
    const height = springTop - minY;
    expect(height).toBeGreaterThan(150); // ~ 560^2 / (2*900) = 174
    expect(height).toBeGreaterThan((P.jumpVelocity ** 2 / (2 * P.gravity)) * 2.5);
  });

  it('give a small bounce without JUMP held', () => {
    const lv = setup();
    let minY = Infinity;
    let sprung = false;
    for (let i = 0; i < 180; i++) {
      lv.step(DT, controls());
      if (types(lv).includes('spring')) sprung = true;
      if (sprung) minY = Math.min(minY, lv.player.bottom);
    }
    expect(sprung).toBe(true);
    expect(10 * TILE - 12 - minY).toBeLessThan(90);
  });
});

// -------------------------------------------------------------- power-ups
describe('power-ups', () => {
  const withBlock = (ch) =>
    level([], (r) => {
      r[6] = '.'.repeat(5) + ch + '.'.repeat(34);
    });

  for (const [ch, kind] of [['G', 'growth'], ['F', 'spark'], ['C', 'cape'], ['*', 'star'], ['Z', 'speed']]) {
    it(`"${ch}" block releases a ${kind} item that Rishi can collect`, () => {
      const lv = withBlock(ch);
      const p = lv.player;
      p.x = 5 * TILE + 1;
      steps(lv, 2);
      steps(lv, 30, (i) => controls({ jump: true, jumpPressed: i === 0 }));
      expect(lv.map.get(5, 6)).toBe(T.USED);
      expect(lv.items[0].kind).toBe(kind);
      if (kind === 'spark') {
        // the Spark Flower stays on top of its block: stand on the block
        steps(lv, 60);
        p.x = 5 * TILE + 1;
        p.y = 6 * TILE - p.h - 1;
        p.vy = 0;
      }
      // chase the item until collected
      let got = false;
      for (let i = 0; i < 600 && !got; i++) {
        const it = lv.items[0];
        const dir = it.x + it.w / 2 < p.cx - 2 ? 'left' : it.x + it.w / 2 > p.cx + 2 ? 'right' : null;
        lv.step(DT, controls(dir ? { [dir]: true } : {}));
        got = lv.drainEvents().some((e) => e.type === 'powerup' && e.kind === kind);
      }
      expect(got).toBe(true);
      if (kind === 'star') expect(p.starT).toBeGreaterThan(0);
      else if (kind === 'speed') expect(p.speedT).toBeGreaterThan(0);
      else expect(p.power).toBe(kind);
    });
  }

  it('a power form absorbs one hit instead of a heart', () => {
    const p = new Rishi(0, 0);
    p.givePower('growth');
    expect(p.hurt()).toBe('powerdown');
    expect(p.power).toBeNull();
    expect(p.hearts).toBe(P.maxHearts);
    p.invulnT = 0;
    expect(p.hurt()).toBe('hurt');
    expect(p.hearts).toBe(P.maxHearts - 1);
  });

  it('growth never replaces a better form', () => {
    const p = new Rishi(0, 0);
    p.givePower('cape');
    p.givePower('growth');
    expect(p.power).toBe('cape');
  });

  it('spark power throws at most 2 sparks; a spark defeats an enemy', () => {
    const lv = level([{ type: 'enemy', kind: 'grumbug', x: 12, y: 9 }]);
    const p = lv.player;
    p.power = 'spark';
    for (let i = 0; i < 40; i++) lv.step(DT, controls({ runPressed: i % 4 === 0 }));
    let maxLive = 0;
    for (let i = 0; i < 40; i++) {
      lv.step(DT, controls({ runPressed: true }));
      maxLive = Math.max(maxLive, lv.projectiles.filter((q) => q.alive && q.kind === 'spark').length);
    }
    expect(maxLive).toBe(2);
    steps(lv, 90, (i) => controls({ runPressed: i % 20 === 0 }));
    expect(lv.enemies[0].alive).toBe(false);
  });

  it('without the spark power, RUN throws nothing', () => {
    const lv = level([]);
    steps(lv, 10, controls({ runPressed: true, run: true }));
    expect(lv.projectiles.length).toBe(0);
  });

  it('golden cape: holding JUMP while falling glides at a slow fall speed', () => {
    const map = mapOf(flatArena());
    const p = Rishi.atFeet(5 * TILE, GROUND_Y);
    p.onGround = true;
    p.power = 'cape';
    runSteps(p, map, 2, controls());
    p.update(DT, controls({ jump: true, jumpPressed: true, right: true }), map, []);
    let maxFallWhileGliding = 0;
    let glided = 0;
    for (let i = 0; i < 200 && !p.onGround; i++) {
      p.update(DT, controls({ jump: true, right: true }), map, []);
      if (p.gliding) {
        glided++;
        if (glided > 20) maxFallWhileGliding = Math.max(maxFallWhileGliding, p.vy);
      }
    }
    expect(glided).toBeGreaterThan(30);
    expect(maxFallWhileGliding).toBeLessThanOrEqual(P.capeGlideFall);
    expect(p.animationFrame().frame === 'glide' || p.onGround).toBe(true);
  });

  it('golden cape: SPIN in mid-air gives exactly one extra flap per jump', () => {
    const map = mapOf(flatArena());
    const p = Rishi.atFeet(5 * TILE, GROUND_Y);
    p.onGround = true;
    p.power = 'cape';
    runSteps(p, map, 2, controls());
    p.update(DT, controls({ jump: true, jumpPressed: true }), map, []);
    runSteps(p, map, 24, controls({ jump: true }));
    expect(p.onGround).toBe(false);
    const ev = [];
    p.update(DT, controls({ spin: true, spinPressed: true }), map, ev);
    expect(ev).toContain('flutter');
    expect(p.vy).toBeLessThan(0);
    const ev2 = [];
    runSteps(p, map, 10, controls());
    p.update(DT, controls({ spin: true, spinPressed: true }), map, ev2);
    expect(ev2).not.toContain('flutter');
  });

  it('without the cape, holding JUMP does not glide', () => {
    const map = mapOf(flatArena());
    const p = Rishi.atFeet(5 * TILE, GROUND_Y);
    p.onGround = true;
    runSteps(p, map, 2, controls());
    p.update(DT, controls({ jump: true, jumpPressed: true }), map, []);
    let maxV = 0;
    for (let i = 0; i < 120 && !p.onGround; i++) {
      p.update(DT, controls({ jump: true }), map, []);
      maxV = Math.max(maxV, p.vy);
      expect(p.gliding).toBe(false);
    }
    expect(maxV).toBeGreaterThan(P.capeGlideFall * 3);
  });

  it('star: enemies are defeated on contact and Rishi takes no damage, then it wears off', () => {
    const lv = level([{ type: 'enemy', kind: 'pricklet', x: 7, y: 9 }]);
    const p = lv.player;
    p.givePower('star');
    steps(lv, 90, controls({ right: true }));
    expect(lv.enemies[0].alive).toBe(false);
    expect(p.hearts).toBe(P.maxHearts);
    steps(lv, 60 * P.starTime);
    expect(p.starT).toBe(0);
  });

  it('speed shoes raise top speed for a while', () => {
    const map = mapOf(flatArena());
    const a = Rishi.atFeet(2 * TILE, GROUND_Y);
    const b = Rishi.atFeet(2 * TILE, GROUND_Y);
    a.onGround = b.onGround = true;
    b.givePower('speed');
    runSteps(a, map, 60, controls({ right: true, run: true }));
    runSteps(b, map, 60, controls({ right: true, run: true }));
    expect(a.vx).toBe(P.runSpeed);
    expect(b.vx).toBeCloseTo(P.runSpeed * P.speedBoost, 5);
    runSteps(b, map, 60 * P.speedTime, controls());
    expect(b.speedT).toBe(0);
  });
});

// -------------------------------------------------------- advanced enemies
describe('advanced enemies', () => {
  it('shellback: stomp curls it into a shell, touching the shell kicks it, the rolling shell knocks out other enemies', () => {
    const lv = level([
      { type: 'enemy', kind: 'shellback', x: 6, y: 9 },
      { type: 'enemy', kind: 'grumbug', x: 20, y: 9 },
    ]);
    const p = lv.player;
    const shell = lv.enemies[0];
    const bug = lv.enemies[1];
    // drop onto it
    p.x = shell.x;
    p.y = 4 * TILE;
    p.onGround = false;
    lv.enemies.forEach((e) => e.activate(p.x));
    for (let i = 0; i < 60 && shell.mode === 'walk'; i++) lv.step(DT, controls());
    expect(shell.mode).toBe('shell');
    expect(shell.alive).toBe(true);
    steps(lv, 40);
    // walk into the shell from the left: kicks it to the right
    p.x = shell.x - 20;
    p.y = GROUND_Y - p.h;
    for (let i = 0; i < 60 && shell.mode === 'shell'; i++) lv.step(DT, controls({ right: true }));
    expect(shell.mode).toBe('roll');
    expect(shell.dir).toBe(1);
    expect(p.hearts).toBe(P.maxHearts); // kicking does not hurt
    for (let i = 0; i < 120 && bug.alive; i++) lv.step(DT, controls());
    expect(bug.alive).toBe(false);
  });

  it('shellback: a rolling shell hurts Rishi; a spin jump defeats it', () => {
    const lv = level([{ type: 'enemy', kind: 'shellback', x: 12, y: 9 }]);
    const p = lv.player;
    const s = lv.enemies[0];
    s.activate(p.x);
    s.curl();
    s.kick(s.cx + 10); // rolls left toward Rishi
    s.kickGrace = 0;
    for (let i = 0; i < 120 && p.hearts === P.maxHearts; i++) lv.step(DT, controls());
    expect(p.hearts).toBe(P.maxHearts - 1);

    const lv2 = level([{ type: 'enemy', kind: 'shellback', x: 6, y: 9 }]);
    const p2 = lv2.player;
    const s2 = lv2.enemies[0];
    s2.activate(p2.x);
    p2.x = s2.x;
    p2.y = 4 * TILE;
    p2.onGround = false;
    p2.spinning = true;
    for (let i = 0; i < 60 && s2.state === 'alive'; i++) lv2.step(DT, controls({ spin: true }));
    expect(s2.state).toBe('gone');
  });

  it('shellback uncurls after a while', () => {
    const lv = level([{ type: 'enemy', kind: 'shellback', x: 20, y: 9 }]);
    const s = lv.enemies[0];
    s.activate(0);
    s.curl();
    steps(lv, 60 * 7);
    expect(s.mode).toBe('walk');
  });

  it('nutling lobs acorns at Rishi that hurt him', () => {
    const lv = level([{ type: 'enemy', kind: 'nutling', x: 12, y: 9 }]);
    const p = lv.player;
    let thrown = false;
    for (let i = 0; i < 60 * 6 && p.hearts === P.maxHearts; i++) {
      lv.step(DT, controls());
      if (types(lv).includes('throw')) thrown = true;
    }
    expect(thrown).toBe(true);
    expect(p.hearts).toBe(P.maxHearts - 1);
  });

  it('nutling acorns are destroyed by sparks', () => {
    const lv = level([{ type: 'enemy', kind: 'nutling', x: 14, y: 9 }]);
    lv.player.power = 'spark';
    const acorn = lv.spawnProjectile('acorn', 9 * TILE, GROUND_Y - 6, -40, 0);
    acorn.vy = -1;
    steps(lv, 1, controls({ runPressed: true }));
    steps(lv, 30);
    expect(acorn.alive).toBe(false);
  });

  it('moundmole hides underground until Rishi is near, then chases him and can be stomped', () => {
    const lv = level([{ type: 'enemy', kind: 'moundmole', x: 14, y: 9 }]);
    const p = lv.player;
    const m = lv.enemies[0];
    steps(lv, 30);
    expect(m.mode).toBe('buried');
    expect(m.harmless).toBe(true);
    // walk close
    for (let i = 0; i < 240 && m.mode === 'buried'; i++) lv.step(DT, controls({ right: true }));
    expect(['emerging', 'normal']).toContain(m.mode);
    steps(lv, 60);
    expect(m.mode).toBe('normal');
    expect(m.dir).toBe(p.cx < m.cx ? -1 : 1);
    // stomp it
    p.x = m.x;
    p.y = m.y - 60;
    p.vy = 100;
    p.onGround = false;
    for (let i = 0; i < 60 && m.alive; i++) lv.step(DT, controls());
    expect(m.alive).toBe(false);
  });
});

// ------------------------------------------------- secrets and portals
describe('secret passages and portals', () => {
  it('fake walls look solid but Rishi walks through them, finding a secret', () => {
    const lv = level([], (r) => {
      for (let y = 6; y < 10; y++) r[y] = '.'.repeat(10) + 'wwww' + '.'.repeat(26);
    });
    const p = lv.player;
    let secret = false;
    for (let i = 0; i < 180; i++) {
      lv.step(DT, controls({ right: true }));
      if (types(lv).includes('secret')) secret = true;
    }
    expect(p.x).toBeGreaterThan(14 * TILE);
    expect(secret).toBe(true);
    expect(lv.secretsFound.size).toBe(1);
  });

  it('a portal warps Rishi to its partner (and not straight back)', () => {
    const lv = level([
      { type: 'portal', id: 'p1', to: 'p2', x: 8, y: 9 },
      { type: 'portal', id: 'p2', to: 'p1', x: 26, y: 9 },
    ]);
    const p = lv.player;
    let warped = false;
    for (let i = 0; i < 180 && !warped; i++) {
      lv.step(DT, controls({ right: true }));
      if (types(lv).includes('warped')) warped = true;
    }
    expect(warped).toBe(true);
    expect(Math.abs(p.cx - (26 * TILE + 8))).toBeLessThan(2);
    steps(lv, 120);
    expect(Math.abs(p.cx - (26 * TILE + 8))).toBeLessThan(2); // stayed: not bounced back
    // walk out and back in: warps again
    steps(lv, 30, controls({ left: true }));
    let again = false;
    for (let i = 0; i < 120 && !again; i++) {
      lv.step(DT, controls({ right: true }));
      if (types(lv).includes('warp')) again = true;
    }
    expect(again).toBe(true);
  });

  it('rooms give the camera separate bounds', () => {
    const lv = level([], null, { rooms: [{ id: 'bonus', x: 30, w: 10, bg: 'cave' }] });
    expect(lv.roomAt(5 * TILE)).toMatchObject({ x0: 0, x1: 30 * TILE });
    expect(lv.roomAt(33 * TILE)).toMatchObject({ x0: 30 * TILE, x1: 40 * TILE, bg: 'cave' });
  });
});
