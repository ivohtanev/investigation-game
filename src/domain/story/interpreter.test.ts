import { describe, expect, it } from 'vitest'
import type { Scene } from '@/domain/content/storySchemas'
import {
  choiceOptions,
  isSceneFinished,
  remainingEffects,
  sceneStepAt,
  stepEffects,
} from './interpreter'

const scene: Scene = {
  id: 'intro',
  kind: 'intro',
  steps: [
    { type: 'say', text: 'Първи ред.' },
    { type: 'setFlag', flag: 'seen-intro', value: true },
    {
      type: 'effect',
      effect: { type: 'startObjective', objectiveId: 'read-report' },
    },
    {
      type: 'choice',
      options: [
        {
          id: 'accept',
          text: 'Приемам',
          effects: [{ type: 'setFlag', flag: 'accepted', value: true }],
        },
        {
          id: 'decline',
          text: 'Отказвам',
          effects: [{ type: 'setFlag', flag: 'declined', value: true }],
        },
      ],
    },
    { type: 'wait', ms: 10 },
  ],
}

describe('story interpreter', () => {
  it('reads steps by cursor and detects the end', () => {
    expect(sceneStepAt(scene, 0)).toEqual({ type: 'say', text: 'Първи ред.' })
    expect(sceneStepAt(scene, 5)).toBeUndefined()
    expect(isSceneFinished(scene, 4)).toBe(false)
    expect(isSceneFinished(scene, 5)).toBe(true)
  })

  it('turns immediate steps into effects', () => {
    expect(stepEffects(scene.steps[1]!)).toEqual([
      { type: 'setFlag', flag: 'seen-intro', value: true },
    ])
    expect(stepEffects(scene.steps[2]!)).toEqual([
      { type: 'startObjective', objectiveId: 'read-report' },
    ])
    expect(stepEffects(scene.steps[0]!)).toEqual([])
  })

  it('exposes choice options only for choice steps', () => {
    expect(choiceOptions(scene.steps[3]!)).toHaveLength(2)
    expect(choiceOptions(scene.steps[0]!)).toEqual([])
  })

  it('collects remaining effects for a skip, using the first choice option', () => {
    expect(remainingEffects(scene, 1)).toEqual([
      { type: 'setFlag', flag: 'seen-intro', value: true },
      { type: 'startObjective', objectiveId: 'read-report' },
      { type: 'setFlag', flag: 'accepted', value: true },
    ])
  })
})
