import { describe, expect, it, vi } from 'vitest'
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

  it('добавя уликата директно на дъската', () => {
    const engine = new GameEngine()

    const result = engine.dispatch({ type: 'ADD_EVIDENCE', evidenceId: 'ev-a' })

    expect(result.facts).toEqual([
      { type: 'EVIDENCE_ADDED', evidenceId: 'ev-a' },
      { type: 'EVIDENCE_PINNED', evidenceId: 'ev-a' },
    ])
    expect(result.state.investigation.pinned).toEqual([{ evidenceId: 'ev-a', x: 18, y: 24 }])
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

  it('добавя отметка веднъж и обогатява заглавието при повторно откриване', () => {
    const engine = new GameEngine()

    const first = engine.dispatch({
      type: 'BOOKMARK_URL',
      url: 'https://records.example',
      label: 'Архив',
      siteName: 'Окръжни архиви',
    })

    expect(first.facts).toEqual([{ type: 'BOOKMARK_ADDED', url: 'https://records.example' }])
    expect(first.state.browser.bookmarks).toEqual([
      { url: 'https://records.example', label: 'Архив', siteName: 'Окръжни архиви' },
    ])

    const duplicate = engine.dispatch({
      type: 'BOOKMARK_URL',
      url: 'HTTPS://RECORDS.EXAMPLE/',
      label: 'Окръжни архиви на Бел',
    })

    expect(duplicate.facts).toEqual([{ type: 'BOOKMARK_ADDED', url: 'https://records.example' }])
    expect(duplicate.state.browser.bookmarks).toEqual([
      {
        url: 'https://records.example',
        label: 'Окръжни архиви на Бел',
        siteName: 'Окръжни архиви',
      },
    ])
  })

  it('START_CASE рестартира state-а при различен случай', () => {
    const engine = new GameEngine()
    engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-a' })

    const result = engine.dispatch({ type: 'START_CASE', caseId: 'case-x' })

    expect(result.state.caseId).toBe('case-x')
    expect(result.state.reading.documents).toEqual([])
    expect(result.facts).toEqual([{ type: 'CASE_STARTED', caseId: 'case-x' }])
  })

  it('записва отказан gate опит без парола и emit-ва GATE_REJECTED', () => {
    const validateGate = vi.fn(() => ({ ok: false }))
    const engine = new GameEngine(createInitialGameState('demo'), {
      gateValidator: validateGate,
      clock: () => '2026-01-01T00:00:00.000Z',
    })

    const result = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-admin',
      username: 'wade',
      secret: 'wrong-secret',
    })

    expect(validateGate).toHaveBeenCalledWith('gate-admin', 'wade', 'wrong-secret')
    expect(result.facts).toEqual([{ type: 'GATE_REJECTED', gateId: 'gate-admin' }])
    expect(result.state.gates.solved).toEqual([])
    expect(result.state.gates.attempts).toEqual([
      { gateId: 'gate-admin', username: 'wade', at: '2026-01-01T00:00:00.000Z', ok: false },
    ])
    expect(JSON.stringify(result.state.gates.attempts)).not.toContain('wrong-secret')
  })

  it('решен gate прилага onSuccess ефектите и е идемпотентен', () => {
    const validateGate = vi.fn(() => ({
      ok: true,
      onSuccess: [
        { type: 'revealDocument' as const, documentId: 'doc-hidden' },
        { type: 'setFlag' as const, flag: 'admin-accessed', value: true },
      ],
    }))
    const engine = new GameEngine(createInitialGameState('demo'), { gateValidator: validateGate })

    const result = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-admin',
      username: 'wade',
      secret: '2054-4b',
    })

    expect(result.state.gates.solved).toEqual(['gate-admin'])
    expect(result.state.revealed.documents).toEqual(['doc-hidden'])
    expect(result.state.story.flags['admin-accessed']).toBe(true)
    expect(result.facts.map((fact) => fact.type)).toEqual([
      'GATE_SOLVED',
      'DOCUMENT_REVEALED',
      'FLAG_SET',
    ])

    const second = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-admin',
      username: 'wade',
      secret: '2054-4b',
    })
    expect(second.facts).toEqual([])
    expect(validateGate).toHaveBeenCalledTimes(1)
    expect(result.facts.some((fact) => JSON.stringify(fact).includes('2054-4b'))).toBe(false)
  })

  it('dispatch → state → fact → effect command верига', () => {
    const rules: GameRule[] = [
      {
        id: 'reveal-on-gate',
        source: 'discovery:test',
        on: 'GATE_SOLVED',
        effects: () => [{ type: 'revealDocument', documentId: 'doc-hidden' }],
      },
      {
        id: 'flag-on-reveal',
        source: 'story:test',
        on: 'DOCUMENT_REVEALED',
        effects: () => [{ type: 'setFlag', flag: 'admin-accessed', value: true }],
      },
    ]
    const engine = new GameEngine(createInitialGameState(), {
      rules,
      gateValidator: () => ({ ok: true }),
    })

    const result = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-admin',
      secret: '2054-4b',
    })

    expect(result.state.revealed.documents).toEqual(['doc-hidden'])
    expect(result.state.story.flags['admin-accessed']).toBe(true)
    expect(result.facts.map((fact) => fact.type)).toEqual([
      'GATE_SOLVED',
      'DOCUMENT_REVEALED',
      'FLAG_SET',
    ])
    expect(engine.getFactLog().map((fact) => fact.type)).toEqual([
      'GATE_SOLVED',
      'DOCUMENT_REVEALED',
      'FLAG_SET',
    ])
  })

  it('navigation ефектите не влизат в Game State', () => {
    const rules: GameRule[] = [
      {
        id: 'navigate',
        on: 'GATE_SOLVED',
        effects: () => [
          { type: 'openApp', appId: 'email' },
          { type: 'navigate', to: '/desk' },
        ],
      },
    ]
    const engine = new GameEngine(createInitialGameState(), {
      rules,
      gateValidator: () => ({ ok: true }),
    })

    const result = engine.dispatch({ type: 'SUBMIT_GATE', gateId: 'gate-admin', secret: 'code' })

    expect(result.navigationIntents).toEqual([
      { type: 'openApp', appId: 'email' },
      { type: 'navigate', to: '/desk' },
    ])
    expect(result.facts).toEqual([{ type: 'GATE_SOLVED', gateId: 'gate-admin' }])
  })

  it('записва отказано заключение без да разкрива кой отговор е грешен', () => {
    const validateSolution = vi.fn(() => ({ ok: false }))
    const engine = new GameEngine(createInitialGameState('demo'), {
      solutionValidator: validateSolution,
      clock: () => '2026-01-01T00:00:00.000Z',
    })

    const result = engine.dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: 'solution-demo',
      answers: { 'q-shooter': 'someone-else' },
    })

    expect(validateSolution).toHaveBeenCalledWith('solution-demo', {
      'q-shooter': 'someone-else',
    })
    expect(result.facts).toEqual([{ type: 'SOLUTION_REJECTED', solutionId: 'solution-demo' }])
    expect(result.state.solution.attempts).toEqual([
      {
        solutionId: 'solution-demo',
        answers: { 'q-shooter': 'someone-else' },
        at: '2026-01-01T00:00:00.000Z',
        accepted: false,
      },
    ])
    expect(result.navigationIntents).toEqual([])
  })

  it('прието заключение стартира outro сцената и е идемпотентно', () => {
    const validateSolution = vi.fn(() => ({ ok: true, outroSceneId: 'outro' }))
    const engine = new GameEngine(createInitialGameState('demo'), {
      solutionValidator: validateSolution,
    })

    const result = engine.dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: 'solution-demo',
      answers: { 'q-shooter': 'vivian-marsh' },
    })

    expect(result.state.solution.attempts[0]?.accepted).toBe(true)
    expect(result.state.story.scene).toEqual({
      sceneId: 'outro',
      cursor: 0,
      waitingFor: 'advance',
    })
    expect(result.facts).toEqual([
      { type: 'SOLUTION_ACCEPTED', solutionId: 'solution-demo' },
      { type: 'SCENE_STARTED', sceneId: 'outro' },
    ])

    const second = engine.dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: 'solution-demo',
      answers: { 'q-shooter': 'vivian-marsh' },
    })

    expect(second.facts).toEqual([])
    expect(validateSolution).toHaveBeenCalledTimes(1)
  })

  it('без инжектиран solution validator заключението се отхвърля', () => {
    const engine = new GameEngine()

    const result = engine.dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: 'solution-demo',
      answers: {},
    })

    expect(result.facts).toEqual([{ type: 'SOLUTION_REJECTED', solutionId: 'solution-demo' }])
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

  it('прилага еднократен ефект само веднъж чрез appliedEffects', () => {
    const rules: GameRule[] = [
      {
        id: 'reveal-on-flag',
        on: 'FLAG_SET',
        effects: () => [{ type: 'revealDocument', documentId: 'doc-hidden' }],
      },
    ]
    const engine = new GameEngine(createInitialGameState('demo'), { rules })

    engine.dispatch({ type: 'SET_FLAG', flag: 'stage', value: 1 })
    const second = engine.dispatch({ type: 'SET_FLAG', flag: 'stage', value: 2 })

    expect(second.state.revealed.documents).toEqual(['doc-hidden'])
    expect(second.state.appliedEffects).toEqual(['revealDocument:doc-hidden'])
    expect(second.facts).toEqual([{ type: 'FLAG_SET', flag: 'stage', value: 2 }])
  })

  it('хидратира state без да emit-ва повторни факти', () => {
    const engine = new GameEngine()
    const saved = createInitialGameState('demo')
    const restored = {
      ...saved,
      commandSeq: 42,
      reading: { ...saved.reading, documents: ['doc-report'] },
      appliedEffects: ['revealDocument:doc-hidden'],
    }

    engine.hydrate(restored)

    expect(engine.getState()).toEqual(restored)
    expect(engine.getFactLog()).toEqual([])
  })
})
