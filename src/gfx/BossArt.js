import { Painter, shade3, flipCanvas } from './PixelArt.js';

/**
 * Original boss sprites for Worlds 2-8, painted in code. Each boss has the
 * same 9 poses as Thornhorn so the renderer can treat them alike:
 *   walk0 walk1   - standing / walking (flyers: perched)
 *   windup        - telegraph (charge wind-up, aiming a shot, digging)
 *   charge0/1     - charging / sliding (flyers: wing beats)
 *   stun          - dizzy or tired: the moment to stomp
 *   crouch, leap  - jump preparation / in the air
 *   hurt          - just got stomped
 * All face LEFT.
 */

const OUT = '#1c1236';
const POSES = ['walk0', 'walk1', 'windup', 'charge0', 'charge1', 'stun', 'crouch', 'leap', 'hurt'];

function eyes(p, x, y, mood, gap = 6, col = '#ffe14a') {
  for (const ex of [x, x + gap]) {
    if (mood === 'dizzy') {
      p.set(ex, y, '#141024');
      p.set(ex + 2, y, '#141024');
      p.set(ex + 1, y + 1, '#141024');
      p.set(ex, y + 2, '#141024');
      p.set(ex + 2, y + 2, '#141024');
    } else if (mood === 'closed') {
      p.rect(ex, y + 1, 3, 1, '#141024');
    } else {
      p.rect(ex, y, 3, 3, col);
      p.set(ex + (mood === 'angry' ? 0 : 1), y + 1, '#141024');
      if (mood === 'angry') {
        p.set(ex, y - 1, '#141024');
        p.set(ex + 1, y - 1, '#141024');
      }
    }
  }
}

function legs(p, xs, y, h, col, frame) {
  xs.forEach((x, i) => p.rect(x + ((i + frame) % 2 ? 1 : -1), y, 4, h, col));
}

const mood = (pose) => (pose === 'stun' ? 'dizzy' : pose === 'hurt' ? 'closed' : pose === 'windup' || pose.startsWith('charge') ? 'angry' : 'normal');

// ---------------------------------------------------------------- Geodon
function geodon(pose) {
  const p = new Painter(50, 44);
  const squash = pose === 'crouch' ? 4 : 0;
  const by = 22 + squash;
  const f = pose === 'walk1' ? 1 : 0;
  if (pose !== 'leap') legs(p, [12, 30], 36, 6, '#4a4068', f);
  else legs(p, [14, 28], 33, 5, '#4a4068', 0);
  p.ellipse(24, by, 19, 15 - squash / 2, shade3('#a89cc8', '#7a6e98', '#4e446c'));
  // crystal spikes on the back (pulled in when tired)
  const spikes = pose === 'stun' || pose === 'hurt' ? 2 : 9;
  for (const [sx, base] of [[26, by - 13], [34, by - 10], [18, by - 12], [40, by - 4]]) {
    for (let y = 0; y < spikes; y++) {
      const half = Math.max(0, Math.round((y / spikes) * 3));
      for (let dx = -half; dx <= half; dx++) p.set(sx + dx, base - spikes + y, dx < 0 ? '#d8fff4' : dx === 0 ? '#5fe0c8' : '#2a8a80');
    }
  }
  // arms
  const armUp = pose === 'windup' || pose === 'leap';
  p.rect(2, armUp ? by - 14 : by - 2, 7, 12, '#6a5e8a');
  p.rect(2, armUp ? by - 16 : by + 8, 8, 5, '#8a7eaa');
  // face
  eyes(p, 9, by - 6, mood(pose), 7, '#ffe14a');
  p.rect(10, by + 3, 10, 2, '#2a2242');
  if (pose === 'windup') p.rect(10, by + 3, 10, 4, '#2a2242');
  p.outline(OUT);
  return p.toCanvas();
}

