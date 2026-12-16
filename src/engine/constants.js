// Global engine constants. Pure data: safe to import from Node tests.

export const TILE = 16;

/** Fixed physics timestep (seconds). */
export const FIXED_DT = 1 / 60;

/** Never run more than this many physics steps for one rendered frame. */
export const MAX_STEPS_PER_FRAME = 5;

/** Longest frame gap that is simulated; longer gaps (tab switch) are dropped. */
export const MAX_FRAME_TIME = 0.25;

/**
 * Rishi's movement tuning. Initial values come from the design brief and were
 * then tuned for feel; they are original values, not Nintendo constants.
 * Units: pixels, seconds.
 */
export const PLAYER_PHYSICS = {
  width: 14,
  height: 32,

  walkSpeed: 110,
  runSpeed: 175,

  groundAccel: 900,
  airAccel: 550,
  airTurnAccel: 820,
  groundFriction: 620, // deceleration with no input
  skidDecel: 1500, // deceleration while reversing direction on the ground
  skidThreshold: 60, // min speed for the skid pose + dust
  uphillPenalty: 0.18, // fraction of top speed lost on a 45 degree climb

  gravity: 900, // rising while jump is held
  gravityCut: 2600, // rising after jump was released -> short hop
  gravityFall: 1400, // falling
  maxFall: 450,

  jumpVelocity: -330,
  jumpSpeedBonus: 0.25, // extra jump velocity per px/s of horizontal speed
  spinJumpVelocity: -305,
  springVelocity: -560, // springboard launch (hold JUMP for full height)

  coyoteTime: 0.08,
  jumpBuffer: 0.1,

  stompBounce: -230,
  stompBounceHeld: -340,
  spinStompBounce: -200,

  // Phase 2 abilities
  capeGlideFall: 55, // max fall speed while gliding with the golden cape
  capeFlutterVelocity: -235, // one mid-air flap per jump with the cape
  speedBoost: 1.35, // speed power-up multiplier
  starTime: 10,
  speedTime: 12,
  maxSparks: 2, // projectile power: sparks on screen at once
  sparkCooldown: 0.22,

  // Phase 4 environments
  swimGravity: 330,
  swimMaxSink: 75,
  swimDiveSink: 140,
  swimStroke: -165,
  swimSpeed: 80,
  swimRunSpeed: 110,
  swimAccel: 420,
  swimExitJump: -390, // jumping out of the water at the surface
  currentSpeed: 55,
  iceAccel: 0.3, // multipliers on ice
  iceFriction: 0.06,
  iceSkid: 0.2,
  sandSpeed: 0.35,
  sandSink: 26,
  sandJump: -265,
  climbUp: 75,
  climbDown: 100,
  climbShimmy: 50,
  climbLeap: -300,
  bounceVelocity: -360, // a medium bounce even without holding JUMP
  bounceHeldVelocity: -560,

  maxHearts: 3,
  invulnTime: 2.0,
  deathFallMargin: 48,
};

export const SCORE = {
  coin: 50,
  brick: 50,
  stompChain: [100, 200, 400, 800, 1000, 2000, 4000, 8000],
  heart: 1000,
  powerup: 1000,
  life: 0,
  checkpoint: 0,
  levelClear: 2000,
  bossHit: 1000,
  bossDefeat: 5000,
  timeBonusPerSecondUnder: 10,
};

export const START_LIVES = 5;
export const COINS_PER_LIFE = 100;
export const MAX_LIVES = 99;
