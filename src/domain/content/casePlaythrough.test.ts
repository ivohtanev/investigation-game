import { beforeAll, describe, expect, it } from 'vitest'
import { createGateValidator } from '@/domain/discovery/gates'
import { GameEngine } from '@/domain/game/processor'
import { createInitialGameState } from '@/domain/game/types'
import { createSolutionValidator } from '@/domain/investigation/solution'
import { buildStoryRules } from '@/domain/story/rules'
import { parseGateData, parseSolutionData } from './parse'
import { caseManifestSchema, type CaseSolution, type Gate } from './schemas'
import { storyBundleSchema, type StoryBundle } from './storySchemas'

/**
 * Plays the authored `seventh-exhibit` case through the real command engine.
 *
 * The case validator checks references; this test checks that the gate chain,
 * the mid-case scene trigger and the solution actually work together. Raw JSON
 * is imported through Vite so the test keeps the browser tsconfig (no Node
 * globals).
 */

const files = import.meta.glob('../../../cases/seventh-exhibit/**/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function readJson(relative: string): unknown {
  const source = files[`../../../cases/seventh-exhibit/${relative}`]
  if (source === undefined) {
    throw new Error(`Липсва файл в случая: ${relative}`)
  }
  return JSON.parse(source)
}

let gates: Gate[]
let story: StoryBundle
let solution: CaseSolution
let outroSceneId: string | undefined

beforeAll(() => {
  const manifest = caseManifestSchema.parse(readJson('case.json'))
  gates = [
    parseGateData('gate-gallery-admin', readJson('gates/gate-gallery-admin.json')),
    parseGateData('gate-safe', readJson('gates/gate-safe.json')),
  ]
  story = storyBundleSchema.parse(readJson('story/story.json'))
  solution = parseSolutionData(
    'solution-seventh-exhibit',
    readJson('solution/solution-seventh-exhibit.json'),
  )
  outroSceneId = manifest.entry.outroSceneId
})

describe('seventh-exhibit playthrough', () => {
  it('solves both gates, starts the cutscene and accepts the solution', () => {
    const engine = new GameEngine(createInitialGameState(), {
      rules: buildStoryRules(story),
      gateValidator: createGateValidator(new Map(gates.map((gate) => [gate.id, gate]))),
      solutionValidator: createSolutionValidator(solution, outroSceneId),
    })

    engine.dispatch({ type: 'START_CASE', caseId: 'seventh-exhibit', source: 'player' })

    const admin = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-gallery-admin',
      username: 't.kirova',
      secret: 'Korona2019',
      source: 'player',
    })
    expect(admin.facts.some((fact) => fact.type === 'GATE_SOLVED')).toBe(true)
    expect(engine.getState().revealed.documents).toEqual(
      expect.arrayContaining(['doc-storage-access-log', 'doc-safe-inventory']),
    )

    const safe = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-safe',
      secret: '0719',
      source: 'player',
    })
    expect(safe.facts.some((fact) => fact.type === 'GATE_SOLVED')).toBe(true)
    expect(engine.getState().revealed.documents).toEqual(
      expect.arrayContaining(['doc-blackmail-ledger', 'doc-pigment-analysis']),
    )
    expect(engine.getState().revealed.threads).toContain('email-victor-nikola')
    expect(engine.getState().story.scene?.sceneId).toBe('midnight-call')

    engine.dispatch({ type: 'SKIP_SCENE', source: 'player' })

    const answers = Object.fromEntries(
      solution.questions.map((question) => [question.id, question.correct]),
    )
    const conclusion = engine.dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: solution.id,
      answers,
      source: 'player',
    })

    expect(conclusion.facts.some((fact) => fact.type === 'SOLUTION_ACCEPTED')).toBe(true)
    expect(engine.getState().story.scene?.sceneId).toBe('outro')
  })

  it('rejects a wrong safe code without revealing anything', () => {
    const engine = new GameEngine(createInitialGameState(), {
      rules: buildStoryRules(story),
      gateValidator: createGateValidator(new Map(gates.map((gate) => [gate.id, gate]))),
    })

    engine.dispatch({ type: 'START_CASE', caseId: 'seventh-exhibit', source: 'player' })
    const rejected = engine.dispatch({
      type: 'SUBMIT_GATE',
      gateId: 'gate-safe',
      secret: '1907',
      source: 'player',
    })

    expect(rejected.facts.some((fact) => fact.type === 'GATE_REJECTED')).toBe(true)
    expect(engine.getState().revealed.documents).toEqual([])
    expect(engine.getState().story.scene).toBeUndefined()
  })
})
