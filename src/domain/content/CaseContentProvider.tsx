import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react'
import { loadCaseContent, type CaseContent } from './loader'
import styles from './CaseContentProvider.module.css'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; content: CaseContent }
  | { status: 'error'; message: string }

const CaseContentContext = createContext<CaseContent | null>(null)

/**
 * Loads the case content before any desk or phone app renders.
 *
 * The loader caches successful results, so navigating between apps does not
 * refetch documents and media.
 */
export function CaseContentProvider({ caseId, children }: PropsWithChildren<{ caseId: string }>) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })

    loadCaseContent(caseId)
      .then((content) => {
        if (active) {
          setState({ status: 'ready', content })
        }
      })
      .catch((error: unknown) => {
        if (!active) {
          return
        }
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Неизвестна грешка',
        })
      })

    return () => {
      active = false
    }
  }, [attempt, caseId])

  if (state.status === 'loading') {
    return (
      <main className={styles.statusScreen} aria-busy="true">
        <p className={styles.eyebrow}>Съдържание</p>
        <h1 className={styles.statusTitle}>Зареждане на материалите…</h1>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className={styles.statusScreen}>
        <p className={styles.eyebrow}>Съдържание</p>
        <h1 className={styles.statusTitle}>Материалите не се заредиха</h1>
        <p className={styles.statusText}>{state.message}</p>
        <p className={styles.statusHint}>
          Проверете дали демо пакетът е генериран с <code>npm run case:pack</code>.
        </p>
        <button type="button" className={styles.action} onClick={() => setAttempt((value) => value + 1)}>
          Опитай отново
        </button>
      </main>
    )
  }

  return <CaseContentContext.Provider value={state.content}>{children}</CaseContentContext.Provider>
}

export function useCaseContent(): CaseContent {
  const content = useContext(CaseContentContext)
  if (!content) {
    throw new Error('useCaseContent must be used inside CaseContentProvider')
  }
  return content
}
