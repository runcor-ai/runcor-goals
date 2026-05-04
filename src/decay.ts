// Strategy-decay logic. 100% covered per Constitution Quality Gate.

import type { Goal } from './types.js';

/**
 * Compute new intensity for a goal at currentCycle.
 *
 * If currentCycle - lastReinforcedCycle <= decayCadence: no decay (within tolerance).
 * Otherwise: linear decay proportional to elapsed cycles past cadence.
 *
 * Formula: intensity_new = intensity_old * exp(-(elapsed - cadence) / cadence)
 *
 * This is gentle: a goal at intensity 1.0 with cadence 7 takes ~7 more cycles past
 * cadence to drop below e^-1 ≈ 0.37.
 */
export function decayIntensity(goal: Goal, currentCycle: number): number {
  const elapsed = currentCycle - goal.lastReinforcedCycle;
  if (elapsed <= goal.decayCadence) return goal.intensity;
  const overshoot = elapsed - goal.decayCadence;
  const factor = Math.exp(-overshoot / Math.max(goal.decayCadence, 1));
  return Math.max(0, goal.intensity * factor);
}

/** Default decay cadences per level (in cycles). Purpose decays slowest. */
export const DEFAULT_DECAY_CADENCE = {
  purpose: 60,
  objective: 14,
  initiative: 5,
} as const;

/** Default retirement thresholds per level. */
export const DEFAULT_RETIREMENT_THRESHOLD = {
  purpose: 0.10,
  objective: 0.15,
  initiative: 0.20,
} as const;

/** Reinforcement bumps intensity. Capped at 1.0. */
export function reinforce(goal: Goal): number {
  // Reinforcement adds 0.3 of the gap to 1.0 (so 0.5 → 0.65, 0.9 → 0.93)
  return Math.min(1.0, goal.intensity + (1.0 - goal.intensity) * 0.3);
}
