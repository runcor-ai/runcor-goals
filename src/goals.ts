// Goals — top-level orchestrator.

import Database from 'better-sqlite3';
import { DEFAULT_DECAY_CADENCE, DEFAULT_RETIREMENT_THRESHOLD, decayIntensity, reinforce as reinforceIntensity } from './decay.js';
import { proposeGoals } from './propose.js';
import { GoalStore } from './store.js';
import type {
  AcceptOptions,
  Goal,
  GoalCandidate,
  GoalLevel,
  GoalStackPressure,
  GoalsOptions,
  ProposeInput,
  ReinforceOptions,
} from './types.js';

const DEFAULT_DB_PATH = './.runcor-goals.db';

export class Goals {
  private db: Database.Database;
  private store: GoalStore;

  constructor(options: GoalsOptions = {}) {
    this.db = new Database(options.dbPath ?? DEFAULT_DB_PATH);
    this.db.pragma('journal_mode = WAL');
    this.store = new GoalStore(this.db);
  }

  /** Propose candidate goals via dialectic. Returns candidates; consumer accepts. */
  async propose(input: ProposeInput): Promise<GoalCandidate[]> {
    return proposeGoals(input);
  }

  /** Accept a candidate as an active goal. Returns the new goal's id. */
  accept(candidate: GoalCandidate, options: AcceptOptions): number {
    const goal: Omit<Goal, 'id'> = {
      level: candidate.level,
      text: candidate.text,
      intensity: 1.0,
      lastReinforcedCycle: options.currentCycle,
      decayCadence: DEFAULT_DECAY_CADENCE[candidate.level],
      retirementThreshold: DEFAULT_RETIREMENT_THRESHOLD[candidate.level],
      createdAt: new Date().toISOString(),
    };
    if (candidate.parentId !== undefined) goal.parentId = candidate.parentId;
    if (candidate.satisfactionCondition !== undefined) goal.satisfactionCondition = candidate.satisfactionCondition;
    return this.store.add(goal).id;
  }

  /** Reinforce a goal — bumps intensity and updates lastReinforcedCycle. */
  reinforce(id: number, options: ReinforceOptions): boolean {
    const g = this.store.get(id);
    if (!g || g.retiredAt !== undefined) return false;
    const newIntensity = reinforceIntensity(g);
    this.store.reinforce(id, newIntensity, options.currentCycle);
    return true;
  }

  /** Advance decay across all active goals. Auto-retires goals below threshold. */
  decayStep(currentCycle: number): { activeBefore: number; retiredThisStep: number } {
    const active = this.store.active();
    const activeBefore = active.length;
    let retired = 0;
    for (const g of active) {
      const newIntensity = decayIntensity(g, currentCycle);
      if (newIntensity < g.retirementThreshold) {
        this.store.retire(g.id, new Date().toISOString());
        retired++;
      } else if (newIntensity !== g.intensity) {
        this.store.updateIntensity(g.id, newIntensity);
      }
    }
    return { activeBefore, retiredThisStep: retired };
  }

  /** Read the current goal stack (post-decay if you've called decayStep already). */
  stack(currentCycle: number): GoalStackPressure {
    void currentCycle; // present for signature consistency; decay must be called explicitly
    const active = this.store.active();
    const purposes = active.filter((g) => g.level === 'purpose');
    const objectives = active.filter((g) => g.level === 'objective');
    const initiatives = active.filter((g) => g.level === 'initiative');
    const dominant = active.length > 0
      ? active.reduce((best, g) => (g.intensity > best.intensity ? g : best))
      : undefined;
    const summary = renderSummary(purposes, objectives, initiatives, dominant);
    const result: GoalStackPressure = {
      purposes,
      objectives,
      initiatives,
      summary,
      decayStatus: { activeBefore: active.length, retiredThisSnapshot: 0 },
    };
    if (dominant !== undefined) result.dominant = dominant;
    return result;
  }

  /** Render a multi-line block suitable for prompt injection. */
  renderBlock(currentCycle: number): string {
    const stack = this.stack(currentCycle);
    if (!stack.dominant) return '[goals: none active]';
    const lines = [`CURRENT GOAL STACK (cycle ${currentCycle}):`];
    if (stack.purposes.length > 0) {
      for (const p of stack.purposes) lines.push(`  PURPOSE: "${p.text}" (intensity ${p.intensity.toFixed(2)})`);
    }
    if (stack.objectives.length > 0) {
      for (const o of stack.objectives) lines.push(`  OBJECTIVE: "${o.text}" (intensity ${o.intensity.toFixed(2)})`);
    }
    if (stack.initiatives.length > 0) {
      for (const i of stack.initiatives) lines.push(`  INITIATIVE: "${i.text}" (intensity ${i.intensity.toFixed(2)})`);
    }
    lines.push(`  DOMINANT: ${stack.dominant.level.toUpperCase()} "${stack.dominant.text}"`);
    return lines.join('\n');
  }

  /** Get a goal by id. */
  get(id: number): Goal | undefined { return this.store.get(id); }

  /** All active goals. */
  active(): Goal[] { return this.store.active(); }

  /** Active goals at a specific level. */
  activeByLevel(level: GoalLevel): Goal[] { return this.store.activeByLevel(level); }

  close(): void { this.db.close(); }
}

function renderSummary(
  purposes: Goal[], objectives: Goal[], initiatives: Goal[], dominant?: Goal,
): string {
  const parts = [
    `${purposes.length}P/${objectives.length}O/${initiatives.length}I`,
  ];
  if (dominant) parts.push(`dominant=${dominant.level}@${dominant.intensity.toFixed(2)}`);
  return parts.join(' ').slice(0, 200);
}

export function createGoals(options: GoalsOptions = {}): Goals {
  return new Goals(options);
}
