import { Navigate, Outlet, useParams } from 'react-router-dom'
import { CaseContentProvider } from '@/domain/content/CaseContentProvider'
import { InvestigationProvider } from '@/domain/investigation/InvestigationProvider'
import { CaseSession } from '@/domain/persistence/CaseSession'
import { StoryProvider } from '@/domain/story/StoryProvider'
import { NavigationController } from './NavigationController'
import { paths } from './routes'

/**
 * Loads case content and hydrates its save before any child route mounts.
 *
 * Hydration must finish before StoryProvider installs rules, otherwise a
 * reloaded save would replay intro or trigger effects (ARCHITECTURE §13.3).
 */
export function CaseRoute() {
  const { caseId } = useParams()

  if (!caseId) {
    return <Navigate to={paths.menu} replace />
  }

  return (
    <CaseContentProvider caseId={caseId}>
      <CaseSession key={caseId} caseId={caseId}>
        <StoryProvider>
          <InvestigationProvider>
            <NavigationController />
            <Outlet />
          </InvestigationProvider>
        </StoryProvider>
      </CaseSession>
    </CaseContentProvider>
  )
}
