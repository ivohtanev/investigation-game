import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialGameState } from '@/domain/game/types'
import { createAutosaveController } from './autosave'
import { buildSaveGame } from './saveGame'
import type { SaveGame } from './types'

function saveMock() {
  return vi.fn<(save: SaveGame) => Promise<void>>(async () => undefined)
}

const createdAt = '2026-01-01T10:00:00.000Z'

function snapshot(updatedAt = '2026-01-02T10:00:00.000Z') {
  return buildSaveGame({
    state: createInitialGameState('demo'),
    caseVersion: '0.1.0',
    navigation: { mode: 'desk' },
    createdAt,
    updatedAt,
  })
}

describe('autosave controller', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('debounces scheduled writes', async () => {
    const save = saveMock()
    const controller = createAutosaveController({
      build: () => snapshot(),
      save,
      delayMs: 800,
    })

    controller.schedule()
    await vi.advanceTimersByTimeAsync(400)
    controller.schedule()
    await vi.advanceTimersByTimeAsync(799)
    expect(save).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(save).toHaveBeenCalledTimes(1)
    controller.dispose()
  })

  it('flushes immediately and writes pending state', async () => {
    const save = saveMock()
    const controller = createAutosaveController({ build: () => snapshot(), save })

    controller.schedule()
    await controller.flush()

    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0]?.[0].caseId).toBe('demo')
    controller.dispose()
  })

  it('flushes once more when disposed with pending state', async () => {
    const save = saveMock()
    const controller = createAutosaveController({ build: () => snapshot(), save })

    controller.schedule()
    controller.dispose()
    await Promise.resolve()

    expect(save).toHaveBeenCalledTimes(1)
  })

  it('reports build and write errors without throwing', async () => {
    const onError = vi.fn()
    const save = vi.fn<(save: SaveGame) => Promise<void>>(async () => {
      throw new Error('disk full')
    })
    const controller = createAutosaveController({
      build: () => snapshot(),
      save,
      onError,
    })

    controller.schedule()
    await controller.flush()
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'disk full' }))

    const buildError = createAutosaveController({
      build: () => {
        throw new Error('no snapshot')
      },
      save,
      onError,
    })
    buildError.schedule()
    await buildError.flush()
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'no snapshot' }))
  })

  it('does not write when build returns undefined', async () => {
    const save = saveMock()
    const controller = createAutosaveController({ build: () => undefined, save })

    controller.schedule()
    await controller.flush()

    expect(save).not.toHaveBeenCalled()
    controller.dispose()
  })
})
