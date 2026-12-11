import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadCaseCatalog, type CaseSummary } from '@/domain/content/caseCatalog'
import { ENGINE_VERSION } from '@/lib/versions'
import { paths } from '@/app/routes'
import styles from './MenuScreen.module.css'

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; cases: readonly CaseSummary[] }
  | { status: 'error'; message: string }

/**
 * Main menu. The player picks which case to start; the catalogue is generated
 * from the packed case manifests so adding a case does not require menu code.
 */
export function MenuScreen() {
  const [attempt, setAttempt] = useState(0)

  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Разследване</p>
          <h1 className={styles.title}>Меню</h1>
          <p className={styles.lead}>Изберете случай и отворете досието.</p>
        </header>

        <CaseChooser key={attempt} onRetry={() => setAttempt((value) => value + 1)} />

        <button type="button" className={styles.continue} disabled title="Няма запазен случай">
          Продължи
        </button>

        <footer className={styles.footer}>
          <span>engine v{ENGINE_VERSION}</span>
          <span>Discovery</span>
        </footer>
      </div>
    </main>
  )
}

function CaseChooser({ onRetry }: { onRetry: () => void }) {
  const [state, setState] = useState<CatalogState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    loadCaseCatalog()
      .then((cases) => {
        if (active) {
          setState({ status: 'ready', cases })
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
  }, [])

  if (state.status === 'loading') {
    return (
      <p className={styles.status} aria-busy="true">
        Зареждане на случаите…
      </p>
    )
  }

  if (state.status === 'error') {
    return (
      <div className={styles.error} role="alert">
        <p>{state.message}</p>
        <p className={styles.errorHint}>
          Проверете дали пакетите са генерирани с <code>npm run case:pack</code>.
        </p>
        <button type="button" className={styles.retry} onClick={onRetry}>
          Опитай отново
        </button>
      </div>
    )
  }

  return (
    <nav className={styles.caseList} aria-label="Избор на случай">
      {state.cases.map((entry) => (
        <article key={entry.id} className={styles.caseCard}>
          <header className={styles.caseHeader}>
            <h2 className={styles.caseTitle}>{entry.title}</h2>
            <span className={styles.caseVersion}>v{entry.version}</span>
          </header>
          <p className={styles.caseDescription}>{entry.description}</p>
          <Link
            className={styles.start}
            to={paths.caseDesk(entry.id)}
            aria-label={`Започни случая „${entry.title}“`}
          >
            Започни
          </Link>
        </article>
      ))}
    </nav>
  )
}
