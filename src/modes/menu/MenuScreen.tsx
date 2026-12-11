import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadCaseCatalog, type CaseSummary } from '@/domain/content/caseCatalog'
import { routeForNavigation } from '@/domain/persistence/navigation'
import { deleteSave, listSavedGames } from '@/domain/persistence/repository'
import type { SaveSummary } from '@/domain/persistence/types'
import { ENGINE_VERSION } from '@/lib/versions'
import { paths } from '@/app/routes'
import styles from './MenuScreen.module.css'

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; cases: readonly CaseSummary[] }
  | { status: 'error'; message: string }

type SavesState =
  | { status: 'loading' }
  | { status: 'ready'; saves: readonly SaveSummary[] }
  | { status: 'error'; message: string }

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Неизвестна грешка'
}

function formatSavedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat('bg-BG', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

/**
 * Main menu. The player picks a case or continues the most recent save.
 * The catalogue is generated from packed manifests; saves come from IndexedDB.
 */
export function MenuScreen() {
  const [attempt, setAttempt] = useState(0)
  const retry = () => setAttempt((value) => value + 1)

  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Разследване</p>
          <h1 className={styles.title}>Меню</h1>
          <p className={styles.lead}>Изберете случай и отворете досието.</p>
        </header>

        <MenuContent key={attempt} onRetry={retry} />

        <footer className={styles.footer}>
          <span>engine v{ENGINE_VERSION}</span>
          <span>Discovery</span>
        </footer>
      </div>
    </main>
  )
}

function MenuContent({ onRetry }: { onRetry: () => void }) {
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' })
  const [saves, setSaves] = useState<SavesState>({ status: 'loading' })
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    loadCaseCatalog()
      .then((cases) => {
        if (active) {
          setCatalog({ status: 'ready', cases })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalog({ status: 'error', message: describeError(error) })
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    listSavedGames()
      .then((entries) => {
        if (active) {
          setSaves({ status: 'ready', saves: entries })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSaves({ status: 'error', message: describeError(error) })
        }
      })

    return () => {
      active = false
    }
  }, [])

  const handleReset = (entry: CaseSummary) => {
    const confirmed = window.confirm(
      `Да изтрия ли запазения прогрес за „${entry.title}“? Това не може да бъде отменено.`,
    )
    if (!confirmed) {
      return
    }

    setBusyCaseId(entry.id)
    setActionError(null)
    deleteSave(entry.id)
      .then(() => {
        setSaves((current) =>
          current.status === 'ready'
            ? {
                status: 'ready',
                saves: current.saves.filter((save) => save.caseId !== entry.id),
              }
            : current,
        )
      })
      .catch((error: unknown) => {
        setActionError(`Прогресът не бе изтрит: ${describeError(error)}`)
      })
      .finally(() => {
        setBusyCaseId(null)
      })
  }

  if (catalog.status === 'loading') {
    return (
      <p className={styles.status} aria-busy="true">
        Зареждане на случаите…
      </p>
    )
  }

  if (catalog.status === 'error') {
    return (
      <div className={styles.error} role="alert">
        <p>{catalog.message}</p>
        <p className={styles.errorHint}>
          Проверете дали пакетите са генерирани с <code>npm run case:pack</code>.
        </p>
        <button type="button" className={styles.retry} onClick={onRetry}>
          Опитай отново
        </button>
      </div>
    )
  }

  const savesById = new Map<string, SaveSummary>()
  if (saves.status === 'ready') {
    for (const save of saves.saves) {
      savesById.set(save.caseId, save)
    }
  }
  const latest = saves.status === 'ready' ? saves.saves[0] : undefined
  const latestTitle = latest
    ? catalog.cases.find((entry) => entry.id === latest.caseId)?.title
    : undefined

  return (
    <>
      <section className={styles.savePanel} aria-label="Запазен прогрес">
        <div className={styles.saveRow}>
          {latest ? (
            <Link
              className={styles.continue}
              to={routeForNavigation(latest.caseId, latest.navigation)}
            >
              Продължи{latestTitle ? ` „${latestTitle}“` : ''}
            </Link>
          ) : (
            <button
              type="button"
              className={styles.continue}
              disabled
              title={
                saves.status === 'loading' ? 'Зареждане на запазените игри' : 'Няма запазен случай'
              }
            >
              Продължи
            </button>
          )}
          {latest && (
            <span className={styles.saveMeta}>Записано {formatSavedAt(latest.updatedAt)}</span>
          )}
        </div>
        {saves.status === 'error' && (
          <p className={styles.saveError} role="alert">
            Запазените игри не се заредиха: {saves.message}
          </p>
        )}
        {actionError && (
          <p className={styles.saveError} role="alert">
            {actionError}
          </p>
        )}
      </section>

      <nav className={styles.caseList} aria-label="Избор на случай">
        {catalog.cases.map((entry) => {
          const save = savesById.get(entry.id)
          const busy = busyCaseId === entry.id
          return (
            <article key={entry.id} className={styles.caseCard}>
              <header className={styles.caseHeader}>
                <h2 className={styles.caseTitle}>{entry.title}</h2>
                <span className={styles.caseVersion}>v{entry.version}</span>
              </header>
              <p className={styles.caseDescription}>{entry.description}</p>
              <div className={styles.caseActions}>
                <Link
                  className={styles.start}
                  to={
                    save
                      ? routeForNavigation(save.caseId, save.navigation)
                      : paths.caseDesk(entry.id)
                  }
                  aria-label={
                    save ? `Продължи случая „${entry.title}“` : `Започни случая „${entry.title}“`
                  }
                >
                  {save ? 'Продължи' : 'Започни'}
                </Link>
                {save && (
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={busy}
                    onClick={() => handleReset(entry)}
                  >
                    {busy ? 'Изтриване…' : 'Започни отначало'}
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </nav>
    </>
  )
}
