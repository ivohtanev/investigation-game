import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { CaseManifest } from '@/domain/content/schemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import type { Evidence } from '@/domain/investigation/evidence'
import { EvidenceBoard } from './EvidenceBoard'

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

const evidence: Evidence[] = [
  {
    id: 'ev-a',
    title: 'Улика А',
    summary: 'Първа следа.',
    kind: 'physical',
    sourceRefs: [{ type: 'document', id: 'doc-a' }],
  },
  {
    id: 'ev-b',
    title: 'Улика Б',
    summary: 'Втора следа.',
    kind: 'digital',
    sourceRefs: [{ type: 'page', id: 'page-a' }],
  },
]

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
  evidence,
  documentsById: new Map(),
  emailsById: new Map(),
  pagesById: new Map(),
  charactersById: new Map(),
  audioById: new Map(),
  gatesById: new Map(),
  evidenceById: new Map(evidence.map((item) => [item.id, item])),
  scenesById: new Map(),
  assetUrl: (path: string) => path,
}

function renderBoard(onClose = vi.fn()) {
  return render(
    <CaseContentContext.Provider value={content}>
      <EvidenceBoard onClose={onClose} />
    </CaseContentContext.Provider>,
  )
}

describe('EvidenceBoard', () => {
  beforeEach(() => {
    useGameStore.getState().reset('demo')
    useGameStore.getState().dispatch({ type: 'ADD_EVIDENCE', evidenceId: 'ev-a' })
    useGameStore.getState().dispatch({ type: 'ADD_EVIDENCE', evidenceId: 'ev-b' })
  })

  it('pins evidence from the tray and stores its position', () => {
    renderBoard()

    fireEvent.click(screen.getAllByRole('button', { name: 'Закачи' })[0]!)

    const pinned = useGameStore.getState().game.investigation.pinned
    expect(pinned).toHaveLength(1)
    expect(pinned[0]).toMatchObject({ evidenceId: 'ev-a' })
    expect(pinned[0]?.x).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Премести Улика А' })).toBeInTheDocument()
  })

  it('connects two pinned items and allows removing the connection', () => {
    renderBoard()

    fireEvent.click(screen.getAllByRole('button', { name: 'Закачи' })[0]!)
    fireEvent.click(screen.getAllByRole('button', { name: 'Закачи' })[0]!)

    fireEvent.click(screen.getByRole('button', { name: /Улика А/, pressed: false }))
    fireEvent.click(screen.getByRole('button', { name: /Улика Б/, pressed: false }))

    const connections = useGameStore.getState().game.investigation.connections
    expect(connections).toHaveLength(1)
    expect(screen.getByText('Улика А — Улика Б')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Премахни' }))
    expect(useGameStore.getState().game.investigation.connections).toEqual([])
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    renderBoard(onClose)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
