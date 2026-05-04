// SQLite-backed goal store.

import type Database from 'better-sqlite3';
import type { Goal, GoalLevel } from './types.js';

export class GoalStore {
  constructor(private db: Database.Database) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS goals (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        level                 TEXT NOT NULL,
        text                  TEXT NOT NULL,
        parent_id             INTEGER,
        satisfaction_condition TEXT,
        intensity             REAL NOT NULL,
        last_reinforced_cycle INTEGER NOT NULL,
        decay_cadence         INTEGER NOT NULL,
        retirement_threshold  REAL NOT NULL,
        created_at            TEXT NOT NULL,
        retired_at            TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_goals_level ON goals(level);
      CREATE INDEX IF NOT EXISTS idx_goals_active ON goals(retired_at);
    `);
  }

  add(goal: Omit<Goal, 'id'>): Goal {
    const info = this.db.prepare(`
      INSERT INTO goals (
        level, text, parent_id, satisfaction_condition, intensity,
        last_reinforced_cycle, decay_cadence, retirement_threshold,
        created_at, retired_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      goal.level, goal.text, goal.parentId ?? null, goal.satisfactionCondition ?? null,
      goal.intensity, goal.lastReinforcedCycle, goal.decayCadence, goal.retirementThreshold,
      goal.createdAt, goal.retiredAt ?? null,
    );
    return { ...goal, id: info.lastInsertRowid as number };
  }

  get(id: number): Goal | undefined {
    const row = this.db.prepare(`SELECT * FROM goals WHERE id = ?`).get(id) as StoreRow | undefined;
    return row ? rowToGoal(row) : undefined;
  }

  active(): Goal[] {
    const rows = this.db.prepare(`SELECT * FROM goals WHERE retired_at IS NULL ORDER BY level, intensity DESC`).all() as StoreRow[];
    return rows.map(rowToGoal);
  }

  activeByLevel(level: GoalLevel): Goal[] {
    const rows = this.db.prepare(`SELECT * FROM goals WHERE retired_at IS NULL AND level = ? ORDER BY intensity DESC`).all(level) as StoreRow[];
    return rows.map(rowToGoal);
  }

  updateIntensity(id: number, intensity: number): void {
    this.db.prepare(`UPDATE goals SET intensity = ? WHERE id = ?`).run(intensity, id);
  }

  reinforce(id: number, intensity: number, cycle: number): void {
    this.db.prepare(`
      UPDATE goals SET intensity = ?, last_reinforced_cycle = ? WHERE id = ?
    `).run(intensity, cycle, id);
  }

  retire(id: number, retiredAt: string): void {
    this.db.prepare(`UPDATE goals SET retired_at = ? WHERE id = ?`).run(retiredAt, id);
  }
}

interface StoreRow {
  id: number; level: string; text: string; parent_id: number | null;
  satisfaction_condition: string | null; intensity: number; last_reinforced_cycle: number;
  decay_cadence: number; retirement_threshold: number; created_at: string; retired_at: string | null;
}

function rowToGoal(row: StoreRow): Goal {
  const g: Goal = {
    id: row.id,
    level: row.level as GoalLevel,
    text: row.text,
    intensity: row.intensity,
    lastReinforcedCycle: row.last_reinforced_cycle,
    decayCadence: row.decay_cadence,
    retirementThreshold: row.retirement_threshold,
    createdAt: row.created_at,
  };
  if (row.parent_id !== null) g.parentId = row.parent_id;
  if (row.satisfaction_condition !== null) g.satisfactionCondition = row.satisfaction_condition;
  if (row.retired_at !== null) g.retiredAt = row.retired_at;
  return g;
}
