import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '@/domain/game/store'
import { createInitialGameState } from '@/domain/game/types'
import { CaseSession } from './CaseSession'
import { saveGame } from './repository'
import { buildSaveGame } from './saveGame'
import {
  createMemorySaveStorage,
  resetSaveStorageForTests,
  setSaveStorageForTests,
} from './storage'

vi.mock('@/domain/content/useCaseContent', () => ({
  useCaseContent: () => ({ manifest: { version: '0.1.0' } }),
}))

function Probe() {
  const game = useGameStore((state) => state.game)
  const facts = useGameStore((state) => state.factLog)
  return (
    <p>
      {game.caseId ?? 'none'}:{game.reading.documents.join(',') || 'empty'}|{facts.length}
    </p>
  )
}

function renderSession() {
  return render(
    <MemoryRouter>
      <CaseSession caseId="demo">
        <Probe />
      </CaseSession>
    </MemoryRouter>,
  )
}

describe('CaseSession', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
    resetSaveStorageForTests()
  })

  afterEach(() => {
    resetSaveStorageForTests()
  })

  it('hydrates a save without emitting replay facts', async () => {
    const state = {
      ...createInitialGameState('demo'),
      reading: { documents: ['doc-report'], emails: [], audio: [] },
      commandSeq: 12,
    }
    await saveGame(
      buildSaveGame({
        state,
        caseVersion: '0.1.0',
        navigation: { mode: 'desk' },
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-02T10:00:00.000Z',
      }),
    )

    renderSession()

    expect(await screen.findByText('demo:doc-report|0')).toBeInTheDocument()
    expect(useGameStore.getState().game.commandSeq).toBe(12)
  })

  it('starts a fresh case when no save exists', async () => {
    renderSession()

    expect(await screen.findByText('demo:empty|1')).toBeInTheDocument()
    expect(useGameStore.getState().factLog).toEqual([{ type: 'CASE_STARTED', caseId: 'demo' }])
  })

  it('shows an explicit error for a save the engine cannot migrate', async () => {
    setSaveStorageForTests({
      get: async () => ({ saveSchemaVersion: 99 }),
      getAll: async () => [],
      put: async () => undefined,
      delete: async () => undefined,
    })

    renderSession()

    expect(
      await screen.findByRole('heading', { name: 'Запазеният прогрес не може да се зареди' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Опитай отново' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Започни нов случай' })).toBeInTheDocument()
  })

  it('deletes a broken save only after confirmation', async () => {
    let raw: unknown = { saveSchemaVersion: 99 }
    const remove = vi.fn(async () => {
      raw = undefined
    })
    setSaveStorageForTests({
      get: async () => raw,
      getAll: async () => [],
      put: async () => undefined,
      delete: remove,
    })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)

    renderSession()

    fireEvent.click(await screen.findByRole('button', { name: 'Започни нов случай' }))

    expect(confirm).toHaveBeenCalled()
    expect(remove).toHaveBeenCalledWith('demo')
    expect(await screen.findByText('demo:empty|1')).toBeInTheDocument()
  })

  it('keeps the default memory storage available outside a browser', async () => {
    const storage = createMemorySaveStorage()
    await storage.put(
      buildSaveGame({
        state: createInitialGameState('demo'),
        caseVersion: '0.1.0',
        navigation: { mode: 'desk' },
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-02T10:00:00.000Z',
      }),
    )

    expect(await storage.get('demo')).toBeDefined()
    expect(await storage.getAll()).toHaveLength(1)
    await storage.delete('demo')
    expect(await storage.get('demo')).toBeUndefined()
  })
})
