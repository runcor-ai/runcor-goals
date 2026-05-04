<!--
Sync Impact Report
==================
Version change: 0.0.0 → 1.0.0 (initial ratification)
-->

# runcor-goals Constitution

## Core Principles

### I. Standalone Sibling First (NON-NEGOTIABLE)

`runcor-goals` MUST be a standalone Node.js package. No modifications to other runcor siblings.

### II. Discovered, Not Seeded (NON-NEGOTIABLE)

Goals are DISCOVERED by the agent through dialectic-driven reflection on its activity, not seeded by the founder. Even Purpose (the topmost level) is discoverable. The library's API exposes:
- `propose()` — dialectic generates candidate goals from recent activity
- `accept()` — operator/agent ratifies a candidate as an active goal
- NO direct `setGoal()` for top-level Purpose (must come through propose+accept)

The seed is what comes from outside the goal stack: Laws + Environment + Budget + Drives. Goals emerge from acting under those.

Rationale: From AGI-harness commitment 2026-05-03 — "Purpose is discovered (not seeded). Seed = Laws + Environment + Budget + Drives." Auto-seeding goals from a config bypasses the discovery loop and freezes the agent into a config-time worldview.

### III. Strategy-Decay (NON-NEGOTIABLE)

Strategies (and goals at all levels) MUST decay if not reinforced. Each goal carries `lastReinforcedCycle` — when (currentCycle - lastReinforcedCycle) > the goal's cadence, intensity drops. Goals that drop below `retirementThreshold` are retired automatically.

Rationale: From `runcor.ai/lessons-learned-1/` — "Strategic Drift Detection — decay for strategies." The 16-day experiment's CEO locked into "customer success focus" Day 3 and never re-evaluated. Strategies need lifecycle rules analogous to runcor-memory's M-formula: disuse-decay AND misuse-decay.

### IV. Hierarchical (Purpose / Objective / Initiative)

Three explicit levels:
- **Purpose** — long-term reason the agent exists in this environment
- **Objective** — multi-cycle aim that serves the Purpose
- **Initiative** — concrete short-term effort that serves an Objective

Each level has different cadence semantics (Purpose decays slowest, Initiative fastest). Goals at lower levels MUST reference a parent.

### V. Pressure Mechanism, Not Auto-Action

The library produces a `GoalStackPressure` object (current goals, dominant goal, decay status) for prompt injection. It does NOT call agents, fire actions, or auto-pursue goals. The consumer's runtime decides what to do.

## Quality Gates

- Vitest, ≥80% coverage on `src/`, 100% on `src/decay.ts`
- TypeScript strict mode

## Governance

Standard semver amendments via `specs/NNN-amendment-...`.

**Version**: 1.0.0 | **Ratified**: 2026-05-04
