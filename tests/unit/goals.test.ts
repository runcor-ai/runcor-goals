import { describe, it, expect } from 'vitest';
import {
  createGoals,
  decayIntensity,
  reinforce as reinforceFn,
  DEFAULT_DECAY_CADENCE,
  DEFAULT_RETIREMENT_THRESHOLD,
} from '../../src/index.js';
import type { Goal } from '../../src/index.js';

function mkGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 1,
    level: 'objective',
    text: 'test',
    intensity: 1.0,
    lastReinforcedCycle: 10,
    decayCadence: 14,
    retirementThreshold: 0.15,
    createdAt: '2026-05-04T00:00:00Z',
    ...overrides,
  };
}

describe('decay', () => {
  it('no decay within cadence window', () => {
    const g = mkGoal({ intensity: 1.0, lastReinforcedCycle: 10, decayCadence: 14 });
    expect(decayIntensity(g, 20)).toBe(1.0);  // 10 elapsed, cadence 14 → no decay
    expect(decayIntensity(g, 24)).toBe(1.0);  // exactly at cadence
  });

  it('decay starts after cadence elapsed', () => {
    const g = mkGoal({ intensity: 1.0, lastReinforcedCycle: 10, decayCadence: 14 });
    const after = decayIntensity(g, 25); // 15 elapsed (1 past cadence)
    expect(after).toBeLessThan(1.0);
    expect(after).toBeGreaterThan(0.8);
  });

  it('reinforce bumps intensity toward 1.0', () => {
    expect(reinforceFn(mkGoal({ intensity: 0.5 }))).toBeCloseTo(0.65, 2);
    expect(reinforceFn(mkGoal({ intensity: 0.9 }))).toBeCloseTo(0.93, 2);
    expect(reinforceFn(mkGoal({ intensity: 1.0 }))).toBe(1.0);
  });

  it('default cadences: purpose > objective > initiative', () => {
    expect(DEFAULT_DECAY_CADENCE.purpose).toBeGreaterThan(DEFAULT_DECAY_CADENCE.objective);
    expect(DEFAULT_DECAY_CADENCE.objective).toBeGreaterThan(DEFAULT_DECAY_CADENCE.initiative);
  });

  it('default retirement thresholds: lower for higher levels', () => {
    expect(DEFAULT_RETIREMENT_THRESHOLD.purpose).toBeLessThan(DEFAULT_RETIREMENT_THRESHOLD.initiative);
  });
});

describe('Goals — accept + read', () => {
  it('accept candidate creates an active goal at intensity 1.0', () => {
    const g = createGoals({ dbPath: ':memory:' });
    const id = g.accept({ text: 'reach $5K MRR by day 60', level: 'objective' }, { currentCycle: 14 });
    const goal = g.get(id);
    expect(goal).toBeDefined();
    expect(goal?.intensity).toBe(1.0);
    expect(goal?.lastReinforcedCycle).toBe(14);
    expect(goal?.level).toBe('objective');
    expect(goal?.decayCadence).toBe(DEFAULT_DECAY_CADENCE.objective);
    g.close();
  });

  it('accept respects parentId + satisfactionCondition', () => {
    const g = createGoals({ dbPath: ':memory:' });
    const purposeId = g.accept({ text: 'operate AI co', level: 'purpose' }, { currentCycle: 0 });
    const objId = g.accept({
      text: 'reach $5K MRR',
      level: 'objective',
      parentId: purposeId,
      satisfactionCondition: 'MRR >= $5000',
    }, { currentCycle: 0 });
    const goal = g.get(objId);
    expect(goal?.parentId).toBe(purposeId);
    expect(goal?.satisfactionCondition).toBe('MRR >= $5000');
    g.close();
  });

  it('activeByLevel returns only goals at that level', () => {
    const g = createGoals({ dbPath: ':memory:' });
    g.accept({ text: 'p', level: 'purpose' }, { currentCycle: 0 });
    g.accept({ text: 'o1', level: 'objective' }, { currentCycle: 0 });
    g.accept({ text: 'o2', level: 'objective' }, { currentCycle: 0 });
    g.accept({ text: 'i', level: 'initiative' }, { currentCycle: 0 });
    expect(g.activeByLevel('purpose').length).toBe(1);
    expect(g.activeByLevel('objective').length).toBe(2);
    expect(g.activeByLevel('initiative').length).toBe(1);
    g.close();
  });
});

