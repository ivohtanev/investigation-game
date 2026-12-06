import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { paths } from '@/app/routes'
import type { PhoneApp } from '@/phone/apps/types'

/**
 * Ephemeral navigation metadata stored in React Router history state.
 *
 * `phoneDepth` counts how many phone entries were pushed before the current
 * one. It is used only to decide whether a back action can pop history or has
 * to replace the current entry with a fallback. It is deliberately not a
 * parallel history stack: React Router remains the single owner of history
 * (ARCHITECTURE §7.2).
 */
export type PhoneRouteState = {
  phoneDirection?: 'open' | 'forward' | 'back'
  phoneFrom?: 'desk' | 'home' | 'app'
  phoneDepth?: number
}

type TransitionState = Pick<PhoneRouteState, 'phoneDirection' | 'phoneFrom'>

export function phoneDepthOf(state: unknown): number {
  if (state === null || typeof state !== 'object') {
    return 0
  }

  const depth = (state as PhoneRouteState).phoneDepth
  return typeof depth === 'number' && Number.isFinite(depth) && depth > 0 ? depth : 0
}

/**
 * Phone navigation built on top of React Router.
 *
 * Rules (ARCHITECTURE §7.2):
 * - user navigation pushes one entry;
 * - replacements keep the current depth;
 * - back pops history when possible and otherwise replaces with a fallback;
 * - the phone home screen is the root of a phone session.
 */
export function usePhoneNavigation(caseId: string) {
  const navigate = useNavigate()
  const location = useLocation()
  const depth = phoneDepthOf(location.state)
  const homePath = paths.phoneHome(caseId)
  const isHome = location.pathname === homePath

  const push = useCallback(
    (to: string, state: TransitionState = {}) => {
      navigate(to, {
        state: {
          ...state,
          phoneDepth: phoneDepthOf(location.state) + 1,
        } satisfies PhoneRouteState,
      })
    },
    [location.state, navigate],
  )

  const replace = useCallback(
    (to: string, state: TransitionState = {}) => {
      navigate(to, {
        replace: true,
        state: {
          ...state,
          phoneDepth: phoneDepthOf(location.state),
        } satisfies PhoneRouteState,
      })
    },
    [location.state, navigate],
  )

  /**
   * Goes one step back when the current entry has phone history behind it.
   * Deep links and fresh entries get the fallback instead of leaving the app.
   */
  const back = useCallback(
    (fallback: string) => {
      if (phoneDepthOf(location.state) > 0) {
        navigate(-1)
        return
      }

      navigate(fallback, {
        replace: true,
        state: { phoneDirection: 'back', phoneFrom: 'app' } satisfies PhoneRouteState,
      })
    },
    [location.state, navigate],
  )

  const openApp = useCallback(
    (app: PhoneApp) => {
      push(paths.phoneApp(caseId, app.id, app.defaultRoute), {
        phoneDirection: 'forward',
        phoneFrom: 'home',
      })
    },
    [caseId, push],
  )

  const openAppRoute = useCallback(
    (appId: string, route = '') => {
      push(paths.phoneApp(caseId, appId, route), {
        phoneDirection: 'forward',
        phoneFrom: 'home',
      })
    },
    [caseId, push],
  )

  /**
   * Returns to the phone home screen in one action. When the home entry is
   * still in history it is popped to; otherwise home replaces the current
   * entry. Home is always the first phone entry (depth 1).
   */
  const goHome = useCallback(() => {
    if (isHome) {
      return
    }

    const currentDepth = phoneDepthOf(location.state)
    if (currentDepth > 1) {
      navigate(-(currentDepth - 1))
      return
    }

    replace(homePath, { phoneDirection: 'back', phoneFrom: 'app' })
  }, [homePath, isHome, location.state, navigate, replace])

  /** Adds a desk entry so browser back returns to the phone. */
  const goDesk = useCallback(() => {
    navigate(paths.caseDesk(caseId), {
      state: { phoneDirection: 'back', phoneFrom: 'desk' } satisfies PhoneRouteState,
    })
  }, [caseId, navigate])

  return { depth, isHome, push, replace, back, openApp, openAppRoute, goHome, goDesk }
}
