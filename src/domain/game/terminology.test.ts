import { describe, expect, it } from 'vitest'
import { effectToCommand } from './processor'
import {
  COMMAND_FACT,
  COMMAND_TYPES,
  COMMAND_TYPES_EXHAUSTIVE,
  EFFECT_COMMAND,
  EFFECT_TYPES,
  EFFECT_TYPES_EXHAUSTIVE,
  FACT_TYPES,
  FACT_TYPES_EXHAUSTIVE,
} from './terminology'
import type { Effect } from './types'

const EFFECT_SAMPLES: { [K in Effect['type']]: Extract<Effect, { type: K }> } = {
  addEvidence: { type: 'addEvidence', evidenceId: 'ev-1' },
  startObjective: { type: 'startObjective', objectiveId: 'obj-1' },
  completeObjective: { type: 'completeObjective', objectiveId: 'obj-1' },
  setFlag: { type: 'setFlag', flag: 'flag-1', value: true },
  startScene: { type: 'startScene', sceneId: 'scene-1' },
  notify: { type: 'notify', title: 'Заглавие', body: 'Текст' },
  unlockApp: { type: 'unlockApp', appId: 'email' },
  unlockUrl: { type: 'unlockUrl', url: 'https://example.test' },
  addEmail: { type: 'addEmail', threadId: 'thread-1' },
  openApp: { type: 'openApp', appId: 'email' },
  navigate: { type: 'navigate', to: '/desk' },
}

describe('терминологичен guard', () => {
  it('runtime масивите са изчерпателни', () => {
    expect(COMMAND_TYPES_EXHAUSTIVE).toBe(true)
    expect(FACT_TYPES_EXHAUSTIVE).toBe(true)
    expect(EFFECT_TYPES_EXHAUSTIVE).toBe(true)
  })

  it('всяка команда има дефиниран факт или е NOTIFY', () => {
    expect(Object.keys(COMMAND_FACT).sort()).toEqual([...COMMAND_TYPES].sort())

    for (const command of COMMAND_TYPES) {
      const fact = COMMAND_FACT[command]
      if (command === 'NOTIFY') {
        expect(fact).toBeNull()
      } else {
        expect(fact).not.toBeNull()
        expect(FACT_TYPES).toContain(fact)
      }
    }
  })

  it('всеки не-навигационен ефект сочи към съществуваща команда', () => {
    const commandEffects = EFFECT_TYPES.filter(
      (effect) => effect !== 'openApp' && effect !== 'navigate',
    )
    expect(Object.keys(EFFECT_COMMAND).sort()).toEqual([...commandEffects].sort())

    for (const effect of commandEffects) {
      expect(COMMAND_TYPES).toContain(EFFECT_COMMAND[effect])
    }
  })

  it('effectToCommand съвпада с EFFECT_COMMAND за всеки ефект', () => {
    for (const effect of Object.values(EFFECT_SAMPLES)) {
      const command = effectToCommand(effect)
      if (effect.type === 'openApp' || effect.type === 'navigate') {
        expect(command).toBeNull()
      } else {
        expect(command?.type).toBe(EFFECT_COMMAND[effect.type])
      }
    }
  })

  it('не използва забранените UNLOCK_EVIDENCE / EVIDENCE_UNLOCKED', () => {
    expect(COMMAND_TYPES as readonly string[]).not.toContain('UNLOCK_EVIDENCE')
    expect(FACT_TYPES as readonly string[]).not.toContain('EVIDENCE_UNLOCKED')
  })
})
