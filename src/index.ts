// Public API for runcor-goals.

export { createGoals, Goals } from './goals.js';
export { GoalStore } from './store.js';
export { decayIntensity, reinforce, DEFAULT_DECAY_CADENCE, DEFAULT_RETIREMENT_THRESHOLD } from './decay.js';
export { proposeGoals } from './propose.js';

export type {
  GoalLevel,
  Goal,
  GoalCandidate,
  GoalStackPressure,
  DialecticLike,
  GoalsOptions,
  ProposeInput,
  AcceptOptions,
  ReinforceOptions,
  // V2-002 memory injection (T035):
  MemoryRecorder,
} from './types.js';
