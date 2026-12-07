import { beforeEach, describe, expect, it } from 'vitest'
import { setGameRules, useGameStore } from './store'

describe('game store', () => {
  beforeEach(() => {
    setGameRules([])
    useGameStore.getState().reset()
  })

  it('updates game state and records facts after dispatch', () => {
    const result = useGameStore.getState().dispatch({
      type: 'READ_DOCUMENT',
      documentId: 'doc-report',
    })

    expect(result.facts).toEqual([{ type: 'DOCUMENT_READ', documentId: 'doc-report' }])
    expect(useGameStore.getState().game.reading.documents).toEqual(['doc-report'])
    expect(useGameStore.getState().factLog).toContainEqual({
      type: 'DOCUMENT_READ',
      documentId: 'doc-report',
    })
  })

  it('queues and consumes navigation intents', () => {
    setGameRules([
      {
        id: 'navigate-on-flag',
        on: 'FLAG_SET',
        effects: () => [{ type: 'navigate', to: '/desk' }],
      },
    ])

    useGameStore.getState().dispatch({ type: 'SET_FLAG', flag: 'go' })

    expect(useGameStore.getState().navigationIntents).toEqual([{ type: 'navigate', to: '/desk' }])

    useGameStore.getState().consumeNavigationIntent()
    expect(useGameStore.getState().navigationIntents).toEqual([])
  })

  it('resets state, facts and pending navigation', () => {
    setGameRules([
      {
        id: 'navigate-on-flag',
        on: 'FLAG_SET',
        effects: () => [{ type: 'navigate', to: '/desk' }],
      },
    ])
    useGameStore.getState().dispatch({ type: 'SET_FLAG', flag: 'go' })

    useGameStore.getState().reset('demo')

    const state = useGameStore.getState()
    expect(state.game.caseId).toBe('demo')
    expect(state.game.story.flags).toEqual({})
    expect(state.game.solution.attempts).toEqual([])
    expect(state.factLog).toEqual([])
    expect(state.navigationIntents).toEqual([])
  })
})
