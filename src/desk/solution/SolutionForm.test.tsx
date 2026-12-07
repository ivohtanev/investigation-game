import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { CaseManifest, CaseSolution, Character, Document } from '@/domain/content/schemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { setSolutionValidator, useGameStore } from '@/domain/game/store'
import { createSolutionValidator } from '@/domain/investigation/solution'
import { SolutionForm } from './SolutionForm'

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

const character: Character = {
  id: 'vivian-marsh',
  name: 'Вивиан Марш',
  role: 'Съседка',
  bio: 'Описание.',
}

const document: Document = {
  id: 'doc-dispatch-hidden',
  type: 'memo',
  title: 'Скрита бележка',
  placement: 'desk',
  body: 'Текст.',
}

const solution: CaseSolution = {
  id: 'solution-demo',
  title: 'Заключение по случая',
  questions: [
    { id: 'q-shooter', prompt: 'Кой е стрелял?', kind: 'character', correct: 'vivian-marsh' },
    {
      id: 'q-contradiction',
      prompt: 'Кое твърдение е опровергано?',
      kind: 'choice',
      options: ['Че не е отваряла вратата', 'Че е звъняла два пъти'],
      correct: 'Че не е отваряла вратата',
    },
    {
      id: 'q-source',
      prompt: 'Кой документ съдържа записа?',
      kind: 'document',
      correct: 'doc-dispatch-hidden',
    },
  ],
  outroSceneId: 'outro',
  wrongAnswerPolicy: 'neutral',
}

const content: CaseContent = {
  caseId: 'demo',
  baseUrl: '',
  manifest,
  documents: [document],
  emails: [],
  pages: [],
  characters: [character],
  audio: [],
  gates: [],
  evidence: [],
  solution,
  documentsById: new Map([[document.id, document]]),
  emailsById: new Map(),
  pagesById: new Map(),
  charactersById: new Map([[character.id, character]]),
  audioById: new Map(),
  gatesById: new Map(),
  evidenceById: new Map(),
  scenesById: new Map(),
  assetUrl: (path: string) => path,
}

function renderForm() {
  return render(
    <CaseContentContext.Provider value={content}>
      <SolutionForm />
    </CaseContentContext.Provider>,
  )
}

function answer(answers: { shooter?: string; contradiction?: string; source?: string }) {
  fireEvent.change(screen.getByLabelText('Кой е стрелял?'), {
    target: { value: answers.shooter ?? 'vivian-marsh' },
  })
  fireEvent.change(screen.getByLabelText('Кое твърдение е опровергано?'), {
    target: { value: answers.contradiction ?? 'Че не е отваряла вратата' },
  })
  fireEvent.change(screen.getByLabelText('Кой документ съдържа записа?'), {
    target: { value: answers.source ?? 'doc-dispatch-hidden' },
  })
}

describe('SolutionForm', () => {
  beforeEach(() => {
    useGameStore.getState().reset('demo')
    setSolutionValidator(createSolutionValidator(solution))
  })

  it('keeps submission disabled until every question is answered', () => {
    renderForm()

    expect(screen.getByRole('button', { name: 'Подай заключение' })).toBeDisabled()

    answer({})

    expect(screen.getByRole('button', { name: 'Подай заключение' })).toBeEnabled()
  })

  it('shows a neutral message for a rejected solution and records the attempt', () => {
    renderForm()
    answer({ contradiction: 'Че е звъняла два пъти' })

    fireEvent.click(screen.getByRole('button', { name: 'Подай заключение' }))

    expect(
      screen.getByText(
        'Заключението не съвпада с наличните доказателства. Прегледайте материалите и опитайте отново.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Заключението е прието.')).not.toBeInTheDocument()

    const attempts = useGameStore.getState().game.solution.attempts
    expect(attempts).toHaveLength(1)
    expect(attempts[0]?.accepted).toBe(false)
  })

  it('accepts the correct solution and disables further submissions', () => {
    renderForm()
    answer({})

    fireEvent.click(screen.getByRole('button', { name: 'Подай заключение' }))

    expect(screen.getByText('Заключението е прието.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Подай заключение' })).toBeDisabled()

    const attempts = useGameStore.getState().game.solution.attempts
    expect(attempts).toHaveLength(1)
    expect(attempts[0]?.accepted).toBe(true)
    expect(useGameStore.getState().game.story.scene?.sceneId).toBe('outro')
  })
})
