import { useEffect, type PropsWithChildren } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { setSolutionValidator } from '@/domain/game/store'
import { createSolutionValidator } from './solution'

/**
 * Connects the case solution to the game engine (ARCHITECTURE §12.2).
 *
 * The validator lives only while the case is mounted, like the discovery gate
 * validator. Accepted submissions start the outro through a processor effect;
 * rejected ones produce a neutral message and can be retried.
 */
export function InvestigationProvider({ children }: PropsWithChildren) {
  const { solution, manifest } = useCaseContent()

  useEffect(() => {
    setSolutionValidator(
      solution ? createSolutionValidator(solution, manifest.entry.outroSceneId) : undefined,
    )
    return () => setSolutionValidator(undefined)
  }, [solution, manifest.entry.outroSceneId])

  return <>{children}</>
}
