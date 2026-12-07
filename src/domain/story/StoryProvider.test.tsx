import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { CaseManifest, Gate } from '@/domain/content/schemas'
import type { StoryBundle } from '@/domain/content/storySchemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { StoryProvider } from './StoryProvider'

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

const story: StoryBundle = {
  scenes: [
    {
      id: 'intro',
      kind: 'intro',
      steps: [{ type: 'say', text: 'Интро ред.' }],
    },
  ],
  triggers: [
    {
      id: 'reveal-on-flag',
      on: 'FLAG_SET',
      match: { flag: 'admin-accessed' },
      run: [{ type: 'revealDocument', documentId: 'doc-triggered' }],
    },
  ],
}

const gate: Gate = {
  id: 'gate-admin',
  kind: 'passcode',
  secret: '1947',
  onSuccess: [{ type: 'revealDocument', documentId: 'doc-hidden' }],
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
  gates: [gate],
  evidence: [],
  story,
  documentsById: new Map(),
  emailsById: new Map(),
  pagesById: new Map(),
  charactersById: new Map(),
  audioById: new Map(),
  gatesById: new Map([[gate.id, gate]]),
  evidenceById: new Map(),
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

    useGameStore.getState().dispatch({ type: 'SET_FLAG', flag: 'admin-accessed', value: true })

    await waitFor(() => {
      expect(useGameStore.getState().game.revealed.documents).toContain('doc-triggered')
    })
  })

  it('installs the case gate validator', async () => {
    render(
      <MemoryRouter>
        <CaseContentContext.Provider value={content}>
          <StoryProvider>
            <div>Дъщерен екран</div>
          </StoryProvider>
        </CaseContentContext.Provider>
      </MemoryRouter>,
    )

    useGameStore.getState().dispatch({ type: 'SUBMIT_GATE', gateId: 'gate-admin', secret: '1947' })

    await waitFor(() => {
      expect(useGameStore.getState().game.gates.solved).toContain('gate-admin')
      expect(useGameStore.getState().game.revealed.documents).toContain('doc-hidden')
    })
  })
})
