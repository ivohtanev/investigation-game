import { useEffect } from 'react'
import { useGameStore } from '@/domain/game/store'

/**
 * Route observer for phone apps. Navigation itself is not a game command;
 * after the route settles a fact is recorded so story triggers can react
 * (ARCHITECTURE §7.2, point 9).
 */
export function useAppOpenFact(appId: string | undefined, enabled: boolean): void {
  const dispatch = useGameStore((state) => state.dispatch)

  useEffect(() => {
    if (!appId || !enabled) {
      return
    }
    dispatch({ type: 'RECORD_APP_OPEN', appId, source: 'system' })
  }, [appId, dispatch, enabled])
}
