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
  revealDocument: { type: 'revealDocument', documentId: 'doc-1' },
  revealThread: { type: 'revealThread', threadId: 'thread-1' },
  addEmail: { type: 'addEmail', threadId: 'thread-1' },
  addEvidence: { type: 'addEvidence', evidenceId: 'ev-1' },
  setFlag: { type: 'setFlag', flag: 'flag-1', value: true },
  startScene: { type: 'startScene', sceneId: 'scene-1' },
  openApp: { type: 'openApp', appId: 'email' },
  navigate: { type: 'navigate', to: '/desk' },
}

describe('терминологичен guard', () => {
  it('runtime масивите са изчерпателни', () => {
    expect(COMMAND_TYPES_EXHAUSTIVE).toBe(true)
    expect(FACT_TYPES_EXHAUSTIVE).toBe(true)
    expect(EFFECT_TYPES_EXHAUSTIVE).toBe(true)
  })

  it('всяка команда има дефиниран факт', () => {
    expect(Object.keys(COMMAND_FACT).sort()).toEqual([...COMMAND_TYPES].sort())

    for (const command of COMMAND_TYPES) {
      const fact = COMMAND_FACT[command]
      const facts = Array.isArray(fact) ? fact : [fact]
      expect(facts.length).toBeGreaterThan(0)
      for (const entry of facts) {
        expect(FACT_TYPES).toContain(entry)
      }
    }

    expect(COMMAND_FACT.SUBMIT_GATE).toEqual(['GATE_SOLVED', 'GATE_REJECTED'])
    expect(COMMAND_FACT.SUBMIT_SOLUTION).toEqual(['SOLUTION_ACCEPTED', 'SOLUTION_REJECTED'])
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

  it('не използва забранените v1 типове', () => {
    const commands = COMMAND_TYPES as readonly string[]
    const facts = FACT_TYPES as readonly string[]
    const effects = EFFECT_TYPES as readonly string[]

    for (const forbidden of [
      'START_OBJECTIVE',
      'COMPLETE_OBJECTIVE',
      'NOTIFY',
      'UNLOCK_APP',
      'UNLOCK_URL',
    ]) {
      expect(commands).not.toContain(forbidden)
    }

    expect(facts).not.toContain('OBJECTIVE_STARTED')
    expect(facts).not.toContain('OBJECTIVE_COMPLETED')
    expect(facts).not.toContain('APP_UNLOCKED')
    expect(facts).not.toContain('URL_UNLOCKED')
    expect(effects).not.toContain('notify')
    expect(effects).not.toContain('startObjective')
    expect(effects).not.toContain('completeObjective')
    expect(effects).not.toContain('unlockApp')
    expect(effects).not.toContain('unlockUrl')
  })
})
