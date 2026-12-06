import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { CaseManifest } from '@/domain/content/schemas'
import type { StoryBundle } from '@/domain/content/storySchemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { StoryProvider } from './StoryProvider'

const manifest: CaseManifest = {
  manifestSchemaVersion: 1,
  contentSchemaVersion: 1,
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

const story: StoryBundle = {
  scenes: [
    {
      id: 'intro',
      kind: 'intro',
      steps: [{ type: 'say', text: 'Интро ред.' }],
    },
  ],
  objectives: [
    {
      id: 'read-report',
      title: 'Прочетете доклада',
      description: 'Отворете доклада.',
      order: 1,
      completeWhen: { documentRead: 'doc-report' },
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
  characters: [],
  story,
  documentsById: new Map(),
  emailsById: new Map(),
  pagesById: new Map(),
  charactersById: new Map(),
  scenesById: new Map(story.scenes.map((scene) => [scene.id, scene])),
  assetUrl: (path: string) => path,
}

describe('StoryProvider', () => {
  beforeEach(() => {
    useGameStore.getState().reset('demo')
  })

  it('starts the intro scene and installs story rules', async () => {
    render(
      <MemoryRouter>
        <CaseContentContext.Provider value={content}>
          <StoryProvider>
            <div>Дъщерен екран</div>
          </StoryProvider>
        </CaseContentContext.Provider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Интро ред.')).toBeInTheDocument()
    expect(screen.getByText('Дъщерен екран')).toBeInTheDocument()
    expect(useGameStore.getState().game.story.scene?.sceneId).toBe('intro')

    useGameStore.getState().dispatch({ type: 'START_OBJECTIVE', objectiveId: 'read-report' })
    useGameStore.getState().dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    await waitFor(() => {
      expect(useGameStore.getState().game.story.objectives['read-report']).toBe('done')
    })
  })
})
