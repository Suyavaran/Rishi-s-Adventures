import { nextLevelId, parseLevelId } from './LevelManager.js';
import { START_LIVES } from '../engine/constants.js';

/**
 * Pure functions that update a save profile in response to game events.
 * Kept separate from LevelState so they can be unit-tested and so the save
 * format stays independent of the simulation.
 */

export function recordCheckpoint(profile, levelId, checkpointId, stats) {
  profile.checkpoint = { levelId, checkpointId };
  profile.currentLevel = levelId;
  profile.currentWorld = parseLevelId(levelId)?.world ?? profile.currentWorld;
  syncStats(profile, stats);
  return profile;
}

export function syncStats(profile, stats) {
  if (!stats) return profile;
  profile.coins = stats.coins;
  profile.score = stats.score;
  profile.lives = stats.lives;
  return profile;
}

/** Level finished: mark complete, store best time, unlock the next level. */
export function completeLevel(profile, levelId, timeSeconds, stats, coinsThisLevel = 0) {
  syncStats(profile, stats);
  const prev = profile.completedLevels[levelId];
  const t = Math.round(timeSeconds * 100) / 100;
  profile.completedLevels[levelId] = {
    bestTime: prev && prev.bestTime > 0 ? Math.min(prev.bestTime, t) : t,
    bestCoins: Math.max(prev?.bestCoins ?? 0, coinsThisLevel),
    clears: (prev?.clears ?? 0) + 1,
  };
  if (!profile.unlockedLevels.includes(levelId)) profile.unlockedLevels.push(levelId);
  const next = nextLevelId(levelId);
  if (next && !profile.unlockedLevels.includes(next)) profile.unlockedLevels.push(next);
  if (profile.checkpoint && profile.checkpoint.levelId === levelId) profile.checkpoint = null;
  profile.currentLevel = next || levelId;
  profile.currentWorld = parseLevelId(profile.currentLevel)?.world ?? 1;
  return { next, newBest: !prev || t < prev.bestTime };
}

/** Lost the last life. */
export function gameOver(profile) {
  profile.lives = START_LIVES;
  profile.checkpoint = null;
  profile.coins = 0;
  return profile;
}

export function startLevel(profile, levelId) {
  profile.currentLevel = levelId;
  profile.currentWorld = parseLevelId(levelId)?.world ?? 1;
  if (profile.checkpoint && profile.checkpoint.levelId !== levelId) profile.checkpoint = null;
  return profile;
}

export function isUnlocked(profile, levelId) {
  return profile.unlockedLevels.includes(levelId);
}

/** A world counts as cleared once its boss level (N-4) has been completed. */
export function isWorldCleared(profile, world) {
  return !!profile.completedLevels[`${world}-4`];
}

/** Numbers of the worlds whose boss has been beaten. */
export function worldsCleared(profile) {
  const out = [];
  for (let w = 1; w <= 8; w++) if (isWorldCleared(profile, w)) out.push(w);
  return out;
}

/** How many of a world's 4 levels have been completed. */
export function worldProgress(profile, world) {
  let n = 0;
  for (let l = 1; l <= 4; l++) if (profile.completedLevels[`${world}-${l}`]) n++;
  return n;
}
