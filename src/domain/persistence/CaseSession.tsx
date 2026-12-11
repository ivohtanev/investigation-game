import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { useLocation } from 'react-router-dom'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { createInitialGameState } from '@/domain/game/types'
import { nowIso } from '@/lib/clock'
import { createAutosaveController, type AutosaveController } from './autosave'
import { navigationFromPath } from './navigation'
import { deleteSave, loadSave, saveGame } from './repository'
import { buildSaveGame, saveToGameState } from './saveGame'
import styles from './PersistenceStatus.module.css'

/**
 * Hydrates a case from its save before rules and screens mount, then keeps the
 * save up to date through autosave (ARCHITECTURE §13.3).
 *
 * A broken, newer or unmigratable save shows an explicit choice. It is never
 * discarded silently.
 */

type SessionState =
  | { status: 'loading' }
  | { status: 'ready'; createdAt: string }
  | { status: 'error'; message: string }

type ResetState = 'idle' | 'deleting' | 'failed'

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function CaseSession({ caseId, children }: PropsWithChildren<{ caseId: string }>) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [resetState, setResetState] = useState<ResetState>('idle')

  useEffect(() => {
    let active = true

    loadSave(caseId)
      .then((save) => {
        if (!active) {
          return
        }

        if (save) {
          if (save.caseId !== caseId) {
            throw new Error(
              `Save belongs to case "${save.caseId}", but the route requested "${caseId}"`,
            )
          }
          useGameStore.getState().hydrate(saveToGameState(save))
          setState({ status: 'ready', createdAt: save.createdAt })
          return
        }

        // No save: start fresh, but keep CASE_STARTED deterministic for story
        // triggers that react to it.
        useGameStore.getState().hydrate(createInitialGameState(null))
        useGameStore.getState().dispatch({ type: 'START_CASE', caseId, source: 'system' })
        setState({ status: 'ready', createdAt: nowIso() })
      })
      .catch((error: unknown) => {
        if (active) {
          setState({ status: 'error', message: describeError(error) })
        }
      })

    return () => {
      active = false
    }
  }, [attempt, caseId])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])

  const startFresh = useCallback(() => {
    const confirmed = window.confirm(
      'Да изтрия ли запазения прогрес за този случай? Това не може да бъде отменено.',
    )
    if (!confirmed) {
      return
    }

    setResetState('deleting')
    deleteSave(caseId)
      .then(() => {
        setResetState('idle')
        setState({ status: 'loading' })
        setAttempt((value) => value + 1)
      })
      .catch(() => {
        setResetState('failed')
      })
  }, [caseId])

  if (state.status === 'loading') {
    return (
      <main className={styles.statusScreen} aria-busy="true">
        <p className={styles.eyebrow}>Разследване</p>
        <h1 className={styles.title}>Възстановяване на прогреса…</h1>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className={styles.statusScreen}>
        <p className={styles.eyebrow}>Разследване</p>
        <h1 className={styles.title}>Запазеният прогрес не може да се зареди</h1>
        <p className={styles.text}>{state.message}</p>
        <p className={styles.text}>
          Старият запис не е изтрит. Може да опитате отново или да започнете нов случай.
        </p>
        {resetState === 'failed' && (
          <p className={styles.text} role="alert">
            Записът не бе изтрит. Опитайте отново.
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.action}
            disabled={resetState === 'deleting'}
            onClick={retry}
          >
            Опитай отново
          </button>
          <button
            type="button"
            className={styles.action}
            disabled={resetState === 'deleting'}
            onClick={startFresh}
          >
            {resetState === 'deleting' ? 'Изтриване…' : 'Започни нов случай'}
          </button>
        </div>
      </main>
    )
  }

  return (
    <AutosaveBoundary caseId={caseId} createdAt={state.createdAt}>
      {children}
    </AutosaveBoundary>
  )
}

function AutosaveBoundary({
  caseId,
  createdAt,
  children,
}: PropsWithChildren<{ caseId: string; createdAt: string }>) {
  const content = useCaseContent()
  const location = useLocation()
  const caseVersion = content.manifest.version
  const navigationRef = useRef(navigationFromPath(caseId, location.pathname))
  const controllerRef = useRef<AutosaveController | null>(null)
  const mountedRef = useRef(true)
  const [saveError, setSaveError] = useState<string | null>(null)

  const buildSnapshot = useMemo(
    () => () => {
      const state = useGameStore.getState().game
      if (state.caseId !== caseId) {
        return undefined
      }
      return buildSaveGame({
        state,
        caseVersion,
        navigation: navigationRef.current,
        createdAt,
        updatedAt: nowIso(),
      })
    },
    [caseId, caseVersion, createdAt],
  )

  useEffect(() => {
    mountedRef.current = true
    const controller = createAutosaveController({
      build: buildSnapshot,
      save: async (snapshot) => {
        await saveGame(snapshot)
        if (mountedRef.current) {
          setSaveError(null)
        }
      },
      onError: (error) => {
        if (mountedRef.current) {
          setSaveError(describeError(error))
        }
      },
    })
    controllerRef.current = controller

    const unsubscribe = useGameStore.subscribe((state, previous) => {
      if (state.game.commandSeq !== previous.game.commandSeq) {
        controller.schedule()
      }
    })

    const flush = () => {
      void controller.flush()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flush()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)

    // Persist the freshly started case right away; the initial START_CASE
    // dispatch happens before this component mounts.
    controller.schedule()

    return () => {
      mountedRef.current = false
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
      controllerRef.current = null
      controller.dispose()
    }
  }, [buildSnapshot])

  useEffect(() => {
    navigationRef.current = navigationFromPath(caseId, location.pathname)
    controllerRef.current?.schedule()
  }, [caseId, location.pathname])

  return (
    <>
      {children}
      {saveError && (
        <div className={styles.saveError} role="status">
          Прогресът не се записва: {saveError}
        </div>
      )}
    </>
  )
}
