import { evaluateCondition } from '@/domain/content/conditions'
import type { StoryBundle, Trigger } from '@/domain/content/storySchemas'
import type { GameRule } from '@/domain/game/processor'
import type { GameFact, GameState } from '@/domain/game/types'
import { toGameEffect } from './interpreter'

/**
 * Turns declarative story content into Game Rules (ARCHITECTURE §10.3).
 *
 * Triggers react to facts; the objective rule completes active objectives
 * whose `completeWhen` condition is satisfied. The engine's dispatch loop
 * handles chained effects and guards against cycles.
 */

export function matchesFact(fact: GameFact, match: Trigger['match']): boolean {
  if (!match) {
    return true
  }

  const record = fact as Record<string, unknown>
  return Object.entries(match).every(([key, value]) => Object.is(record[key], value))
}

export function buildStoryRules(story: StoryBundle): GameRule[] {
  const triggers = story.triggers
    .map((trigger, index) => ({ trigger, index }))
    .sort(
      (left, right) =>
        (right.trigger.priority ?? 0) - (left.trigger.priority ?? 0) || left.index - right.index,
    )

  const triggerRules: GameRule[] = triggers.map(({ trigger }) => ({
    id: `trigger-${trigger.id}`,
    source: `story:${trigger.id}`,
    on: trigger.on as GameFact['type'] | '*',
    when: (fact: GameFact, state: GameState) =>
      matchesFact(fact, trigger.match) && evaluateCondition(trigger.when, state),
    effects: () => trigger.run.map(toGameEffect),
  }))

  const objectiveRule: GameRule = {
    id: 'objectives',
    source: 'story:objectives',
    on: '*',
    effects: (_fact, state) =>
      [...story.objectives]
        .sort((left, right) => left.order - right.order)
        .filter(
          (objective) =>
            state.story.objectives[objective.id] === 'active' &&
            evaluateCondition(objective.completeWhen, state),
        )
        .map((objective) => ({
          type: 'completeObjective' as const,
          objectiveId: objective.id,
        })),
  }

  return [...triggerRules, objectiveRule]
}
