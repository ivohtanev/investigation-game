import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { CaseManifest, Character } from '@/domain/content/schemas'
import type { StoryBundle } from '@/domain/content/storySchemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { StoryOverlay } from './StoryOverlay'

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
  entry: { introSceneId: 'intro', deskId: 'desk' },
}

const character: Character = {
  id: 'char-a',
  name: 'Агент Маршал',
  role: 'Връзка с местните власти',
  bio: 'Описание.',
}

const story: StoryBundle = {
  scenes: [
    {
      id: 'intro',
      kind: 'intro',
      steps: [
        { type: 'say', speakerId: 'char-a', text: 'Първи ред.' },
        { type: 'effect', effect: { type: 'revealDocument', documentId: 'doc-hidden' } },
        { type: 'say', text: 'Втори ред.' },
        {
          type: 'choice',
          options: [
            {
              id: 'accept',
              text: 'Приемам',
              effects: [{ type: 'setFlag', flag: 'accepted', value: true }],
            },
          ],
        },
        { type: 'setFlag', flag: 'finished', value: true },
      ],
    },
  ],
  triggers: [],
}

const content: CaseContent = {
  caseId: 'demo',
  baseUrl: '',
  manifest,
  documents: [],
  emails: [],
  pages: [],
  characters: [character],
  audio: [],
  gates: [],
  evidence: [],
  story,
  documentsById: new Map(),
  emailsById: new Map(),
  pagesById: new Map(),
  charactersById: new Map([[character.id, character]]),
  audioById: new Map(),
  gatesById: new Map(),
  evidenceById: new Map(),
  scenesById: new Map(story.scenes.map((scene) => [scene.id, scene])),
  assetUrl: (path: string) => path,
}

function renderOverlay() {
  return render(
    <MemoryRouter>
      <CaseContentContext.Provider value={content}>
        <StoryOverlay />
      </CaseContentContext.Provider>
    </MemoryRouter>,
  )
}

describe('StoryOverlay', () => {
  beforeEach(() => {
    useGameStore.getState().reset('demo')
  })

  it('presents steps, applies effects and finishes the scene', async () => {
    useGameStore.getState().dispatch({ type: 'START_SCENE', sceneId: 'intro' })
    renderOverlay()

    expect(screen.getByText('Първи ред.')).toBeInTheDocument()
    expect(screen.getByText('Агент Маршал')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Напред' }))

    expect(await screen.findByText('Втори ред.')).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().game.revealed.documents).toContain('doc-hidden')
    })

    fireEvent.click(screen.getByRole('button', { name: 'Напред' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Приемам' }))

    await waitFor(() => {
      const game = useGameStore.getState().game
      expect(game.story.flags['accepted']).toBe(true)
      expect(game.story.flags['finished']).toBe(true)
      expect(game.story.scene).toBeUndefined()
      expect(game.story.completedScenes).toContain('intro')
    })
  })

  it('applies remaining effects when the scene is skipped', async () => {
    useGameStore.getState().dispatch({ type: 'START_SCENE', sceneId: 'intro' })
    renderOverlay()

    fireEvent.click(screen.getByRole('button', { name: 'Пропусни' }))
    fireEvent.click(screen.getByRole('button', { name: 'Потвърди пропускането' }))

    await waitFor(() => {
      const game = useGameStore.getState().game
      expect(game.revealed.documents).toContain('doc-hidden')
      expect(game.story.flags['accepted']).toBe(true)
      expect(game.story.flags['finished']).toBe(true)
      expect(game.story.scene).toBeUndefined()
      expect(game.story.completedScenes).toContain('intro')
    })
  })
})
