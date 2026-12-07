import { evaluateCondition } from '@/domain/content/conditions'
import type { StoryBundle, Trigger } from '@/domain/content/storySchemas'
import type { GameRule } from '@/domain/game/processor'
import { INERT_READING_FACTS, type GameFact, type GameState } from '@/domain/game/types'
import { toGameEffect } from './interpreter'

/**
 * Turns declarative scene triggers into Game Rules (ARCHITECTURE §10.3, v2).
 *
 * Objectives are removed; triggers are forbidden from reacting to inert
 * reading facts (`DOCUMENT_READ`, `EMAIL_READ`, `URL_OPENED`, `AUDIO_PLAYED`).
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

  return triggers.map(({ trigger }) => {
    if ((INERT_READING_FACTS as readonly string[]).includes(trigger.on)) {
      throw new Error(`Trigger "${trigger.id}" cannot react to inert reading fact "${trigger.on}"`)
    }

    return {
      id: `trigger-${trigger.id}`,
      source: `story:${trigger.id}`,
      on: trigger.on as GameFact['type'] | '*',
      when: (fact: GameFact, state: GameState) =>
        matchesFact(fact, trigger.match) && evaluateCondition(trigger.when, state),
      effects: () => trigger.run.map(toGameEffect),
    }
  })
}
