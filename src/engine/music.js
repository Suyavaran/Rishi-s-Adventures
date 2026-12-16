/**
 * Original chiptune compositions for Rishi's Adventure.
 *
 * Format: each track is a string of space-separated tokens, one token per
 * step (steps are 8th notes unless `stepsPerBeat` says otherwise).
 *   "C5"  start a note   "."  hold previous note   "_"  rest
 * Drum tokens: k = kick, s = snare, h = hat, "_" = nothing.
 * Bars are separated by "|" purely for readability.
 */

export const SONGS = {
  title: {
    bpm: 126,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.16,
        notes: `C5 E5 G5 C6 . B5 A5 G5 | F5 . A5 . G5 . E5 . | D5 F5 A5 D6 . C6 B5 A5 | G5 . . . _ . G4 . |
                C5 E5 G5 C6 . D6 E6 . | F6 . E6 D6 C6 . A5 . | G5 . E5 . F5 . D5 . | C5 . . . _ . . .`,
      },
      {
        inst: 'bass',
        vol: 0.22,
        notes: `C3 . G3 . C3 . G3 . | F3 . C4 . F3 . C4 . | D3 . A3 . D3 . A3 . | G3 . D4 . G3 . B3 . |
                C3 . G3 . C3 . G3 . | F3 . A3 . F3 . A3 . | G3 . G3 . G3 . B2 . | C3 . G2 . C3 . _ .`,
      },
      {
        inst: 'harmony',
        vol: 0.07,
        notes: `E4 . . . G4 . . . | A4 . . . C5 . . . | F4 . . . A4 . . . | B4 . . . D5 . . . |
                E4 . . . G4 . . . | A4 . . . F4 . . . | E4 . . . D4 . . . | E4 . . . _ . . .`,
      },
      { inst: 'drums', vol: 0.12, notes: `k _ h _ s _ h _ | k _ h k s _ h _ | k _ h _ s _ h _ | k _ h k s _ s s |`.repeat(2) },
    ],
  },

  meadow: {
    bpm: 144,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.15,
        notes: `F5 . A5 C6 . A5 F5 . | G5 . A#5 D6 . A#5 G5 . | A5 . C6 F6 . E6 D6 C6 | D6 . C6 . A5 . . . |
                F5 . A5 C6 . A5 F5 . | G5 . A#5 D6 . C6 A#5 . | A5 G5 F5 E5 . G5 . E5 | F5 . . . _ . C5 . |
                D5 . F5 A5 . F5 . D5 | C5 . E5 G5 . E5 . C5 | A#4 . D5 F5 . A#5 . A5 | G5 . A5 . A#5 . C6 . |
                D6 . C6 A#5 . A5 G5 . | C6 . A#5 A5 . G5 F5 . | E5 . G5 . C6 . E5 . | F5 . . . . . _ .`,
      },
      {
        inst: 'bass',
        vol: 0.24,
        notes: `F2 . C3 . F3 . C3 . | G2 . D3 . A#2 . D3 . | A2 . E3 . F2 . C3 . | A#2 . F3 . C3 . G3 . |
                F2 . C3 . F3 . C3 . | G2 . D3 . A#2 . D3 . | C3 . G3 . C3 . G2 . | F2 . C3 . F2 . _ . |
                D3 . A3 . D3 . A3 . | C3 . G3 . C3 . G3 . | A#2 . F3 . A#2 . F3 . | C3 . G3 . C3 . E3 . |
                D3 . A3 . G2 . D3 . | C3 . G3 . F2 . C3 . | C3 . G3 . C3 . G3 . | F2 . C3 . F2 . C3 .`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `A4 . C5 . A4 . C5 . | A#4 . D5 . A#4 . D5 . | C5 . F5 . A4 . C5 . | F4 . A4 . E4 . G4 . |
                A4 . C5 . A4 . C5 . | A#4 . D5 . A#4 . D5 . | C5 . E5 . C5 . E5 . | A4 . C5 . A4 . _ . |
                F4 . A4 . F4 . A4 . | E4 . G4 . E4 . G4 . | D4 . F4 . D4 . F4 . | E4 . G4 . E4 . G4 . |
                F4 . A4 . D4 . G4 . | E4 . G4 . A4 . C5 . | G4 . C5 . G4 . C5 . | A4 . C5 . A4 . C5 .`,
      },
      { inst: 'drums', vol: 0.12, notes: `k _ h _ s _ h h | k _ h k s _ h _ |`.repeat(8) },
    ],
  },

  // World 1-2 "Rolling Ridge" (original)
  ridge: {
    bpm: 138,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.15,
        notes: `G5 . B5 D6 . B5 G5 . | A5 . C6 E6 . D6 C6 . | B5 . D6 G6 . F#6 E6 D6 | E6 . D6 . B5 . . . |
                G5 . B5 D6 . B5 G5 . | A5 . C6 E6 . C6 A5 . | B5 A5 G5 F#5 . A5 . F#5 | G5 . . . _ . D5 . |`,
      },
      {
        inst: 'bass',
        vol: 0.24,
        notes: `G2 . D3 . G3 . D3 . | A2 . E3 . C3 . E3 . | G2 . D3 . B2 . D3 . | C3 . G3 . D3 . A3 . |
                G2 . D3 . G3 . D3 . | A2 . E3 . C3 . E3 . | D3 . A3 . D3 . F#3 . | G2 . D3 . G2 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `B4 . . . D5 . . . | C5 . . . E5 . . . | D5 . . . B4 . . . | C5 . . . A4 . . . |
                B4 . . . D5 . . . | C5 . . . E5 . . . | D5 . . . C5 . . . | B4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.12, notes: `k _ h _ s _ h h | k _ h k s _ h _ |`.repeat(4) },
    ],
  },

  // World 1-3 "Treetop Trail" (original)
  grove: {
    bpm: 132,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.15,
        notes: `D5 . F#5 A5 . F#5 . D5 | E5 . G5 B5 . A5 G5 . | F#5 . A5 D6 . C#6 B5 A5 | B5 . A5 . F#5 . . . |
                D5 . F#5 A5 . F#5 . D5 | E5 . G5 B5 . G5 E5 . | F#5 E5 D5 C#5 . E5 . C#5 | D5 . . . _ . A4 . |`,
      },
      {
        inst: 'bass',
        vol: 0.24,
        notes: `D3 . A3 . F#3 . A3 . | E3 . B3 . G3 . B3 . | D3 . A3 . F#3 . A3 . | G3 . D3 . A2 . C#3 . |
                D3 . A3 . F#3 . A3 . | E3 . B3 . G3 . B3 . | A2 . E3 . A2 . C#3 . | D3 . A2 . D3 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `F#4 . . . A4 . . . | G4 . . . B4 . . . | A4 . . . F#4 . . . | G4 . . . E4 . . . |
                F#4 . . . A4 . . . | G4 . . . B4 . . . | A4 . . . G4 . . . | F#4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.12, notes: `k _ h _ s _ h h | k _ h k s _ h _ |`.repeat(4) },
    ],
  },

  // Boss battle (original): driving E minor
  // ---------------------------------------------------------- Phase 4 worlds
  cave: {
    // Crystal Caverns: slow, echoing A minor arpeggios
    bpm: 112,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.12,
        notes: `A4 . C5 . E5 . . . | D5 . C5 . B4 . . . | G4 . B4 . D5 . . . | E5 . . . _ . . . |
                F4 . A4 . C5 . . . | E5 . D5 . C5 . . . | B4 . G#4 . E4 . F4 . | E4 . . . _ . . . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `A5 E5 C5 E5 A5 E5 C5 E5 | F5 C5 A4 C5 F5 C5 A4 C5 | G5 D5 B4 D5 G5 D5 B4 D5 | E5 B4 G#4 B4 E5 B4 G#4 B4 |
                F5 C5 A4 C5 F5 C5 A4 C5 | A5 E5 C5 E5 A5 E5 C5 E5 | G#5 E5 B4 E5 G#5 E5 B4 E5 | A5 E5 C5 E5 A5 . _ . |`,
      },
      {
        inst: 'bass',
        vol: 0.22,
        notes: `A2 . . . A2 . . . | F2 . . . F2 . . . | G2 . . . G2 . . . | E2 . . . E2 . . . |
                F2 . . . F2 . . . | A2 . . . A2 . . . | E2 . . . E2 . . . | A2 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.08, notes: `k _ _ _ h _ _ _ | k _ _ _ h _ h _ |`.repeat(4) },
    ],
  },
  desert: {
    // Golden Desert: D phrygian-dominant flavour, bouncy
    bpm: 136,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.14,
        notes: `D5 . D#5 . F#5 . G5 . | A5 . G5 F#5 D#5 . D5 . | C5 . D5 . D#5 . F#5 . | D5 . . . _ . A4 . |
                D5 . F#5 . A5 . C6 . | A#5 . A5 . G5 . F#5 . | G5 F#5 D#5 . D5 . C5 . | D5 . . . _ . . . |`,
      },
      {
        inst: 'bass',
        vol: 0.23,
        notes: `D3 . A3 . D3 . A3 . | D3 . A3 . D3 . A3 . | C3 . G3 . C3 . G3 . | D3 . A3 . D3 . D#3 . |
                D3 . A3 . D3 . A3 . | G2 . D3 . G2 . D3 . | C3 . G3 . C3 . A2 . | D3 . A2 . D3 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `F#4 . . . A4 . . . | F#4 . . . A4 . . . | E4 . . . G4 . . . | F#4 . . . A4 . . . |
                F#4 . . . A4 . . . | G4 . . . A#4 . . . | G4 . . . E4 . . . | F#4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.12, notes: `k _ h k s _ h _ | k _ h _ s _ h h |`.repeat(4) },
    ],
  },
  ocean: {
    // Ocean Kingdom (beach): sunny F major, laid back
    bpm: 120,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.14,
        notes: `C5 . F5 . A5 . . G5 | F5 . . . D5 . C5 . | A#4 . D5 . F5 . . E5 | D5 . . . _ . C5 . |
                C5 . F5 . A5 . C6 . | D6 . C6 . A5 . F5 . | G5 . . . A5 . G5 . | F5 . . . _ . . . |`,
      },
      {
        inst: 'bass',
        vol: 0.22,
        notes: `F2 . . C3 F3 . C3 . | D2 . . A2 D3 . A2 . | A#2 . . F3 A#3 . F3 . | C3 . . G3 C3 . G2 . |
                F2 . . C3 F3 . C3 . | D2 . . A2 D3 . A2 . | C3 . . G3 C3 . E3 . | F2 . C3 . F2 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `A4 . . . C5 . . . | F4 . . . A4 . . . | D4 . . . F4 . . . | E4 . . . G4 . . . |
                A4 . . . C5 . . . | F4 . . . A4 . . . | E4 . . . G4 . . . | A4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.1, notes: `k _ h _ s _ h k | _ k h _ s _ h _ |`.repeat(4) },
    ],
  },
  underwater: {
    // Ocean Kingdom (underwater): a gentle waltz-like float
    bpm: 96,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'harmony',
        vol: 0.1,
        notes: `E5 . . . G5 . B5 . | A5 . . . . . G5 . | F#5 . . . A5 . D5 . | E5 . . . . . _ . |
                C5 . . . E5 . G5 . | F#5 . . . E5 . D5 . | E5 . . . B4 . D#5 . | E5 . . . . . _ . |`,
      },
      {
        inst: 'bass',
        vol: 0.2,
        notes: `E3 . B3 . E4 . B3 . | C3 . G3 . C4 . G3 . | D3 . A3 . D4 . A3 . | E3 . B3 . E4 . B3 . |
                A2 . E3 . A3 . E3 . | D3 . A3 . D4 . A3 . | B2 . F#3 . B3 . F#3 . | E3 . B3 . E3 . _ . |`,
      },
    ],
  },
  forest: {
    // Enchanted Forest: mysterious G dorian, lilting
    bpm: 128,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.13,
        notes: `G4 . A#4 . D5 . E5 . | F5 . E5 . D5 . . . | C5 . D5 . E5 . G5 . | F5 . . . D5 . . . |
                G4 . A#4 . D5 . F5 . | G5 . F5 . E5 . D5 . | C5 . A#4 . A4 . F4 . | G4 . . . _ . . . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `D5 A#4 G4 A#4 D5 A#4 G4 A#4 | C5 A4 F4 A4 C5 A4 F4 A4 | E5 C5 A4 C5 E5 C5 A4 C5 | D5 A#4 F4 A#4 D5 A#4 F4 A#4 |
                D5 A#4 G4 A#4 D5 A#4 G4 A#4 | C5 A4 E4 A4 C5 A4 E4 A4 | A4 F4 C4 F4 A4 F4 C4 F4 | D5 A#4 G4 A#4 D5 . _ . |`,
      },
      {
        inst: 'bass',
        vol: 0.21,
        notes: `G2 . . . D3 . . . | F2 . . . C3 . . . | A2 . . . E3 . . . | A#2 . . . F3 . . . |
                G2 . . . D3 . . . | C3 . . . G3 . . . | F2 . . . C3 . . . | G2 . D3 . G2 . _ . |`,
      },
      { inst: 'drums', vol: 0.08, notes: `k _ h _ h _ s _ | k _ h _ h k s _ |`.repeat(4) },
    ],
  },
  snow: {
    // Frost Mountains: crisp, sparkling B minor
    bpm: 124,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.12,
        notes: `B5 . F#5 . D5 . F#5 . | A5 . . . G5 . F#5 . | E5 . G5 . B5 . A5 . | F#5 . . . _ . . . |
                D5 . F#5 . A5 . B5 . | C#6 . B5 . A5 . F#5 . | G5 . F#5 . E5 . C#5 . | B4 . . . _ . . . |`,
      },
      {
        inst: 'harmony',
        vol: 0.05,
        notes: `B5 D6 F#6 D6 B5 D6 F#6 D6 | A5 C#6 E6 C#6 A5 C#6 E6 C#6 | G5 B5 E6 B5 G5 B5 E6 B5 | F#5 A#5 C#6 A#5 F#5 A#5 C#6 A#5 |
                D5 F#5 A5 F#5 D5 F#5 A5 F#5 | A5 C#6 E6 C#6 A5 C#6 E6 C#6 | E5 G5 B5 G5 F#5 A#5 C#6 A#5 | B5 D6 F#6 D6 B5 . _ . |`,
      },
      {
        inst: 'bass',
        vol: 0.21,
        notes: `B2 . . . B2 . . . | A2 . . . A2 . . . | G2 . . . G2 . . . | F#2 . . . F#2 . . . |
                D2 . . . D2 . . . | A2 . . . A2 . . . | E2 . . . F#2 . . . | B2 . F#2 . B2 . _ . |`,
      },
      { inst: 'drums', vol: 0.09, notes: `k _ h h s _ h h | k _ h h s _ h s |`.repeat(4) },
    ],
  },
  sky: {
    // Sky Islands: soaring, wide-interval G major
    bpm: 140,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.14,
        notes: `D5 . G5 . B5 . D6 . | C6 . B5 . A5 . . . | G5 . A5 . B5 . E6 . | D6 . . . _ . B5 . |
                C6 . B5 . A5 . G5 . | E5 . G5 . C6 . E6 . | D6 . C6 . B5 . A5 . | G5 . . . _ . . . |`,
      },
      {
        inst: 'bass',
        vol: 0.22,
        notes: `G2 . D3 . G3 . D3 . | A2 . E3 . A3 . E3 . | E2 . B2 . E3 . B2 . | D3 . A3 . D3 . A2 . |
                C3 . G3 . C4 . G3 . | A2 . E3 . A3 . E3 . | D3 . A3 . D3 . F#3 . | G2 . D3 . G2 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `B4 . . . D5 . . . | C5 . . . E5 . . . | B4 . . . G4 . . . | A4 . . . F#4 . . . |
                E4 . . . G4 . . . | C5 . . . A4 . . . | F#4 . . . A4 . . . | B4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.11, notes: `k _ h _ s _ h _ | k _ h k s _ h h |`.repeat(4) },
    ],
  },
  castle: {
    // Volcanic Fortress: driving C minor march
    bpm: 150,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.13,
        notes: `C5 . . C5 D#5 . G5 . | F#5 . F5 . D#5 . D5 . | C5 . . C5 D#5 . G#5 . | G5 . . . _ . . . |
                G#5 . G5 . F5 . D#5 . | F5 . D#5 . D5 . C5 . | B4 . C5 . D5 . G4 . | C5 . . . _ . . . |`,
      },
      {
        inst: 'bass',
        vol: 0.25,
        notes: `C2 C3 C2 C3 C2 C3 C2 C3 | C2 C3 C2 C3 C2 C3 C2 C3 | G#1 G#2 G#1 G#2 G#1 G#2 G#1 G#2 | G1 G2 G1 G2 G1 G2 B1 B2 |
                F2 F3 F2 F3 D#2 D#3 D#2 D#3 | D2 D3 D2 D3 C2 C3 C2 C3 | G1 G2 G1 G2 G1 G2 G1 G2 | C2 C3 C2 C3 C2 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `G4 . . . . . . . | A4 . . . G4 . . . | G#4 . . . . . . . | B4 . . . D5 . . . |
                C5 . . . A#4 . . . | G#4 . . . G4 . . . | F4 . . . D4 . . . | D#4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.13, notes: `k _ s _ k k s _ | k _ s _ k _ s s |`.repeat(4) },
    ],
  },
  fortress: {
    // Final boss: fast, relentless D minor
    bpm: 172,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.14,
        notes: `D5 . F5 . A5 . D6 . | C#6 . A5 . E5 . C#5 . | D5 . F5 . A#5 . D6 . | C6 . A5 . F5 . C5 . |
                D6 . C6 . A#5 . A5 . | G5 . F5 . E5 . D5 . | C#5 . E5 . A5 . G5 . | F5 . E5 . D5 . . . |`,
      },
      {
        inst: 'bass',
        vol: 0.26,
        notes: `D2 D3 D2 D3 D2 D3 D2 D3 | A1 A2 A1 A2 A1 A2 A1 A2 | A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 | F1 F2 F1 F2 F1 F2 F1 F2 |
                G1 G2 G1 G2 G1 G2 G1 G2 | A#1 A#2 A#1 A#2 C2 C3 C2 C3 | A1 A2 A1 A2 A1 A2 C#2 C#3 | D2 D3 D2 D3 D2 D3 D2 D3 |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `A4 . . . F4 . . . | E4 . . . A4 . . . | F4 . . . D4 . . . | A4 . . . F4 . . . |
                A#4 . . . D5 . . . | D5 . . . E5 . . . | E5 . . . C#5 . . . | D5 . . . A4 . . . |`,
      },
      { inst: 'drums', vol: 0.14, notes: `k h s h k k s h | k h s k k h s s |`.repeat(4) },
    ],
  },

  boss: {
    bpm: 160,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.14,
        notes: `E5 . G5 . B5 . A5 G5 | F#5 . . . D5 . E5 . | E5 . G5 . B5 . C6 B5 | A5 . . . F#5 . . . |
                G5 . B5 . E6 . D6 C6 | B5 . A5 . G5 . F#5 . | E5 . F#5 . G5 . A5 . | B5 . . . _ . B4 . |`,
      },
      {
        inst: 'bass',
        vol: 0.25,
        notes: `E2 E3 E2 E3 E2 E3 E2 E3 | D2 D3 D2 D3 D2 D3 D2 D3 | C2 C3 C2 C3 C2 C3 C2 C3 | B1 B2 B1 B2 B1 B2 D2 D#2 |
                E2 E3 E2 E3 G2 G3 G2 G3 | A2 A3 A2 A3 B2 B3 B2 B3 | C3 C3 C2 C2 A2 A2 A1 A1 | B1 B2 B1 B2 B1 B2 B1 B2 |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `B4 . . . . . . . | A4 . . . . . . . | G4 . . . . . . . | F#4 . . . D#4 . . . |
                B4 . . . . . . . | C5 . . . D5 . . . | E5 . . . C5 . . . | D#5 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.13, notes: `k _ h k s _ h _ | k k h _ s _ h s |`.repeat(4) },
    ],
  },

  // A whole world finished (original fanfare)
  // World map (original): an easy-going walk in G major
  map: {
    bpm: 112,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.13,
        notes: `B4 . D5 . G5 . F#5 E5 | D5 . B4 . E5 . G5 . | C5 . E5 . G5 . A5 . | F#5 . . . D5 . . . |
                B4 . D5 . G5 . B5 . | A5 G5 F#5 E5 G5 . E5 . | C5 . E5 . D5 . F#5 . | G5 . . . _ . . . |`,
      },
      {
        inst: 'bass',
        vol: 0.22,
        notes: `G2 . D3 . G2 . D3 . | E2 . B2 . E2 . B2 . | C3 . G3 . C3 . G3 . | D3 . A3 . D3 . F#3 . |
                G2 . D3 . G2 . D3 . | E2 . B2 . E2 . G2 . | A2 . E3 . D3 . A2 . | G2 . D3 . G2 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `G4 . . . B4 . . . | G4 . . . B4 . . . | E4 . . . G4 . . . | F#4 . . . A4 . . . |
                G4 . . . B4 . . . | E4 . . . B4 . . . | E4 . . . F#4 . . . | B4 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.1, notes: `k _ h _ s _ h _ | k _ h _ s _ h h |`.repeat(4) },
    ],
  },

  // The ending (original): a bright victory march in C major
  ending: {
    bpm: 120,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      {
        inst: 'lead',
        vol: 0.15,
        notes: `E5 . G5 . C6 . . . | A5 . C6 . E6 . . . | F5 . A5 . C6 . A5 . | G5 . . . B5 . D6 . |
                E6 . D6 C6 G5 . E5 . | A5 . G5 . E5 . C5 . | F5 . A5 . D5 . B5 . | C6 . . . . . _ . |`,
      },
      {
        inst: 'bass',
        vol: 0.23,
        notes: `C3 . G3 . C3 . G3 . | A2 . E3 . A2 . E3 . | F2 . C3 . F2 . C3 . | G2 . D3 . G2 . D3 . |
                C3 . G3 . C3 . G3 . | A2 . E3 . A2 . E3 . | F2 . C3 . G2 . D3 . | C3 . G2 . C3 . _ . |`,
      },
      {
        inst: 'harmony',
        vol: 0.06,
        notes: `C5 . . . E5 . . . | C5 . . . E5 . . . | A4 . . . C5 . . . | B4 . . . D5 . . . |
                C5 . . . G4 . . . | E4 . . . A4 . . . | A4 . . . B4 . . . | E5 . . . _ . . . |`,
      },
      { inst: 'drums', vol: 0.12, notes: `${'k _ h k s _ h _ | '.repeat(7)}k _ s s s s s s |` },
    ],
  },

  worldclear: {
    bpm: 140,
    stepsPerBeat: 4,
    loop: false,
    tracks: [
      { inst: 'lead', vol: 0.18, notes: 'G5 . G5 . G5 . C6 . . . . . E6 . . . D6 . C6 . D6 . E6 . . . . . G6 . . . . . . . . . . . _ _' },
      { inst: 'harmony', vol: 0.07, notes: 'E5 . E5 . E5 . G5 . . . . . C6 . . . B5 . A5 . B5 . C6 . . . . . E6 . . . . . . . . . . . _ _' },
      { inst: 'bass', vol: 0.24, notes: 'C3 . . . . . . . . . . . A2 . . . . . . . . . . . G2 . . . . . C3 . . . . . . . . . . . _ _' },
      { inst: 'drums', vol: 0.12, notes: 'k _ k _ k _ s _ _ _ _ _ k _ _ _ s _ k _ s _ k _ s s s s k _ _ _ _ _ _ _ _ _ _ _ _ _' },
    ],
  },

  // Shine Star invincibility (original)
  star: {
    bpm: 168,
    stepsPerBeat: 2,
    loop: true,
    tracks: [
      { inst: 'lead', vol: 0.14, notes: `C6 . G5 C6 E6 . C6 G5 | D6 . A5 D6 F6 . D6 A5 | C6 . G5 C6 E6 . G6 . | F6 E6 D6 C6 D6 . . . |` },
      { inst: 'bass', vol: 0.22, notes: `C3 C4 C3 C4 C3 C4 C3 C4 | D3 D4 D3 D4 D3 D4 D3 D4 | C3 C4 C3 C4 E3 E4 E3 E4 | F3 F4 G3 G4 G3 G4 G2 G3 |` },
      { inst: 'drums', vol: 0.13, notes: `k h s h k h s h |`.repeat(4) },
    ],
  },

  clear: {
    bpm: 150,
    stepsPerBeat: 4,
    loop: false,
    tracks: [
      { inst: 'lead', vol: 0.18, notes: 'C5 E5 G5 C6 . . E5 G5 C6 E6 . . G5 C6 E6 G6 . . . . . . . . F6 . E6 . D6 . C6 . . . . . . . _ _' },
      { inst: 'bass', vol: 0.24, notes: 'C3 . . . . . E3 . . . . . G3 . . . . . . . . . . . G3 . . . G3 . C3 . . . . . . . _ _' },
      { inst: 'drums', vol: 0.12, notes: 'k _ _ _ _ _ k _ _ _ _ _ k _ _ _ _ _ s _ _ _ _ _ s _ s _ s _ k _ _ _ _ _ _ _ _ _' },
    ],
  },

  death: {
    bpm: 120,
    stepsPerBeat: 4,
    loop: false,
    tracks: [
      { inst: 'lead', vol: 0.16, notes: 'B5 . F6 . . F6 E6 . D6 . C6 . E5 . _ E5 C5 . . . . . _ _' },
      { inst: 'bass', vol: 0.2, notes: 'G3 . . . . . . . G3 . . . C3 . . . . . C3 . . . _ _' },
    ],
  },

  gameover: {
    bpm: 96,
    stepsPerBeat: 2,
    loop: false,
    tracks: [
      { inst: 'lead', vol: 0.16, notes: 'C5 . G4 . E4 . A4 . B4 . A4 . G#4 . A#4 . G#4 . G4 . F4 . G4 . . . . . _ _' },
      { inst: 'bass', vol: 0.2, notes: 'C3 . . . C3 . . . F2 . . . F2 . . . C3 . . . G2 . . . C3 . . . . . _ _' },
    ],
  },
};

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function noteToMidi(n) {
  const m = /^([A-G](?:#|b)?)(-?\d)$/.exec(n);
  if (!m) return null;
  return 12 * (Number(m[2]) + 1) + NOTE_INDEX[m[1]];
}

export function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** Pre-parse a song into per-track event lists: {step, midi|drum, len}. */
export function compileSong(song) {
  const tracks = song.tracks.map((t) => {
    const tokens = t.notes.replace(/\|/g, ' ').trim().split(/\s+/);
    const events = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok === '.' || tok === '_') continue;
      let len = 1;
      while (i + len < tokens.length && tokens[i + len] === '.') len++;
      if (t.inst === 'drums') events.push({ step: i, drum: tok, len: 1 });
      else {
        const midi = noteToMidi(tok);
        if (midi === null) throw new Error(`bad note "${tok}"`);
        events.push({ step: i, midi, len });
      }
    }
    // events indexed by step, so the player never scans the whole track
    const byStep = Array.from({ length: tokens.length }, () => []);
    for (const ev of events) {
      // the variation's bouncing bass: the root for one step, then its octave
      if (t.inst === 'bass' && ev.len >= 2) ev.bounce = [{ step: ev.step, midi: ev.midi, len: 1 }, { step: ev.step + 1, midi: ev.midi + 12, len: ev.len - 1 }];
      byStep[ev.step].push(ev);
    }
    return { inst: t.inst, vol: t.vol, length: tokens.length, events, byStep };
  });
  const length = Math.max(...tracks.map((t) => t.length));
  const stepsPerBar = song.stepsPerBeat * 4;
  return { ...song, tracks, length, stepsPerBar, stepDur: 60 / song.bpm / song.stepsPerBeat };
}

/**
 * Every second time a looping song comes round it is played as a variation,
 * so a level's music doesn't repeat note for note: the lead gets a quiet echo
 * one step behind, long bass notes bounce between root and octave, and the
 * drums play a fill into the next loop. True for the passes that vary.
 */
export function variationFor(song, pass) {
  return song.loop && pass % 2 === 1;
}

/** Drum fill for the last half bar before a loop restarts. */
export function fillDrum(stepInFill) {
  return ['s', 's', 'k', 's', 's', 's', 's', 's'][stepInFill % 8];
}
