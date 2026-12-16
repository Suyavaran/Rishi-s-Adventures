import { SONGS, compileSong, midiToFreq, variationFor, fillDrum } from './music.js';

const FILL_EVENTS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ step: 0, drum: fillDrum(i), len: 1 }));

/**
 * Web Audio chiptune engine: original synthesized music + sound effects.
 * No audio files needed (works offline, tiny download).
 *
 * iOS: audio can only start inside a user gesture, so unlock() must be called
 * from a touch/click/key handler. The context is suspended when the app is
 * backgrounded and resumed when it returns.
 */
/** Fixed stereo positions sound effects are routed to. */
const PAN_POSITIONS = [-0.7, -0.4, 0, 0.4, 0.7];

/** Room echo settings: send level, delay (s), feedback, tone (low-pass Hz). */
export const ROOMS = {
  none: { send: 0, delay: 0.12, feedback: 0, tone: 4000 },
  cave: { send: 0.22, delay: 0.16, feedback: 0.38, tone: 2600 },
  underwater: { send: 0.28, delay: 0.11, feedback: 0.45, tone: 900 },
  hall: { send: 0.16, delay: 0.21, feedback: 0.3, tone: 3000 },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicVolume = 0.6;
    this.sfxVolume = 0.8;
    this.song = null;
    this.songName = null;
    this.timer = null;
    this.compiled = {};
    for (const [k, s] of Object.entries(SONGS)) this.compiled[k] = compileSong(s);
    this.unlocked = false;
    this.wantMusic = null;
  }

  /** Must run inside a user-gesture handler (iOS requirement). */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.buildGraph();
        this.applyVolumes();
        this.noise = this.makeNoise();
        this.pulse = this.makePulseWave(0.25);
        this.pulse12 = this.makePulseWave(0.125);
      }
      if (this.ctx.state !== 'running') this.ctx.resume();
      // play one silent sample: unlocks audio on older iOS versions
      const b = this.ctx.createBuffer(1, 1, 22050);
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.connect(this.ctx.destination);
      s.start(0);
      this.unlocked = true;
      if (this.wantMusic && !this.timer) this.playMusic(this.wantMusic);
    } catch (e) {
      console.warn('audio unlock failed', e);
    }
  }

  /**
   * musicBus, sfxBus -> master -> muffle (low-pass, closes while paused) -> out.
   * Both buses also feed a room echo (a filtered feedback delay) whose amount
   * depends on where Rishi is: caves, underwater and the fortress echo.
   * Sound effects go through one of a few fixed stereo panners, chosen by
   * where on screen the sound happens (no nodes are created per pan).
   */
  buildGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.master.connect(this.muffle).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // room echo
    this.roomIn = ctx.createGain();
    this.roomIn.gain.value = 0;
    this.roomDelay = ctx.createDelay(1);
    this.roomTone = ctx.createBiquadFilter();
    this.roomTone.type = 'lowpass';
    this.roomFb = ctx.createGain();
    this.musicBus.connect(this.roomIn);
    this.sfxBus.connect(this.roomIn);
    this.roomIn.connect(this.roomDelay);
    this.roomDelay.connect(this.roomTone);
    this.roomTone.connect(this.roomFb).connect(this.roomDelay);
    this.roomTone.connect(this.master);
    this.setRoom(this.roomName || 'none');
    // stereo positions
    this.panners = [];
    if (ctx.createStereoPanner) {
      for (const pos of PAN_POSITIONS) {
        const pn = ctx.createStereoPanner();
        pn.pan.value = pos;
        pn.connect(this.sfxBus);
        this.panners.push(pn);
      }
    }
    this.out = this.sfxBus;
  }

  /** Echo for the place Rishi is in: 'none' | 'cave' | 'underwater' | 'hall'. */
  setRoom(name) {
    this.roomName = ROOMS[name] ? name : 'none';
    if (!this.ctx) return;
    const r = ROOMS[this.roomName];
    const t = this.ctx.currentTime;
    this.roomIn.gain.setTargetAtTime(r.send, t, 0.1);
    this.roomDelay.delayTime.setTargetAtTime(r.delay, t, 0.05);
    this.roomFb.gain.setTargetAtTime(r.feedback, t, 0.1);
    this.roomTone.frequency.setTargetAtTime(r.tone, t, 0.1);
  }

  /** Paused: the whole mix sounds muffled and quieter, as if behind a door. */
  setMuffled(on) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.muffle.frequency.setTargetAtTime(on ? 650 : 20000, t, 0.05);
    this.master.gain.setTargetAtTime(on ? 0.6 : 1, t, 0.05);
  }

  /** Where the next sound effects happen, -1 (left) .. 1 (right). */
  setPan(p) {
    if (!this.ctx || !this.panners || !this.panners.length || !(Math.abs(p) > 0.08)) {
      this.out = this.sfxBus;
      return;
    }
    let best = 0;
    for (let i = 1; i < PAN_POSITIONS.length; i++) if (Math.abs(PAN_POSITIONS[i] - p) < Math.abs(PAN_POSITIONS[best] - p)) best = i;
    this.out = this.panners[best];
  }

  setVolumes(music, sfx) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.musicVolume * 0.9, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.sfxVolume, t, 0.02);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  makeNoise() {
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    return buf;
  }

  makePulseWave(duty) {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return this.ctx.createPeriodicWave(real, imag);
  }

  // ------------------------------------------------------------ primitives

  tone({ type = 'square', wave, freq, freqEnd, start = 0, dur = 0.1, vol = 0.2, attack = 0.004, release = 0.04, bus, vibrato = 0 }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    if (wave) osc.setPeriodicWave(wave);
    else osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.setValueAtTime(vol, t0 + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 18;
      lg.gain.value = vibrato;
      lfo.connect(lg).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.02);
    }
    osc.connect(g).connect(bus || this.out || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noiseBurst({ start = 0, dur = 0.1, vol = 0.2, filter = 'lowpass', freq = 2000, q = 1, bus }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(bus || this.out || this.sfxBus);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  // ------------------------------------------------------------------- sfx

  /** Play a sound effect. `chain` raises the pitch of stomp/kick combos. */
  play(name, chain = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const P = this.pulse;
    const up = Math.pow(2, Math.min(Math.max(0, chain - 1), 7) / 6); // a whole tone per combo step
    switch (name) {
      case 'jump':
        this.tone({ wave: P, freq: 300, freqEnd: 820, dur: 0.14, vol: 0.12 });
        break;
      case 'spin':
        this.tone({ wave: P, freq: 500, freqEnd: 1400, dur: 0.08, vol: 0.09 });
        this.tone({ wave: P, freq: 500, freqEnd: 1400, start: 0.08, dur: 0.08, vol: 0.07 });
        this.noiseBurst({ dur: 0.2, vol: 0.06, filter: 'bandpass', freq: 3000, q: 2 });
        break;
      case 'coin':
        this.tone({ wave: P, freq: 988, dur: 0.06, vol: 0.1 });
        this.tone({ wave: P, freq: 1319, start: 0.06, dur: 0.28, vol: 0.1, release: 0.22 });
        break;
      case 'stomp':
        this.tone({ type: 'square', freq: 260 * up, freqEnd: 90 * up, dur: 0.1, vol: 0.14 });
        if (chain > 1) this.tone({ wave: P, freq: 880 * up, dur: 0.07, vol: 0.06, start: 0.03 });
        this.noiseBurst({ dur: 0.05, vol: 0.12, freq: 1200 });
        break;
      case 'kick':
      case 'spinkill':
        this.noiseBurst({ dur: 0.14, vol: 0.16, freq: 2500 });
        this.tone({ type: 'triangle', freq: 700 * up, freqEnd: 160 * up, dur: 0.16, vol: 0.2 });
        break;
      case 'break':
        this.noiseBurst({ dur: 0.25, vol: 0.22, freq: 900 });
        this.tone({ type: 'square', freq: 140, freqEnd: 60, dur: 0.15, vol: 0.1 });
        break;
      case 'thud':
        this.tone({ type: 'triangle', freq: 140, freqEnd: 70, dur: 0.08, vol: 0.25 });
        break;
      case 'itempop':
        this.tone({ wave: P, freq: 260, freqEnd: 780, dur: 0.3, vol: 0.09, vibrato: 30 });
        break;
      case 'reveal':
        this.tone({ wave: P, freq: 660, dur: 0.05, vol: 0.08 });
        this.tone({ wave: P, freq: 990, start: 0.05, dur: 0.08, vol: 0.08 });
        break;
      case 'powerup':
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.045, dur: 0.07, vol: 0.09 }));
        break;
      case '1up':
        [1319, 1568, 2637, 2093, 2349, 3136].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.08, dur: 0.09, vol: 0.08 }));
        break;
      case 'hurt':
        this.tone({ type: 'square', freq: 520, freqEnd: 140, dur: 0.35, vol: 0.12, vibrato: 40 });
        break;
      case 'checkpoint':
        [784, 1047, 1319, 1568].forEach((f, i) => {
          this.tone({ type: 'triangle', freq: f, start: i * 0.07, dur: 0.3, vol: 0.18, release: 0.25 });
          this.tone({ wave: this.pulse12, freq: f * 2, start: i * 0.07, dur: 0.12, vol: 0.04 });
        });
        break;
      case 'skid':
        this.noiseBurst({ dur: 0.16, vol: 0.07, filter: 'bandpass', freq: 2600, q: 3 });
        this.tone({ type: 'square', freq: 1500, freqEnd: 1100, dur: 0.12, vol: 0.025 });
        break;
      case 'bonk':
        this.tone({ type: 'triangle', freq: 220, freqEnd: 110, dur: 0.07, vol: 0.18 });
        break;
      case 'speedend':
        [988, 784, 587].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.06, dur: 0.06, vol: 0.06 }));
        break;
      case 'flamewarn':
        this.noiseBurst({ dur: 0.3, vol: 0.04, filter: 'bandpass', freq: 900, q: 4 });
        break;
      case 'flame':
        this.noiseBurst({ dur: 0.5, vol: 0.12, filter: 'lowpass', freq: 1400 });
        this.tone({ type: 'sawtooth', freq: 90, freqEnd: 60, dur: 0.4, vol: 0.05 });
        break;
      case 'blub':
        this.tone({ type: 'sine', freq: 180, freqEnd: 420, dur: 0.12, vol: 0.12 });
        this.tone({ type: 'sine', freq: 260, freqEnd: 520, start: 0.08, dur: 0.08, vol: 0.06 });
        break;
      case 'gust':
        this.noiseBurst({ dur: 0.9, vol: 0.06, filter: 'bandpass', freq: 500, q: 0.8 });
        this.noiseBurst({ start: 0.2, dur: 0.7, vol: 0.04, filter: 'bandpass', freq: 900, q: 1.2 });
        break;
      case 'land':
        this.noiseBurst({ dur: 0.05, vol: 0.05, freq: 600 });
        break;
      case 'pause':
        this.tone({ wave: P, freq: 880, dur: 0.06, vol: 0.08 });
        this.tone({ wave: P, freq: 660, start: 0.07, dur: 0.08, vol: 0.08 });
        break;
      case 'menu':
        this.tone({ wave: P, freq: 740, dur: 0.04, vol: 0.06 });
        break;
      case 'select':
        this.tone({ wave: P, freq: 880, dur: 0.05, vol: 0.08 });
        this.tone({ wave: P, freq: 1320, start: 0.05, dur: 0.1, vol: 0.08 });
        break;
      case 'error':
        this.tone({ type: 'square', freq: 180, dur: 0.15, vol: 0.08 });
        break;
      // ---- Phase 2
      case 'sparkthrow':
        this.tone({ wave: P, freq: 1200, freqEnd: 400, dur: 0.09, vol: 0.09 });
        this.noiseBurst({ dur: 0.06, vol: 0.05, filter: 'highpass', freq: 3000 });
        break;
      case 'throw':
        this.tone({ type: 'triangle', freq: 420, freqEnd: 820, dur: 0.1, vol: 0.12 });
        break;
      case 'acornbreak':
      case 'fizzle':
        this.noiseBurst({ dur: 0.08, vol: 0.08, freq: 1800 });
        break;
      case 'flutter':
        this.tone({ wave: P, freq: 600, freqEnd: 1200, dur: 0.1, vol: 0.08 });
        this.noiseBurst({ dur: 0.18, vol: 0.06, filter: 'bandpass', freq: 1500, q: 1 });
        break;
      case 'glide':
        this.noiseBurst({ dur: 0.3, vol: 0.04, filter: 'bandpass', freq: 900, q: 0.8 });
        break;
      case 'spring':
        this.tone({ type: 'triangle', freq: 180, freqEnd: 900, dur: 0.22, vol: 0.2, vibrato: 60 });
        break;
      case 'powerdown':
        [988, 784, 659, 523, 392].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.05, dur: 0.07, vol: 0.09 }));
        break;
      case 'shellkick':
        this.tone({ type: 'square', freq: 220, freqEnd: 440, dur: 0.06, vol: 0.14 });
        this.noiseBurst({ dur: 0.05, vol: 0.12, freq: 1500 });
        break;
      case 'rumble':
        this.noiseBurst({ dur: 0.45, vol: 0.12, freq: 250 });
        break;
      case 'burst':
        this.noiseBurst({ dur: 0.15, vol: 0.15, freq: 700 });
        break;
      case 'secret':
        [659, 622, 523, 415, 440, 659, 831, 1047].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.07, dur: 0.08, vol: 0.08 }));
        break;
      case 'warp':
        this.tone({ wave: P, freq: 200, freqEnd: 1600, dur: 0.45, vol: 0.08, vibrato: 50 });
        break;
      case 'warped':
        this.tone({ wave: P, freq: 1600, freqEnd: 300, dur: 0.3, vol: 0.07, vibrato: 50 });
        break;
      // ---- Phase 3: boss + gates
      case 'bossroar':
        this.tone({ type: 'sawtooth', freq: 110, freqEnd: 70, dur: 0.7, vol: 0.12, vibrato: 18 });
        this.noiseBurst({ dur: 0.5, vol: 0.1, freq: 500 });
        break;
      case 'bosscharge':
        this.tone({ type: 'square', freq: 90, freqEnd: 180, dur: 0.25, vol: 0.1 });
        break;
      case 'bossbonk':
        this.noiseBurst({ dur: 0.35, vol: 0.24, freq: 400 });
        this.tone({ type: 'triangle', freq: 160, freqEnd: 40, dur: 0.35, vol: 0.25 });
        break;
      case 'bossleap':
        this.tone({ type: 'square', freq: 120, freqEnd: 420, dur: 0.22, vol: 0.09 });
        break;
      case 'bossquake':
        this.noiseBurst({ dur: 0.45, vol: 0.26, freq: 250 });
        this.tone({ type: 'triangle', freq: 90, freqEnd: 30, dur: 0.45, vol: 0.28 });
        break;
      case 'bosshit':
        this.tone({ type: 'square', freq: 520, freqEnd: 130, dur: 0.25, vol: 0.14 });
        this.noiseBurst({ dur: 0.12, vol: 0.14, freq: 1800 });
        break;
      case 'bosschip':
        this.tone({ wave: P, freq: 900, freqEnd: 500, dur: 0.07, vol: 0.07 });
        break;
      case 'bossdefeat':
        [330, 262, 196, 147, 110].forEach((f, i) => this.tone({ type: 'square', freq: f, freqEnd: f * 0.7, start: i * 0.12, dur: 0.14, vol: 0.12 }));
        this.noiseBurst({ dur: 0.8, vol: 0.2, freq: 600 });
        break;
      case 'gateclose':
        this.noiseBurst({ dur: 0.3, vol: 0.22, freq: 300 });
        this.tone({ type: 'square', freq: 70, freqEnd: 50, dur: 0.3, vol: 0.14 });
        break;
      // Phase 4
      case 'splash':
        this.noiseBurst({ dur: 0.3, vol: 0.16, filter: 'bandpass', freq: 900, q: 0.8 });
        this.tone({ type: 'sine', freq: 300, freqEnd: 700, dur: 0.12, vol: 0.08 });
        break;
      case 'swim':
        this.tone({ type: 'sine', freq: 420, freqEnd: 620, dur: 0.1, vol: 0.09 });
        this.noiseBurst({ dur: 0.1, vol: 0.05, filter: 'bandpass', freq: 1500, q: 2 });
        break;
      case 'climb':
        this.noiseBurst({ dur: 0.06, vol: 0.06, filter: 'highpass', freq: 3000 });
        break;
      case 'bounce':
        this.tone({ type: 'triangle', freq: 200, freqEnd: 900, dur: 0.22, vol: 0.2, vibrato: 25 });
        break;
      case 'clank':
        this.tone({ type: 'square', freq: 1200, freqEnd: 900, dur: 0.12, vol: 0.08 });
        this.noiseBurst({ dur: 0.12, vol: 0.12, filter: 'highpass', freq: 4000 });
        break;
      case 'shatter':
        this.noiseBurst({ dur: 0.3, vol: 0.18, filter: 'highpass', freq: 2500 });
        this.tone({ wave: P, freq: 1800, freqEnd: 900, dur: 0.15, vol: 0.05 });
        break;
      case 'crush':
        this.tone({ type: 'triangle', freq: 90, freqEnd: 40, dur: 0.3, vol: 0.35 });
        this.noiseBurst({ dur: 0.35, vol: 0.22, freq: 500 });
        break;
      case 'lavaburn':
        this.noiseBurst({ dur: 0.5, vol: 0.2, filter: 'bandpass', freq: 1200, q: 0.6 });
        this.tone({ type: 'square', freq: 600, freqEnd: 120, dur: 0.4, vol: 0.1 });
        break;
      case 'sandsink':
        this.noiseBurst({ dur: 0.6, vol: 0.14, freq: 600 });
        break;
      case 'bossshoot':
        this.tone({ wave: P, freq: 700, freqEnd: 300, dur: 0.18, vol: 0.1 });
        break;
      case 'bossslam':
        this.tone({ type: 'triangle', freq: 120, freqEnd: 40, dur: 0.4, vol: 0.4 });
        this.noiseBurst({ dur: 0.4, vol: 0.25, freq: 700 });
        break;
      case 'bossdig':
        this.noiseBurst({ dur: 0.4, vol: 0.14, filter: 'bandpass', freq: 500, q: 0.7 });
        break;
      case 'bossswoop':
        this.noiseBurst({ dur: 0.35, vol: 0.12, filter: 'bandpass', freq: 2200, q: 1.5 });
        this.tone({ type: 'sine', freq: 900, freqEnd: 300, dur: 0.3, vol: 0.06 });
        break;
      case 'thunder':
        this.noiseBurst({ dur: 0.7, vol: 0.3, freq: 300 });
        break;
      case 'gateopen':
        [392, 523, 659, 784].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.08, dur: 0.12, vol: 0.09 }));
        this.noiseBurst({ dur: 0.25, vol: 0.12, freq: 700 });
        break;
      case 'victory':
        [523, 784, 1047].forEach((f, i) => this.tone({ wave: P, freq: f, start: i * 0.1, dur: 0.2, vol: 0.1 }));
        break;
      default:
        break;
    }
  }

  // ----------------------------------------------------------------- music

  playMusic(name) {
    this.wantMusic = name;
    if (!this.ctx) return;
    if (this.songName === name && this.timer) return;
    this.stopMusic(false);
    const song = this.compiled[name];
    if (!song) return;
    this.song = song;
    this.songName = name;
    this.wantMusic = song.loop ? name : null;
    this.step = 0;
    this.pass = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.songGain = this.ctx.createGain();
    this.songGain.connect(this.musicBus);
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  stopMusic(clearWanted = true) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.songGain && this.ctx) {
      const g = this.songGain;
      g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      setTimeout(() => g.disconnect(), 300);
    }
    this.songGain = null;
    this.song = null;
    this.songName = null;
    if (clearWanted) this.wantMusic = null;
  }

  schedule() {
    const ctx = this.ctx;
    const song = this.song;
    if (!ctx || !song) return;
    if (ctx.state !== 'running') {
      this.nextTime = ctx.currentTime + 0.05;
      return;
    }
    // after a long stall (backgrounded) don't try to catch up
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.15) {
      if (this.step >= song.length) {
        if (!song.loop) {
          const g = this.songGain;
          if (this.timer) clearInterval(this.timer);
          this.timer = null;
          this.song = null;
          this.songName = null;
          setTimeout(() => g && g.disconnect(), 2000);
          return;
        }
        this.step = 0;
        this.pass++;
      }
      const vary = variationFor(song, this.pass);
      const fillFrom = song.length - song.stepsPerBar / 2;
      for (const tr of song.tracks) {
        const s = this.step % tr.length;
        if (vary && tr.inst === 'drums' && this.step >= fillFrom) {
          this.playEvent(tr, FILL_EVENTS[this.step - fillFrom], this.nextTime, song.stepDur);
          continue;
        }
        for (const ev of tr.byStep[s]) {
          if (vary && ev.bounce) {
            this.playEvent(tr, ev.bounce[0], this.nextTime, song.stepDur);
            this.playEvent(tr, ev.bounce[1], this.nextTime + song.stepDur, song.stepDur);
            continue;
          }
          this.playEvent(tr, ev, this.nextTime, song.stepDur);
          if (vary && tr.inst === 'lead') {
            if (!tr.echo) tr.echo = { inst: 'harmony', vol: tr.vol * 0.35 };
            this.playEvent(tr.echo, ev, this.nextTime + song.stepDur, song.stepDur);
          }
        }
      }
      this.step++;
      this.nextTime += song.stepDur;
    }
  }

  playEvent(track, ev, t, stepDur) {
    const ctx = this.ctx;
    const out = this.songGain;
    if (track.inst === 'drums') {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      let dur = 0.05;
      if (ev.drum === 'k') {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        og.gain.setValueAtTime(track.vol * 2.2, t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(og).connect(out);
        o.start(t);
        o.stop(t + 0.16);
        return;
      }
      if (ev.drum === 's') {
        f.type = 'bandpass';
        f.frequency.value = 1800;
        dur = 0.12;
      } else {
        f.type = 'highpass';
        f.frequency.value = 7000;
        dur = 0.035;
      }
      g.gain.setValueAtTime(track.vol * (ev.drum === 's' ? 1.6 : 0.8), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(out);
      src.start(t, (ev.step * 0.0137) % 0.5);
      src.stop(t + dur + 0.01);
      return;
    }
    const dur = ev.len * stepDur * 0.92;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const freq = midiToFreq(ev.midi);
    if (track.inst === 'lead') o.setPeriodicWave(this.pulse);
    else if (track.inst === 'harmony') o.setPeriodicWave(this.pulse12);
    else o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    const v = track.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(v * (track.inst === 'bass' ? 0.8 : 0.55), t + Math.min(dur, 0.12));
    g.gain.setValueAtTime(v * (track.inst === 'bass' ? 0.8 : 0.55), t + Math.max(0.012, dur - 0.03));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (track.inst === 'lead' && dur > 0.25) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(freq * 0.012, t + dur);
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}
