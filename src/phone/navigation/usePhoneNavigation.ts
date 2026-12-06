import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { paths } from '@/app/routes'
import type { PhoneApp } from '@/phone/apps/types'

type PhoneRouteState = {
  phoneDirection?: 'open' | 'forward' | 'back'
  phoneFrom?: 'desk' | 'home'
}

/**
 * Phone navigation is ephemeral: it only expresses intent and never keeps a
 * history stack. React Router stays the single history owner (ARCHITECTURE §7.2).
 */
export function usePhoneNavigation(caseId: string) {
  const navigate = useNavigate()
  const location = useLocation()
  const homePath = paths.phoneHome(caseId)

  const openApp = useCallback(
    (app: PhoneApp) => {
      navigate(paths.phoneApp(caseId, app.id, app.defaultRoute), {
        state: {
          phoneDirection: 'forward',
          phoneFrom: 'home',
        } satisfies PhoneRouteState,
      })
    },
    [caseId, navigate],
  )

  const goHome = useCallback(() => {
    if (location.pathname === homePath) {
      return
    }

    const state = location.state as PhoneRouteState | null
    if (state?.phoneFrom === 'home') {
      navigate(-1)
      return
    }

    navigate(homePath, {
      replace: true,
      state: { phoneDirection: 'back' } satisfies PhoneRouteState,
    })
  }, [homePath, location.pathname, location.state, navigate])

  const goDesk = useCallback(() => {
    navigate(paths.caseDesk(caseId), { replace: true })
  }, [caseId, navigate])

  return { openApp, goHome, goDesk }
}
