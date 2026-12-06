import { describe, expect, it } from 'vitest'
import { GameEngine, type GameRule } from './processor'
import { createInitialGameState } from './types'

describe('applyCommand / GameEngine', () => {
  it('прочита документ, обновява state и emit-ва факт', () => {
    const engine = new GameEngine()

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.state.reading.documents).toEqual(['doc-report'])
    expect(result.facts).toEqual([{ type: 'DOCUMENT_READ', documentId: 'doc-report' }])
    expect(result.state.commandSeq).toBe(1)
  })

  it('повторното прочитане е no-op, но командата се отчита', () => {
    const engine = new GameEngine()
    engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    const second = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(second.state.reading.documents).toEqual(['doc-report'])
    expect(second.facts).toEqual([])
    expect(second.state.commandSeq).toBe(2)
  })

  it('свързва две добавени улики с детерминиран ID', () => {
    const engine = new GameEngine()
    engine.dispatch({ type: 'ADD_EVIDENCE', evidenceId: 'ev-a' })
    engine.dispatch({ type: 'ADD_EVIDENCE', evidenceId: 'ev-b' })

    const result = engine.dispatch({
      type: 'CONNECT_EVIDENCE',
      from: 'ev-a',
      to: 'ev-b',
    })

    expect(result.state.investigation.connections).toEqual([
      { id: 'ev-a->ev-b', from: 'ev-a', to: 'ev-b' },
    ])
    expect(result.facts).toEqual([
      { type: 'CONNECTION_ADDED', connectionId: 'ev-a->ev-b', from: 'ev-a', to: 'ev-b' },
    ])
  })

  it('не свързва липсващи улики', () => {
    const engine = new GameEngine()

    const result = engine.dispatch({
      type: 'CONNECT_EVIDENCE',
      from: 'ev-a',
      to: 'ev-b',
    })

    expect(result.facts).toEqual([])
    expect(result.state.investigation.connections).toEqual([])
  })

  it('pin-ва само добавена улика', () => {
    const engine = new GameEngine()
    const missing = engine.dispatch({ type: 'PIN_EVIDENCE', evidenceId: 'ev-a', x: 10, y: 20 })
    expect(missing.facts).toEqual([])

    engine.dispatch({ type: 'ADD_EVIDENCE', evidenceId: 'ev-a' })
    const result = engine.dispatch({ type: 'PIN_EVIDENCE', evidenceId: 'ev-a', x: 10, y: 20 })

    expect(result.state.investigation.pinned).toEqual([{ evidenceId: 'ev-a', x: 10, y: 20 }])
    expect(result.facts).toEqual([{ type: 'EVIDENCE_PINNED', evidenceId: 'ev-a' }])
  })

  it('START_CASE рестартира state-а при различен случай', () => {
    const engine = new GameEngine()
    engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-a' })

    const result = engine.dispatch({ type: 'START_CASE', caseId: 'case-x' })

    expect(result.state.caseId).toBe('case-x')
    expect(result.state.reading.documents).toEqual([])
    expect(result.facts).toEqual([{ type: 'CASE_STARTED', caseId: 'case-x' }])
  })

  it('NOTIFY не променя game state и не emit-ва факт', () => {
    const engine = new GameEngine()

    const result = engine.dispatch({
      type: 'NOTIFY',
      title: 'Нова улика',
      body: 'Добавена е улика към дъската.',
    })

    expect(result.facts).toEqual([])
    expect(result.notifications).toEqual([
      { title: 'Нова улика', body: 'Добавена е улика към дъската.' },
    ])
    expect(result.state.commandSeq).toBe(1)
  })

  it('dispatch → state → fact → effect command верига', () => {
    const rules: GameRule[] = [
      {
        id: 'add-timeline',
        source: 'investigation:test',
        on: 'DOCUMENT_READ',
        effects: () => [{ type: 'addEvidence', evidenceId: 'ev-timeline' }],
      },
      {
        id: 'complete-objective',
        source: 'story:test',
        on: 'EVIDENCE_ADDED',
        effects: () => [{ type: 'completeObjective', objectiveId: 'read-report' }],
      },
    ]
    const engine = new GameEngine(createInitialGameState(), { rules })

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.state.investigation.evidenceIds).toEqual(['ev-timeline'])
    expect(result.state.story.objectives['read-report']).toBe('done')
    expect(result.facts.map((fact) => fact.type)).toEqual([
      'DOCUMENT_READ',
      'EVIDENCE_ADDED',
      'OBJECTIVE_COMPLETED',
    ])
    expect(engine.getFactLog().map((fact) => fact.type)).toEqual([
      'DOCUMENT_READ',
      'EVIDENCE_ADDED',
      'OBJECTIVE_COMPLETED',
    ])
  })

  it('navigation ефектите не влизат в Game State', () => {
    const rules: GameRule[] = [
      {
        id: 'navigate',
        on: 'DOCUMENT_READ',
        effects: () => [
          { type: 'openApp', appId: 'email' },
          { type: 'navigate', to: '/desk' },
        ],
      },
    ]
    const engine = new GameEngine(createInitialGameState(), { rules })

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.navigationIntents).toEqual([
      { type: 'openApp', appId: 'email' },
      { type: 'navigate', to: '/desk' },
    ])
    expect(result.facts).toEqual([{ type: 'DOCUMENT_READ', documentId: 'doc-report' }])
  })

  it('спира безкраен rule cycle с ясна грешка', () => {
    let counter = 0
    const rules: GameRule[] = [
      {
        id: 'loop',
        on: 'FLAG_SET',
        effects: () => [{ type: 'setFlag', flag: 'loop', value: counter++ }],
      },
    ]
    const engine = new GameEngine(createInitialGameState(), { rules })

    expect(() => engine.dispatch({ type: 'SET_FLAG', flag: 'loop', value: -1 })).toThrow(
      /dispatch steps/,
    )
  })
})
