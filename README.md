# runcor-goals

> Discovered hierarchical intention stack for AI agents.
> Purpose / Objective / Initiative. Strategy-decay. Dialectic-driven discovery.
> Pressure-signal output. **Goals are discovered, not seeded.**

`runcor-goals` is the cognitive substrate's "what am I trying to do" layer. Three explicit levels (Purpose / Objective / Initiative); each carries decay semantics so unreinforced strategies fade and unmaintained goals retire automatically. Goals are DISCOVERED by reflecting on activity via [`runcor-dialectic`](https://github.com/runcor-ai/runcor-dialectic), then ACCEPTED by the operator or agent. No direct seeding of top-level Purpose.

This is the architectural answer to two AGI-harness commitments:
- "Purpose is discovered (not seeded)" — the seed is Laws + Environment + Budget + Drives
- "Strategic Drift Detection — decay for strategies" — from runcor.ai/lessons-learned-1

## Install

```bash
npm install runcor-goals
```

## Quickstart

```ts
import { createGoals } from 'runcor-goals';
import { dialectic } from 'runcor-dialectic';

const g = createGoals({ dbPath: './goals.db' });

// Propose goals from recent activity
const candidates = await g.propose({
  recentActions: [/* ... */],
  context: 'autonomous AI company, day 14',
  level: 'objective',
  dialectic,
});

// Accept one as an active goal
const id = g.accept(candidates[0], { currentCycle: 14 });

// Reinforce as the agent makes progress
g.reinforce(id, { currentCycle: 16, evidence: 'shipped MVP' });

// Each cycle: advance decay
g.decayStep(/* currentCycle */ 17);

// Read current stack for prompt injection
console.log(g.renderBlock(17));
```

## License

MIT.
