// Dialectic-driven goal proposal.

import type { GoalCandidate, ProposeInput } from './types.js';

const PROPOSE_PROMPT = (input: ProposeInput): string => {
  const actionLines = input.recentActions
    .map((a, i) => `  ${i + 1}. ${a.action}${a.score !== undefined ? ` (score=${a.score.toFixed(2)})` : ''}`)
    .join('\n');
  return `You are proposing goals for an autonomous AI agent based on its recent activity.

LEVEL: ${input.level}
${input.parentId !== undefined ? `PARENT GOAL ID (for hierarchy): ${input.parentId}` : ''}

CONTEXT: ${input.context}

RECENT ACTIONS:
${actionLines || '  (none)'}

LEVEL DEFINITIONS:
- purpose: long-term reason the agent exists in this environment (e.g. "operate an autonomous AI company that earns its existence")
- objective: multi-cycle aim that serves the purpose (e.g. "achieve $5K MRR by day 60")
- initiative: concrete short-term effort that serves an objective (e.g. "launch outbound email campaign in next 7 cycles")

TASK: Propose 1-3 candidate goals at the requested level. Each goal MUST:
- Be specific and falsifiable
- Have a satisfactionCondition that the agent can later verify
- Reference the parent (if applicable) only via parentId
- Be motivated by the recent actions / context (not arbitrary)

Respond with ONLY a JSON object:
{
  "candidates": [
    {
      "text": "<one-sentence goal statement>",
      "level": "${input.level}",
      "parentId": ${input.parentId ?? 'null'},
      "satisfactionCondition": "<how the agent will know this is satisfied>",
      "reasoning": "<one sentence on why the recent activity points to this goal>"
    }
  ]
}`;
};

export async function proposeGoals(input: ProposeInput): Promise<GoalCandidate[]> {
  const prompt = PROPOSE_PROMPT(input);
  const result = await input.dialectic({ problem: prompt, maxRounds: 1 });
  const match = result.answer.match(/\{[\s\S]*?"candidates"[\s\S]*\}/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]) as { candidates?: unknown };
    if (!Array.isArray(parsed.candidates)) return [];
    return (parsed.candidates as unknown[])
      .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
      .filter((c) => typeof c['text'] === 'string' && typeof c['level'] === 'string')
      .map((c) => {
        const cand: GoalCandidate = {
          text: c['text'] as string,
          level: c['level'] as GoalCandidate['level'],
        };
        if (typeof c['parentId'] === 'number') cand.parentId = c['parentId'];
        if (typeof c['satisfactionCondition'] === 'string') cand.satisfactionCondition = c['satisfactionCondition'];
        if (typeof c['reasoning'] === 'string') cand.reasoning = c['reasoning'];
        return cand;
      });
  } catch {
    return [];
  }
}
