// Public types for runcor-goals.

export type GoalLevel = 'purpose' | 'objective' | 'initiative';

export interface Goal {
  id: number;
  level: GoalLevel;
  text: string;
  parentId?: number;
  satisfactionCondition?: string;
  /** 0-1 — current strength of this goal in the stack. */
  intensity: number;
  /** Cycle of last reinforcement. */
  lastReinforcedCycle: number;
  /** Cycles after which intensity starts decaying. Larger = more durable. */
  decayCadence: number;
  /** Below this intensity, the goal auto-retires. */
  retirementThreshold: number;
  /** ISO-8601 of creation. */
  createdAt: string;
  /** ISO-8601 of retirement, if retired. */
  retiredAt?: string;
}

export interface GoalCandidate {
  text: string;
  level: GoalLevel;
  parentId?: number;
  satisfactionCondition?: string;
  reasoning?: string;
}

export interface DialecticLike {
  (config: { problem: string; maxRounds?: number }): Promise<{ answer: string }>;
}

export interface GoalsOptions {
  /** Local SQLite path. Default `./.runcor-goals.db`. */
  dbPath?: string;
  /**
   * Optional MemoryRecorder injection (V2-002 FR-016). When provided, every accept(),
   * reinforce(), and retirement event is ALSO written to the recorder so V2's MemoryRecall
   * layer can surface goal-stack changes via tags `['goal', 'level:<level>', 'goal_id:<id>']`
   * and `['goal_proposal', 'status:accepted']`.
   *
   * The local SQLite store remains the authoritative source for goal queries (active,
   * activeByLevel, get, stack). This is dual-write, not a replacement. When memory is
   * absent, behavior is unchanged from v0.1.x.
   */
  memory?: MemoryRecorder;
}

/**
 * Minimal interface for writing goal-related events into a memory store. Compatible with
 * `runcor-memory.MemorySystem.record(...)` without requiring an import on runcor-memory.
 */
export interface MemoryRecorder {
  record(
    content: string,
    options?: { tags?: string[]; R?: number; source?: string },
  ): Promise<unknown>;
}

export interface ProposeInput {
  recentActions: ReadonlyArray<{ action: string; score?: number; metadata?: Record<string, unknown> }>;
  context: string;
  level: GoalLevel;
  dialectic: DialecticLike;
  /** Optional parent goal id (for proposing objectives under a purpose, etc.) */
  parentId?: number;
}

export interface AcceptOptions {
  currentCycle: number;
}

export interface ReinforceOptions {
  currentCycle: number;
  /** Free-form evidence of progress (stored on the reinforcement). */
  evidence?: string;
}

export interface GoalStackPressure {
  purposes: Goal[];
  objectives: Goal[];
  initiatives: Goal[];
  /** Highest-intensity active goal across all levels. */
  dominant?: Goal;
  /** Short summary suitable for prompt injection. */
  summary: string;
  /** How many goals decayed and were retired this snapshot. */
  decayStatus: { activeBefore: number; retiredThisSnapshot: number };
}