// ---------------------------------------------------------------- Kheprax
function kheprax(pose) {
  const p = new Painter(50, 38);
  if (pose === 'stun') {
    // flipped on its back, legs kicking
    p.ellipse(25, 28, 19, 9, shade3('#ffe09a', '#e0a850', '#a8702c'));
    for (let i = 0; i < 6; i++) {
      const x = 12 + i * 5;
      const k = i % 2;
      p.rect(x, 12 + k * 2, 2, 8, '#3a2a1a');
    }
    eyes(p, 8, 26, 'dizzy', 5);
    p.outline(OUT);
    return p.toCanvas();
  }
  const f = pose === 'walk1' || pose === 'charge1' ? 1 : 0;
  const by = pose === 'crouch' || pose === 'windup' ? 22 : 18;
  for (let i = 0; i < 3; i++) {
    const x = 14 + i * 10;
    p.rect(x + (f ? 1 : -1) * (i % 2 ? 1 : -1), by + 8, 3, pose === 'leap' ? 9 : 7, '#3a2a1a');
  }
  p.ellipse(27, by, 18, 11, shade3('#5fe0c8', '#1e8a80', '#0e4a48'));
  // gold bands on the shell
  for (let x = 14; x < 44; x += 7) for (let y = by - 9; y < by + 9; y++) if (p.opaque(x, y)) p.set(x, y, '#ffd84a');
  p.rect(27, by - 10, 1, 20, '#0a3030');
  // head + horn
  p.ellipse(9, by + 2, 6, 6, shade3('#3a6a6a', '#1e4a4a', '#0e2a2a'));
  p.rect(1, by - 4, 3, 6, '#ffd84a');
  p.set(0, by - 5, '#ffd84a');
  eyes(p, 5, by, mood(pose), 4, '#ff6a3a');
  p.outline(OUT);
  return p.toCanvas();
}

// ---------------------------------------------------------------- Pinchwell
function pinchwell(pose) {
  const p = new Painter(56, 44);
  const f = pose === 'walk1' || pose === 'charge1' ? 1 : 0;
  const by = pose === 'crouch' ? 30 : 27;
  for (let i = 0; i < 4; i++) {
    const x = 14 + i * 8;
    p.rect(x + (f ^ i % 2 ? 2 : -1), by + 8, 2, 8, '#c8402a');
  }
  p.ellipse(28, by, 17, 10, shade3('#ffb08a', '#f06a4a', '#b03a2a'));
  for (let x = 16; x < 42; x += 5) p.set(x, by - 6, '#ffd0b8');
  // eye stalks
  p.rect(22, by - 16, 2, 7, '#c8402a');
  p.rect(30, by - 16, 2, 7, '#c8402a');
  eyes(p, 21, by - 19, mood(pose), 8, '#ffffff');
  // claws: up (shooting / slamming), down (tired), forward otherwise
  const up = pose === 'windup' || pose === 'leap';
  const down = pose === 'stun';
  for (const side of [-1, 1]) {
    const cx = 28 + side * 21;
    const cy = up ? by - 18 : down ? by + 12 : by - 2;
    p.ellipse(cx, cy, 6, 5, shade3('#ffb08a', '#f06a4a', '#b03a2a'));
    p.rect(cx - (side < 0 ? 6 : -2), cy - 6, 4, 4, '#f06a4a');
    if (up) for (let y = 0; y < 3; y++) p.set(cx, cy - 8 - y, '#ffffff');
  }
  p.outline(OUT);
  return p.toCanvas();
}

// ---------------------------------------------------------------- owls / birds
function bird(pose, pal) {
  const p = new Painter(48, 40);
  const flying = pose.startsWith('charge') || pose === 'leap';
  const by = 22;
  p.ellipse(24, by, 14, 14, shade3(pal.light, pal.mid, pal.dark));
  p.ellipse(22, by + 5, 8, 7, pal.belly);
  for (let y = by + 1; y < by + 11; y += 3) for (let x = 17; x < 28; x += 3) p.set(x, y, pal.mid);
  // wings
  const wingUp = pose === 'charge0' || pose === 'leap';
  for (const side of [-1, 1]) {
    const wx = 24 + side * 14;
    if (flying) {
      for (let i = 0; i < 12; i++) {
        const y = wingUp ? by - 2 - i : by + 2 + Math.floor(i / 2);
        p.rect(wx + side * Math.floor(i / 2), y, 3, 3, i % 3 ? pal.dark : pal.mid);
      }
    } else p.ellipse(wx - side * 2, by + 2, 4, 9, pal.dark);
  }
  // tufts / crest
  if (pal.crest) {
    for (let i = 0; i < 5; i++) p.set(24 + i - 2, by - 15 - (i % 2) * 2, pal.crest);
    p.rect(26, by - 19, 2, 4, pal.crest);
  } else {
    p.rect(13, by - 15, 3, 5, pal.dark);
    p.rect(32, by - 15, 3, 5, pal.dark);
  }
  // face: big eyes + beak
  const m = mood(pose);
  if (m === 'dizzy' || m === 'closed') eyes(p, 15, by - 6, m, 8);
  else {
    for (const ex of [17, 27]) {
      p.ellipse(ex, by - 5, 4, 4, '#ffffff');
      p.ellipse(ex - 1, by - 5, 2, 2, m === 'angry' ? '#ff3a3a' : '#141024');
    }
    if (m === 'angry') p.rect(13, by - 10, 18, 1, pal.dark);
  }
  p.rect(20, by - 1, 4, 3, pal.beak);
  p.set(21, by + 2, pal.beak);
  // talons
  if (!flying) for (const x of [18, 27]) p.rect(x, by + 13, 4, 3, pal.beak);
  p.outline(OUT);
  return p.toCanvas();
}
const hootshade = (pose) => bird(pose, { light: '#c8a078', mid: '#8a6440', dark: '#5a3e24', belly: '#ecd8b0', beak: '#ffb83a' });
const stormbeak = (pose) => bird(pose, { light: '#9ab8ff', mid: '#5a74e0', dark: '#3a46a8', belly: '#d8e4ff', beak: '#ffd84a', crest: '#ffe14a' });