describe('Goals — reinforce + decayStep', () => {
  it('reinforce updates intensity and lastReinforcedCycle', () => {
    const g = createGoals({ dbPath: ':memory:' });
    const id = g.accept({ text: 'objective', level: 'objective' }, { currentCycle: 0 });
    // Decay enough to drop below 1.0 but stay above retirement threshold (0.15).
    // Cadence 14, threshold 0.15. At elapsed=20 (overshoot 6), factor = exp(-6/14) ≈ 0.65 → intensity 0.65.
    g.decayStep(20);
    expect(g.get(id)?.intensity).toBeLessThan(1.0);
    expect(g.get(id)?.intensity).toBeGreaterThan(0.15);
    const ok = g.reinforce(id, { currentCycle: 21 });
    expect(ok).toBe(true);
    const after = g.get(id);
    expect(after?.intensity).toBeGreaterThan(0.5);
    expect(after?.lastReinforcedCycle).toBe(21);
    g.close();
  });

  it('reinforce returns false for unknown id', () => {
    const g = createGoals({ dbPath: ':memory:' });
    expect(g.reinforce(999, { currentCycle: 0 })).toBe(false);
    g.close();
  });

  it('decayStep auto-retires goals below retirementThreshold', () => {
    const g = createGoals({ dbPath: ':memory:' });
    const id = g.accept({ text: 'fast initiative', level: 'initiative' }, { currentCycle: 0 });
    // Initiative cadence is 5, threshold 0.20. Big elapsed → far below threshold.
    const result = g.decayStep(200);
    expect(result.retiredThisStep).toBe(1);
    const goal = g.get(id);
    expect(goal?.retiredAt).toBeDefined();
    g.close();
  });

  it('reinforce on retired goal returns false', () => {
    const g = createGoals({ dbPath: ':memory:' });
    const id = g.accept({ text: 'i', level: 'initiative' }, { currentCycle: 0 });
    g.decayStep(200); // retires
    expect(g.reinforce(id, { currentCycle: 201 })).toBe(false);
    g.close();
  });

  it('active() excludes retired goals', () => {
    const g = createGoals({ dbPath: ':memory:' });
    g.accept({ text: 'a', level: 'initiative' }, { currentCycle: 0 });
    g.accept({ text: 'b', level: 'purpose' }, { currentCycle: 0 });
    // Initiative cadence 5, threshold 0.20. Purpose cadence 60, threshold 0.10.
    // At cycle 50: initiative overshoot 45, factor exp(-9) → far below 0.20 (retires).
    //              purpose elapsed 50 < cadence 60 (no decay).
    g.decayStep(50);
    expect(g.active().map(x => x.text).sort()).toEqual(['b']);
    g.close();
  });
});

describe('Goals — stack + renderBlock', () => {
  it('stack returns hierarchical view with dominant', () => {
    const g = createGoals({ dbPath: ':memory:' });
    g.accept({ text: 'purpose', level: 'purpose' }, { currentCycle: 0 });
    g.accept({ text: 'objective', level: 'objective' }, { currentCycle: 0 });
    const stack = g.stack(0);
    expect(stack.purposes.length).toBe(1);
    expect(stack.objectives.length).toBe(1);
    expect(stack.dominant).toBeDefined();
    g.close();
  });

  it('renderBlock produces multi-line output with all levels present', () => {
    const g = createGoals({ dbPath: ':memory:' });
    g.accept({ text: 'P', level: 'purpose' }, { currentCycle: 0 });
    g.accept({ text: 'O', level: 'objective' }, { currentCycle: 0 });
    g.accept({ text: 'I', level: 'initiative' }, { currentCycle: 0 });
    const block = g.renderBlock(0);
    expect(block).toContain('PURPOSE');
    expect(block).toContain('OBJECTIVE');
    expect(block).toContain('INITIATIVE');
    expect(block).toContain('DOMINANT');
    g.close();
  });

  it('renderBlock indicates empty stack', () => {
    const g = createGoals({ dbPath: ':memory:' });
    expect(g.renderBlock(0)).toContain('none active');
    g.close();
  });
});

describe('Goals — Constitution Principle II (no direct setGoal)', () => {
  it('public API exposes no setGoal/createGoal/addGoal/insertGoal method', () => {
    const g = createGoals({ dbPath: ':memory:' });
    const forbidden = ['setGoal', 'createGoal', 'addGoal', 'insertGoal', 'writeGoal', 'newGoal'];
    for (const m of forbidden) {
      expect((g as unknown as Record<string, unknown>)[m]).toBeUndefined();
    }
    g.close();
  });
});

describe('Goals — propose (dialectic-driven)', () => {
  it('returns parsed candidates from a mocked dialectic', async () => {
    const g = createGoals({ dbPath: ':memory:' });
    const candidates = await g.propose({
      recentActions: [{ action: 'shipped MVP', score: 0.9 }],
      context: 'small startup',
      level: 'objective',
      dialectic: async () => ({
        answer: '{"candidates":[{"text":"reach 100 users","level":"objective","satisfactionCondition":"users >= 100","reasoning":"shipped MVP, now grow"}]}',
      }),
    });
    expect(candidates.length).toBe(1);
    expect(candidates[0]?.text).toBe('reach 100 users');
    g.close();
  });

  it('returns empty array on parse failure', async () => {
    const g = createGoals({ dbPath: ':memory:' });
    const candidates = await g.propose({
      recentActions: [],
      context: '',
      level: 'objective',
      dialectic: async () => ({ answer: 'not JSON' }),
    });
    expect(candidates).toEqual([]);
    g.close();
  });
});
