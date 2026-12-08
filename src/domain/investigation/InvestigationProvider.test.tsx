import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { CaseManifest, CaseSolution } from '@/domain/content/schemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { InvestigationProvider } from './InvestigationProvider'

const manifest: CaseManifest = {
  manifestSchemaVersion: 1,
  contentSchemaVersion: 2,
  id: 'demo',
  title: 'Демо случай',
  version: '0.1.0',
  engine: '>=0.1.0 <1.0.0',
  description: 'Демо.',
  authors: ['Test'],
  defaultLocale: 'bg',
  locales: ['bg'],
  entry: { deskId: 'desk' },
}

const solution: CaseSolution = {
  id: 'solution-demo',
  title: 'Заключение',
  questions: [{ id: 'q-note', prompt: 'Отговор', kind: 'text', correct: 'Отворена врата' }],
  outroSceneId: 'outro',
  wrongAnswerPolicy: 'neutral',
}

const content: CaseContent = {
  caseId: 'demo',
  baseUrl: '',
  manifest,
  documents: [],
  emails: [],
  pages: [],
  characters: [],
  audio: [],
  gates: [],
  evidence: [],
  solution,
  documentsById: new Map(),
  emailsById: new Map(),
  pagesById: new Map(),
  charactersById: new Map(),
  audioById: new Map(),
  gatesById: new Map(),
  evidenceById: new Map(),
  scenesById: new Map(),
  assetUrl: (path: string) => path,
}

function renderProvider() {
  return render(
    <CaseContentContext.Provider value={content}>
      <InvestigationProvider>
        <div>Съдържание</div>
      </InvestigationProvider>
    </CaseContentContext.Provider>,
  )
}

describe('InvestigationProvider', () => {
  beforeEach(() => {
    useGameStore.getState().reset('demo')
  })

  it('installs the case solution validator', () => {
    renderProvider()

    expect(screen.getByText('Съдържание')).toBeInTheDocument()

    const result = useGameStore.getState().dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: 'solution-demo',
      answers: { 'q-note': 'отворена врата' },
    })

    expect(result.facts.map((fact) => fact.type)).toEqual(['SOLUTION_ACCEPTED', 'SCENE_STARTED'])
    expect(useGameStore.getState().game.story.scene?.sceneId).toBe('outro')
  })

  it('rejects a wrong answer through the game engine', () => {
    renderProvider()

    const result = useGameStore.getState().dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: 'solution-demo',
      answers: { 'q-note': 'затворена врата' },
    })

    expect(result.facts).toEqual([{ type: 'SOLUTION_REJECTED', solutionId: 'solution-demo' }])
    expect(useGameStore.getState().game.solution.attempts[0]?.accepted).toBe(false)
  })
})