// ---------------------------------------------------------------- Frostfang
function frostfang(pose) {
  const p = new Painter(48, 46);
  const f = pose === 'walk1' ? 1 : 0;
  const lean = pose.startsWith('charge') ? -3 : 0;
  const by = pose === 'crouch' ? 26 : 22;
  if (pose !== 'leap') legs(p, [14, 28], 36, 8, '#c8d8f0', f);
  p.ellipse(24 + lean, by, 16, 16, (nx, ny, x, y) => ((x + y) % 4 === 0 ? '#d4e2f8' : ny > 0.5 ? '#c4d4ee' : '#ffffff'));
  // face
  p.ellipse(15 + lean, by - 4, 7, 6, '#7aa8e0');
  eyes(p, 11 + lean, by - 7, mood(pose), 6, '#ffffff');
  p.rect(12 + lean, by - 1, 7, 2, '#2a3a6a');
  p.set(13 + lean, by + 1, '#ffffff');
  p.set(17 + lean, by + 1, '#ffffff');
  // horns
  p.rect(14 + lean, by - 17, 2, 5, '#e8d8a8');
  p.rect(28 + lean, by - 17, 2, 5, '#e8d8a8');
  // arms
  const armUp = pose === 'leap' || pose === 'windup';
  p.ellipse(6 + lean, armUp ? by - 12 : by + 6, 5, 7, '#e4eefc');
  p.ellipse(40 + lean, armUp ? by - 12 : by + 6, 5, 7, '#e4eefc');
  p.outline('#24345a');
  return p.toCanvas();
}

// ---------------------------------------------------------------- Magmaw
function magmaw(pose) {
  const p = new Painter(56, 50);
  const f = pose === 'walk1' ? 1 : 0;
  const by = pose === 'crouch' ? 30 : 26;
  const lean = pose.startsWith('charge') ? -3 : 0;
  if (pose !== 'leap') legs(p, [16, 34], 40, 8, '#2a1a1e', f);
  p.ellipse(28 + lean, by, 20, 17, (nx, ny, x, y) => ((x * 3 + y * 5) % 17 === 0 || (x + y * 2) % 23 === 0 ? '#ff8a2a' : ny > 0.4 ? '#2e1c22' : '#4a2c32'));
  // crown
  for (let i = 0; i < 5; i++) p.rect(18 + lean + i * 5, by - 21 - (i % 2 ? 0 : 3), 3, 6 + (i % 2 ? 0 : 3), '#ffd84a');
  p.rect(18 + lean, by - 16, 23, 3, '#e0a820');
  p.set(29 + lean, by - 15, '#ff3a5a');
  // jaw: wide open + fire when aiming
  const open = pose === 'windup' ? 6 : pose === 'hurt' ? 4 : 2;
  p.rect(12 + lean, by + 2, 18, open, '#1a0a0c');
  if (pose === 'windup') p.rect(14 + lean, by + 3, 14, 3, '#ffd84a');
  for (let x = 13; x < 30; x += 4) p.set(x + lean, by + 2, '#ffffff');
  eyes(p, 14 + lean, by - 9, mood(pose), 9, '#ff5a1a');
  // fists
  const armUp = pose === 'leap' || pose === 'windup';
  p.ellipse(7 + lean, armUp ? by - 10 : by + 8, 6, 6, '#3a2228');
  p.ellipse(50 + lean, armUp ? by - 10 : by + 8, 6, 6, '#3a2228');
  p.outline('#120608');
  return p.toCanvas();
}

const PAINTERS = { geodon, kheprax, pinchwell, hootshade, frostfang, stormbeak, magmaw };

export function buildBossSprites() {
  const out = {};
  for (const [name, fn] of Object.entries(PAINTERS)) {
    out[name] = Object.fromEntries(
      POSES.map((pose) => {
        const c = fn(pose);
        return [pose, { left: c, right: flipCanvas(c) }];
      }),
    );
  }
  return out;
}
