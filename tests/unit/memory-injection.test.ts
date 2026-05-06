// Tests for V2-002 memory injection (T038).

import { describe, it, expect } from 'vitest';
import { createGoals } from '../../src/index.js';
import type { MemoryRecorder } from '../../src/index.js';

interface CapturedRecord {
  content: string;
  options?: { tags?: string[]; R?: number; source?: string };
}

function makeMockMemory(): { recorder: MemoryRecorder; records: CapturedRecord[] } {
  const records: CapturedRecord[] = [];
  return {
    records,
    recorder: {
      async record(content, options) {
        records.push({ content, options });
        return { nodeId: `mock-${records.length}` };
      },
    },
  };
}

const settle = () => new Promise((r) => setImmediate(r));

describe('memory injection — accept / reinforce / retire', () => {
  it('records accept event with goal-shape tags', async () => {
    const memory = makeMockMemory();
    const goals = createGoals({ dbPath: ':memory:', memory: memory.recorder });

    const id = goals.accept(
      { text: 'Ship the experiment honestly', level: 'purpose' },
      { currentCycle: 1 },
    );
    await settle();

    expect(memory.records.length).toBe(1);
    const rec = memory.records[0];
    expect(rec.options?.tags).toContain('goal');
    expect(rec.options?.tags).toContain('level:purpose');
    expect(rec.options?.tags).toContain(`goal_id:${id}`);
    expect(rec.options?.tags).toContain('goal_proposal');
    expect(rec.options?.tags).toContain('status:accepted');
    expect(rec.options?.source).toBe('runcor-goals');
    expect(rec.options?.R).toBe(0.7);
    expect(rec.content).toContain('Ship the experiment honestly');
    expect(rec.content).toContain('purpose');

    goals.close();
  });

  it('does NOT record when memory is absent', async () => {
    const goals = createGoals({ dbPath: ':memory:' });
    const id = goals.accept({ text: 'Test', level: 'objective' }, { currentCycle: 1 });
    await settle();

    expect(id).toBeGreaterThan(0);
    expect(goals.get(id)?.text).toBe('Test');
    goals.close();
  });

  it('records reinforce events', async () => {
    const memory = makeMockMemory();
    const goals = createGoals({ dbPath: ':memory:', memory: memory.recorder });

    const id = goals.accept({ text: 'g', level: 'objective' }, { currentCycle: 1 });
    await settle();
    const beforeReinforce = memory.records.length;

    const ok = goals.reinforce(id, { currentCycle: 5, evidence: 'shipped milestone' });
    await settle();

    expect(ok).toBe(true);
    expect(memory.records.length).toBe(beforeReinforce + 1);
    const rec = memory.records[memory.records.length - 1];
    expect(rec.options?.tags).toContain('goal_reinforced');
    expect(rec.options?.tags).toContain(`goal_id:${id}`);
    expect(rec.content).toContain('shipped milestone');

    goals.close();
  });

  it('does not record reinforce when goal does not exist', async () => {
    const memory = makeMockMemory();
    const goals = createGoals({ dbPath: ':memory:', memory: memory.recorder });

    const ok = goals.reinforce(999, { currentCycle: 1 });
    await settle();

    expect(ok).toBe(false);
    expect(memory.records.length).toBe(0);
    goals.close();
  });

  it('records retirement events from decayStep', async () => {
    const memory = makeMockMemory();
    const goals = createGoals({ dbPath: ':memory:', memory: memory.recorder });

    // An "initiative" decays much faster than purpose / objective per DEFAULT_DECAY_CADENCE.
    // Accept at cycle 1, then advance to a cycle far beyond decayCadence so the intensity
    // drops below retirementThreshold.
    const id = goals.accept({ text: 'tactical move', level: 'initiative' }, { currentCycle: 1 });
    await settle();
    const beforeDecay = memory.records.length;

    // Drive decay way past cadence to force retirement
    goals.decayStep(10000);
    await settle();

    const retiredRecords = memory.records.slice(beforeDecay).filter((r) => r.options?.tags?.includes('goal_retired'));
    expect(retiredRecords.length).toBeGreaterThanOrEqual(1);
    const rec = retiredRecords[0];
    expect(rec.options?.tags).toContain(`goal_id:${id}`);
    expect(rec.content).toContain('Goal retired');

    goals.close();
  });

  it('source field is set to runcor-goals on all events', async () => {
    const memory = makeMockMemory();
    const goals = createGoals({ dbPath: ':memory:', memory: memory.recorder });

    goals.accept({ text: 'x', level: 'purpose' }, { currentCycle: 1 });
    goals.reinforce(1, { currentCycle: 2 });
    await settle();

    for (const rec of memory.records) {
      expect(rec.options?.source).toBe('runcor-goals');
    }
    goals.close();
  });

  it('memory.record errors do not break local store flow', async () => {
    const failingMemory: MemoryRecorder = {
      record: async () => {
        throw new Error('simulated memory failure');
      },
    };

    const goals = createGoals({ dbPath: ':memory:', memory: failingMemory });
    const id = goals.accept({ text: 'g', level: 'objective' }, { currentCycle: 1 });
    await settle();

    // Local store still functional despite memory.record throwing.
    expect(goals.get(id)?.text).toBe('g');
    goals.close();
  });
});
