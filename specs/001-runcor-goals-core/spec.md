# Feature Specification: runcor-goals v1.0 — Discovered Hierarchical Intention Stack

**Feature Branch**: `001-runcor-goals-core`
**Created**: 2026-05-04

## Summary

Standalone TypeScript library: 3-level discovered goal stack (Purpose / Objective / Initiative) with strategy-decay, pressure-signal output, dialectic-driven discovery. Goals are PROPOSED by reflection on activity, ACCEPTED by operator/agent. No direct top-level seeding.

## User Scenarios

### US1 — Propose goals from recent activity (P1)

```ts
import { createGoals } from 'runcor-goals';
const g = createGoals({ dbPath: ':memory:' });

const candidates = await g.propose({
  recentActions: [...],
  context: 'autonomous AI company, day 14',
  level: 'objective', // 'purpose' | 'objective' | 'initiative'
  dialectic,
});
// candidates: array of { text, level, parentId?, satisfactionCondition, reasoning }
```

### US2 — Accept a candidate as an active goal (P1)

```ts
const goalId = g.accept(candidates[0], { currentCycle: 14 });
```

### US3 — Read the current goal stack (P1)

```ts
const stack = g.stack(currentCycle);
// { purposes, objectives, initiatives, dominant, summary, decayStatus }
```

### US4 — Reinforce a goal (P1)

```ts
g.reinforce(goalId, { currentCycle: 16, evidence: 'made progress' });
// updates lastReinforcedCycle and intensity
```

### US5 — Decay step (P1)

```ts
g.decayStep(currentCycle);
// goals not reinforced lose intensity; goals below retirementThreshold auto-retire
```

### US6 — Render goal-stack pressure block (P1)

```ts
const block = g.renderBlock(currentCycle);
// CURRENT GOAL STACK (cycle 14):
//   PURPOSE: "operate an autonomous AI company that earns its existence" (intensity 0.92, last reinforced 0)
//   OBJECTIVE: "..." (intensity 0.78)
//   INITIATIVE: "..." (intensity 0.65)
//   DOMINANT: PURPOSE
//   STATUS: 1 retired this cycle
```

## Requirements

- **FR-001**: `createGoals(options)` factory.
- **FR-002**: `propose()` async dialectic-driven candidate generation; library does NOT call LLMs directly.
- **FR-003**: `accept()` adds candidate to active goal stack; assigns ID.
- **FR-004**: `reinforce()` updates lastReinforcedCycle + intensity.
- **FR-005**: `decayStep()` advances decay; auto-retires goals below threshold.
- **FR-006**: `stack()` returns the current hierarchical view.
- **FR-007**: `renderBlock()` produces prompt-injection text.
- **FR-008**: System MUST persist to local SQLite (configurable path).
- **FR-009**: System MUST NOT expose direct `setGoal()` for arbitrary text — only accept() of dialectic-produced candidates.
- **FR-010**: System MUST NOT fire actions or auto-pursue.
- **FR-011**: Three levels enforced: 'purpose' | 'objective' | 'initiative'.
- **FR-012**: Lower-level goals MUST reference a parent goal at the level above.
- **FR-013**: TypeScript strict mode.

## Key Entities

- **Goal** — `{ id, level, text, parentId?, satisfactionCondition?, intensity, lastReinforcedCycle, decayCadence, retirementThreshold, createdAt, retiredAt? }`
- **GoalCandidate** — proposed by dialectic, not yet accepted: `{ text, level, parentId?, satisfactionCondition, reasoning }`
- **GoalStackPressure** — `{ purposes, objectives, initiatives, dominant, summary, decayStatus }`
- **DialecticLike** — minimal contract for the dialectic dependency

## Success Criteria

- **SC-001**: 1000 active goals + decayStep < 50ms
- **SC-002**: Bundle ≤ 25KB excluding better-sqlite3
- **SC-003**: Zero modifications to other siblings
- **SC-004**: No goals can be created via direct API write (Constitution Principle II — accept() is the only entry)

## Constitutional Alignment

- Principle I → SC-003
- Principle II → FR-002, FR-003, FR-009, SC-004
- Principle III → FR-005, US5 (auto-retirement)
- Principle IV → FR-011, FR-012
- Principle V → FR-010
