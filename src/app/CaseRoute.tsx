import { useEffect } from 'react'
import { Navigate, Outlet, useParams } from 'react-router-dom'
import { CaseContentProvider } from '@/domain/content/CaseContentProvider'
import { useGameStore } from '@/domain/game/store'
import { InvestigationProvider } from '@/domain/investigation/InvestigationProvider'
import { StoryProvider } from '@/domain/story/StoryProvider'
import { NavigationController } from './NavigationController'
import styles from './App.module.css'
import { paths } from './routes'

/**
 * Starts the case named in the URL and blocks child routes until the game
 * state points at that case. This keeps deep links deterministic: route
 * observers in the phone cannot fire before CASE_STARTED is applied.
 */
export function CaseRoute() {
  const { caseId } = useParams()
  const activeCaseId = useGameStore((state) => state.game.caseId)
  const dispatch = useGameStore((state) => state.dispatch)

  useEffect(() => {
    if (caseId && activeCaseId !== caseId) {
      dispatch({ type: 'START_CASE', caseId, source: 'system' })
    }
  }, [activeCaseId, caseId, dispatch])

  if (!caseId) {
    return <Navigate to={paths.menu} replace />
  }

  if (activeCaseId !== caseId) {
    return (
      <main className={styles.statusScreen} aria-busy="true">
        <p className={styles.eyebrow}>Разследване</p>
        <h1 className={styles.statusTitle}>Зареждане на случая…</h1>
      </main>
    )
  }

  return (
    <CaseContentProvider caseId={caseId}>
      <StoryProvider>
        <InvestigationProvider>
          <NavigationController />
          <Outlet />
        </InvestigationProvider>
      </StoryProvider>
    </CaseContentProvider>
  )
}
