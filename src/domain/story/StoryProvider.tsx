import { useEffect, type PropsWithChildren } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { createGateValidator } from '@/domain/discovery/gates'
import { setGameRules, setGateValidator, useGameStore } from '@/domain/game/store'
import { buildStoryRules } from './rules'
import { StoryOverlay } from './StoryOverlay'

/**
 * Connects case story scenes and discovery gates to the game engine.
 * Rules and gate validators are installed only while the case is mounted.
 */
export function StoryProvider({ children }: PropsWithChildren) {
  const content = useCaseContent()
  const story = content.story
  const dispatch = useGameStore((state) => state.dispatch)
  const scene = useGameStore((state) => state.game.story.scene)
  const completedScenes = useGameStore((state) => state.game.story.completedScenes)
  const introSceneId = content.manifest.entry.introSceneId

  useEffect(() => {
    setGateValidator(createGateValidator(content.gatesById ?? new Map()))
    return () => setGateValidator(undefined)
  }, [content.gatesById])

  useEffect(() => {
    if (!story) {
      setGameRules([])
      return
    }

    setGameRules(buildStoryRules(story))
    return () => setGameRules([])
  }, [story])

  useEffect(() => {
    if (!story || !introSceneId || scene || completedScenes.includes(introSceneId)) {
      return
    }
    if (!content.scenesById.has(introSceneId)) {
      return
    }

    dispatch({ type: 'START_SCENE', sceneId: introSceneId, source: 'story:intro' })
  }, [completedScenes, content.scenesById, dispatch, introSceneId, scene, story])

  return (
    <>
      {children}
      {story && <StoryOverlay />}
    </>
  )
}
