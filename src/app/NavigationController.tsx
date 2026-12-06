import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useGameStore } from '@/domain/game/store'
import { paths } from './routes'

/**
 * Executes navigation intents produced by story/investigation effects.
 * Navigation stays a UI concern: the game engine only emits intents.
 */
export function NavigationController() {
  const { caseId } = useParams()
  const navigate = useNavigate()
  const intent = useGameStore((state) => state.navigationIntents[0])
  const consume = useGameStore((state) => state.consumeNavigationIntent)

  useEffect(() => {
    if (!intent) {
      return
    }

    if (intent.type === 'openApp') {
      navigate(paths.phoneApp(caseId ?? '', intent.appId, intent.route ?? ''))
    } else {
      navigate(intent.to)
    }
    consume()
  }, [caseId, consume, intent, navigate])

  return null
}
