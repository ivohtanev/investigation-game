import { describe, expect, it } from 'vitest'
import { createInitialGameState } from '@/domain/game/types'
import { evaluateCondition, isEmailRead } from './conditions'

describe('evaluateCondition', () => {
  it('treats a missing condition as satisfied', () => {
    expect(evaluateCondition(undefined, createInitialGameState('demo'))).toBe(true)
  })

  it('checks flags, reading progress and evidence', () => {
    const state = createInitialGameState('demo')
    state.story.flags['case-opened'] = true
    state.reading.documents.push('doc-a')
    state.reading.emails.push('thread-a:msg-1')
    state.reading.pages.push('page-a')
    state.investigation.evidenceIds.push('ev-door')

    expect(evaluateCondition({ flag: 'case-opened' }, state)).toBe(true)
    expect(evaluateCondition({ documentRead: 'doc-a' }, state)).toBe(true)
    expect(evaluateCondition({ emailRead: 'thread-a' }, state)).toBe(true)
    expect(evaluateCondition({ pageVisited: 'page-a' }, state)).toBe(true)
    expect(evaluateCondition({ evidence: 'ev-door' }, state)).toBe(true)
    expect(evaluateCondition({ documentRead: 'doc-b' }, state)).toBe(false)
    expect(evaluateCondition({ flag: 'missing-flag' }, state)).toBe(false)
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

  it('checks investigation connections, deductions and objectives', () => {
    const state = createInitialGameState('demo')
    state.investigation.connections.push({ id: 'conn-1', from: 'ev-a', to: 'ev-b' })
    state.investigation.deductions['ded-1'] = 'solved'
    state.story.objectives['obj-1'] = 'done'

    expect(evaluateCondition({ connection: { from: 'ev-a', to: 'ev-b' } }, state)).toBe(true)
    expect(evaluateCondition({ deductionSolved: 'ded-1' }, state)).toBe(true)
    expect(evaluateCondition({ objectiveDone: 'obj-1' }, state)).toBe(true)
    expect(evaluateCondition({ connection: { from: 'ev-b', to: 'ev-a' } }, state)).toBe(false)
    expect(evaluateCondition({ deductionSolved: 'ded-2' }, state)).toBe(false)
  })
})

describe('isEmailRead', () => {
  it('matches the stored thread:message key', () => {
    const state = createInitialGameState('demo')
    state.reading.emails.push('thread-a:msg-1')

    expect(isEmailRead(state, 'thread-a', 'msg-1')).toBe(true)
    expect(isEmailRead(state, 'thread-a', 'msg-2')).toBe(false)
  })
})
