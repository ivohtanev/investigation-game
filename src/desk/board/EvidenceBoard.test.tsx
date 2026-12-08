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
    expect(screen.getByText('Улика А')).toBeInTheDocument()
  })

  it('connects two pinned items and allows removing the connection from the board', () => {
    renderBoard()

    fireEvent.click(screen.getAllByRole('button', { name: 'Закачи' })[0]!)
    fireEvent.click(screen.getAllByRole('button', { name: 'Закачи' })[0]!)

    fireEvent.click(screen.getByRole('button', { name: /Улика А/, pressed: false }))
    fireEvent.click(screen.getByRole('button', { name: /Улика Б/, pressed: false }))

    const connections = useGameStore.getState().game.investigation.connections
    expect(connections).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /Премахни връзката/ }))
    expect(useGameStore.getState().game.investigation.connections).toEqual([])
  })

  it('keeps a dragged card inside the board', () => {
    renderBoard()
    fireEvent.click(screen.getAllByRole('button', { name: 'Закачи' })[0]!)

    const card = screen.getByText('Улика А').closest('article')!
    const board = card.parentElement!

    Object.defineProperty(board, 'clientWidth', { configurable: true, value: 1000 })
    Object.defineProperty(board, 'clientHeight', { configurable: true, value: 1000 })
    board.getBoundingClientRect = () => ({ left: 0, top: 0 }) as DOMRect
    card.getBoundingClientRect = () => ({ width: 200, height: 100 }) as DOMRect

    fireEvent.pointerDown(card, { button: 0, pointerId: 1, clientX: 180, clientY: 240 })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 5000, clientY: -5000 })
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 5000, clientY: -5000 })

    const pinned = useGameStore.getState().game.investigation.pinned[0]
    expect(pinned?.x).toBeCloseTo(89.5)
    expect(pinned?.y).toBeCloseTo(5.5)
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    renderBoard(onClose)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
