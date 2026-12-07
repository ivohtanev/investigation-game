import { describe, expect, it } from 'vitest'
import type { StoryBundle } from '@/domain/content/storySchemas'
import { GameEngine } from '@/domain/game/processor'
import { INERT_READING_FACTS, createInitialGameState } from '@/domain/game/types'
import { buildStoryRules, matchesFact } from './rules'

const story: StoryBundle = {
  scenes: [],
  triggers: [
    {
      id: 'admin-solved',
      on: 'GATE_SOLVED',
      match: { gateId: 'gate-admin' },
      when: { flag: 'case-opened' },
      run: [
        { type: 'setFlag', flag: 'admin-accessed', value: true },
        { type: 'revealDocument', documentId: 'doc-hidden' },
      ],
    },
    {
      id: 'app-opened',
      on: 'APP_OPENED',
      match: { appId: 'email' },
      run: [{ type: 'addEvidence', evidenceId: 'ev-email' }],
    },
  ],
}

describe('story rules', () => {
  it('matches only the requested fact fields', () => {
    expect(
      matchesFact(
        { type: 'DOCUMENT_READ', documentId: 'doc-report' },
        { documentId: 'doc-report' },
      ),
    ).toBe(true)
    expect(
      matchesFact({ type: 'DOCUMENT_READ', documentId: 'doc-other' }, { documentId: 'doc-report' }),
    ).toBe(false)
    expect(matchesFact({ type: 'CASE_STARTED', caseId: 'demo' }, undefined)).toBe(true)
  })

  it('runs trigger effects when fact and condition match', () => {
    const state = createInitialGameState('demo')
    state.story.flags['case-opened'] = true
    const engine = new GameEngine(state, {
      rules: buildStoryRules(story),
      gateValidator: () => ({ ok: true }),
    })

    const result = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-admin',
      secret: '2054-4b',
      source: 'player',
    })

    expect(result.state.story.flags['admin-accessed']).toBe(true)
    expect(result.state.revealed.documents).toContain('doc-hidden')
  })

  it('does not run a trigger when its condition is false', () => {
    const engine = new GameEngine(createInitialGameState('demo'), {
      rules: buildStoryRules(story),
      gateValidator: () => ({ ok: true }),
    })

    const result = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-admin',
      secret: '2054-4b',
      source: 'player',
    })

    expect(result.state.story.flags['admin-accessed']).toBeUndefined()
    expect(result.state.revealed.documents).toEqual([])
  })

  it('does not run when the fact match fails', () => {
    const state = createInitialGameState('demo')
    state.story.flags['case-opened'] = true
    const engine = new GameEngine(state, { rules: buildStoryRules(story) })

    const result = engine.dispatch({ type: 'RECORD_APP_OPEN', appId: 'browser' })

    expect(result.state.investigation.evidenceIds).toEqual([])
  })

  it.each(INERT_READING_FACTS)('rejects a trigger on inert fact %s', (factType) => {
    const invalid: StoryBundle = {
      scenes: [],
      triggers: [{ id: 'forbidden', on: factType, run: [] }],
    }

    expect(() => buildStoryRules(invalid)).toThrow(/inert reading fact/)
  })
})
