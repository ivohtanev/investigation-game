import type { Scene, SceneStep, StoryEffect } from '@/domain/content/storySchemas'
import type { Effect } from '@/domain/game/types'

/**
 * Pure Story Interpreter helpers (ARCHITECTURE §10.1).
 *
 * The interpreter only knows domain models: no React, DOM or animation.
 */

export function sceneStepAt(scene: Scene, cursor: number): SceneStep | undefined {
  return scene.steps[cursor]
}

export function isSceneFinished(scene: Scene, cursor: number): boolean {
  return cursor >= scene.steps.length
}

/** Effects that a step applies immediately when it is reached. */
export function stepEffects(step: SceneStep): StoryEffect[] {
  switch (step.type) {
    case 'setFlag':
      return [{ type: 'setFlag', flag: step.flag, value: step.value }]
    case 'effect':
      return [step.effect]
    default:
      return []
  }
}

export function choiceOptions(
  step: SceneStep,
): readonly { id: string; text: string; effects: StoryEffect[] }[] {
  return step.type === 'choice' ? step.options : []
}

/**
 * Effects that a skip must apply to keep flags and reveals consistent with a
 * full playthrough. For a choice the first option is treated as the default.
 */
export function remainingEffects(scene: Scene, cursor: number): StoryEffect[] {
  return scene.steps.slice(cursor).flatMap((step) => {
    if (step.type === 'choice') {
      return step.options[0]?.effects ?? []
    }
    return stepEffects(step)
  })
}

/** Story effects share the Game Effect shape; this keeps the boundary explicit. */
export function toGameEffect(effect: StoryEffect): Effect {
  return effect
}
