import { describe, expect, it } from 'vitest'
import { createInitialGameState } from '@/domain/game/types'
import { evaluateCondition } from './conditions'

describe('evaluateCondition', () => {
  it('treats a missing condition as satisfied', () => {
    expect(evaluateCondition(undefined, createInitialGameState('demo'))).toBe(true)
  })

  it('checks flags, solved gates and evidence', () => {
    const state = createInitialGameState('demo')
    state.story.flags['case-opened'] = true
    state.gates.solved.push('gate-records-admin')
    state.investigation.evidenceIds.push('ev-door')

    expect(evaluateCondition({ flag: 'case-opened' }, state)).toBe(true)
    expect(evaluateCondition({ gateSolved: 'gate-records-admin' }, state)).toBe(true)
    expect(evaluateCondition({ evidence: 'ev-door' }, state)).toBe(true)
    expect(evaluateCondition({ flag: 'missing-flag' }, state)).toBe(false)
    expect(evaluateCondition({ gateSolved: 'gate-other' }, state)).toBe(false)
    expect(evaluateCondition({ evidence: 'ev-missing' }, state)).toBe(false)
  })

  it('ignores reading progress because reading facts are inert', () => {
    const state = createInitialGameState('demo')
    state.reading.documents.push('doc-a')
    state.reading.emails.push('thread-a:msg-1')
    state.reading.audio.push('audio-a')
    state.browser.visitedUrls.push('https://example.test/page-a')

    expect(evaluateCondition({ flag: 'case-opened' }, state)).toBe(false)
    expect(evaluateCondition({ evidence: 'ev-door' }, state)).toBe(false)
  })

  it('combines all, any and not recursively', () => {
    const state = createInitialGameState('demo')
    state.story.flags['case-opened'] = true

    expect(
      evaluateCondition(
        {
          all: [{ flag: 'case-opened' }, { not: { flag: 'case-closed' } }],
        },
        state,
      ),
    ).toBe(true)

    expect(
      evaluateCondition(
        {
          any: [{ flag: 'case-closed' }, { flag: 'case-opened' }],
        },
        state,
      ),
    ).toBe(true)

    expect(
      evaluateCondition(
        {
          all: [{ flag: 'case-opened' }, { any: [{ flag: 'a' }, { flag: 'b' }] }],
        },
        state,
      ),
    ).toBe(false)
  })

  it('checks investigation connections with an optional relation', () => {
    const state = createInitialGameState('demo')
    state.investigation.connections.push({ id: 'conn-1', from: 'ev-a', to: 'ev-b' })

    expect(evaluateCondition({ connection: { from: 'ev-a', to: 'ev-b' } }, state)).toBe(true)
    expect(
      evaluateCondition({ connection: { from: 'ev-a', to: 'ev-b', relationId: 'rel-1' } }, state),
    ).toBe(false)
    expect(evaluateCondition({ connection: { from: 'ev-b', to: 'ev-a' } }, state)).toBe(false)
  })
})
