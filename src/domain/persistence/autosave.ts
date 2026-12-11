import type { SaveGame } from './types'

/**
 * Debounced autosave scheduler (ARCHITECTURE §13.3).
 *
 * Writes are serialized so an older snapshot can never overwrite a newer one.
 * `flush` is safe to call from `pagehide`/`visibilitychange`.
 */
export type AutosaveController = {
  schedule: () => void
  flush: () => Promise<void>
  dispose: () => void
}

export type AutosaveControllerOptions = {
  build: () => SaveGame | undefined
  save: (save: SaveGame) => Promise<void>
  onError?: (error: unknown) => void
  delayMs?: number
}

export const AUTOSAVE_DELAY_MS = 800

export function createAutosaveController(options: AutosaveControllerOptions): AutosaveController {
  const { build, save, onError, delayMs = AUTOSAVE_DELAY_MS } = options
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending = false
  let disposed = false
  let chain: Promise<void> = Promise.resolve()

  const flush = (): Promise<void> => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
    if (!pending) {
      return chain
    }
    pending = false

    let snapshot: SaveGame | undefined
    try {
      snapshot = build()
    } catch (error) {
      onError?.(error)
      return chain
    }
    if (!snapshot) {
      return chain
    }

    chain = chain
      .then(() => save(snapshot))
      .catch((error: unknown) => {
        onError?.(error)
      })
    return chain
  }

  return {
    schedule() {
      if (disposed) {
        return
      }
      pending = true
      if (timer !== undefined) {
        clearTimeout(timer)
      }
      timer = setTimeout(() => {
        timer = undefined
        void flush()
      }, delayMs)
    },
    flush,
    dispose() {
      disposed = true
      void flush()
    },
  }
}
