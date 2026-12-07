import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import type { Scene, StoryEffect } from '@/domain/content/storySchemas'
import { effectToCommand, isNavigationEffect } from '@/domain/game/processor'
import { useGameStore } from '@/domain/game/store'
import { choiceOptions, remainingEffects, toGameEffect } from './interpreter'
import { useSceneAnimation } from './useSceneAnimation'
import styles from './StoryOverlay.module.css'

/**
 * Scene Presenter (ARCHITECTURE §10.3). Renders the current semantic step and
 * dispatches game commands for effects.
 */
export function StoryOverlay() {
  const { caseId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { charactersById, scenesById, assetUrl } = useCaseContent()
  const sceneState = useGameStore((state) => state.game.story.scene)
  const dispatch = useGameStore((state) => state.dispatch)
  const [skipConfirmKey, setSkipConfirmKey] = useState<string | null>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const handledStepRef = useRef<string | null>(null)
  const sceneNavigatedRef = useRef<string | null>(null)

  const scene = sceneState ? scenesById.get(sceneState.sceneId) : undefined
  const cursor = sceneState?.cursor ?? 0
  const step = scene?.steps[cursor]
  const stepKey = sceneState ? `${sceneState.sceneId}:${cursor}` : ''

  const runEffect = useCallback(
    (effect: StoryEffect) => {
      const gameEffect = toGameEffect(effect)

      if (isNavigationEffect(gameEffect)) {
        if (sceneState) {
          sceneNavigatedRef.current = sceneState.sceneId
        }
        if (gameEffect.type === 'openApp') {
          navigate(paths.phoneApp(caseId ?? '', gameEffect.appId, gameEffect.route ?? ''))
        } else {
          navigate(gameEffect.to)
        }
        return
      }

      const command = effectToCommand(gameEffect, 'story:overlay')
      if (command) {
        dispatch(command)
      }
    },
    [caseId, dispatch, navigate, sceneState],
  )

  const finishIntroNavigation = useCallback(
    (finishedScene: Scene) => {
      if (finishedScene.kind !== 'intro' || !caseId) {
        return
      }
      if (
        sceneNavigatedRef.current === finishedScene.id ||
        useGameStore.getState().navigationIntents.length > 0
      ) {
        return
      }
      const deskPath = paths.caseDesk(caseId)
      if (location.pathname !== deskPath) {
        navigate(deskPath, { replace: true })
      }
    },
    [caseId, location.pathname, navigate],
  )

  /** Advances only when an effect did not already switch to another scene. */
  const advanceIfCurrent = useCallback(
    (sceneId: string, cursorValue: number) => {
      const current = useGameStore.getState().game.story.scene
      if (current?.sceneId === sceneId && current.cursor === cursorValue) {
        dispatch({ type: 'ADVANCE_SCENE', source: 'story:overlay' })
      }
    },
    [dispatch],
  )

  useEffect(() => {
    if (!scene || !sceneState) {
      return
    }

    const key = `${scene.id}:${sceneState.cursor}`

    if (!step) {
      if (handledStepRef.current === key) {
        return
      }
      handledStepRef.current = key
      dispatch({ type: 'SKIP_SCENE', source: 'story:overlay' })
      finishIntroNavigation(scene)
      return
    }

    if (step.type === 'wait') {
      const timer = setTimeout(
        () => dispatch({ type: 'ADVANCE_SCENE', source: 'story:overlay' }),
        step.ms,
      )
      return () => clearTimeout(timer)
    }

    if (step.type === 'show' && step.holdMs) {
      const timer = setTimeout(
        () => dispatch({ type: 'ADVANCE_SCENE', source: 'story:overlay' }),
        step.holdMs,
      )
      return () => clearTimeout(timer)
    }

    if (step.type === 'setFlag' || (step.type === 'effect' && step.effect.type !== 'startScene')) {
      if (handledStepRef.current === key) {
        return
      }
      handledStepRef.current = key

      if (step.type === 'setFlag') {
        dispatch({ type: 'SET_FLAG', flag: step.flag, value: step.value, source: 'story:overlay' })
      } else {
        runEffect(step.effect)
      }
      advanceIfCurrent(scene.id, sceneState.cursor)
      return
    }

    if (step.type === 'effect' && step.effect.type === 'startScene') {
      if (handledStepRef.current === key) {
        return
      }
      handledStepRef.current = key
      runEffect(step.effect)
    }
  }, [advanceIfCurrent, dispatch, finishIntroNavigation, runEffect, scene, sceneState, step])

  useEffect(() => {
    dialogRef.current?.focus({ preventScroll: true })
  }, [stepKey])

  useSceneAnimation(dialogRef, stepKey, step)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setSkipConfirmKey(stepKey)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stepKey])

  if (!scene || !sceneState || !step) {
    return null
  }

  const advance = () => dispatch({ type: 'ADVANCE_SCENE', source: 'story:overlay' })
  const confirmSkip = skipConfirmKey === stepKey
  const speaker =
    step.type === 'say' && step.speakerId ? charactersById.get(step.speakerId) : undefined
  const options = choiceOptions(step)
  const sceneLabel =
    scene.kind === 'intro' ? 'Въведение' : scene.kind === 'outro' ? 'Епилог' : 'Сцена'

  const skipScene = () => {
    const effects = remainingEffects(scene, sceneState.cursor)
    dispatch({ type: 'SKIP_SCENE', source: 'story:overlay' })
    effects.forEach(runEffect)
    finishIntroNavigation(scene)
  }

  const choose = (optionId: string, effects: StoryEffect[]) => {
    dispatch({ type: 'CHOOSE_OPTION', choiceId: optionId, source: 'story:overlay' })
    effects.forEach(runEffect)
    advanceIfCurrent(scene.id, sceneState.cursor)
  }

  return (
    <div className={styles.overlay} role="presentation">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={sceneLabel}
      >
        {scene.background && (
          <img
            className={styles.background}
            data-scene-background
            src={assetUrl(scene.background.path)}
            alt={scene.background.alt ?? ''}
          />
        )}

        <header className={styles.header}>
          <span className={styles.kind}>{sceneLabel}</span>
          <button
            type="button"
            className={styles.skip}
            onClick={() => (confirmSkip ? skipScene() : setSkipConfirmKey(stepKey))}
          >
            {confirmSkip ? 'Потвърди пропускането' : 'Пропусни'}
          </button>
        </header>

        <div className={styles.content} data-scene-content aria-live="polite">
          {step.type === 'say' && (
            <div className={styles.say}>
              {speaker && (
                <div className={styles.speakerRow} data-scene-speaker>
                  {speaker.portrait && (
                    <img
                      className={styles.speakerPortrait}
                      src={assetUrl(speaker.portrait.path)}
                      alt=""
                    />
                  )}
                  <p className={styles.speaker}>{speaker.name}</p>
                </div>
              )}
              <p className={step.style === 'narration' ? styles.narration : styles.text}>
                {step.text}
              </p>
            </div>
          )}

          {step.type === 'show' && (
            <figure
              data-scene-figure
              className={`${styles.figure} ${
                step.transition === 'slide'
                  ? styles.slide
                  : step.transition === 'none'
                    ? styles.none
                    : styles.fade
              }`}
            >
              <img src={assetUrl(step.asset.path)} alt={step.asset.alt ?? ''} />
              {step.asset.alt && <figcaption>{step.asset.alt}</figcaption>}
            </figure>
          )}

          {step.type === 'choice' && (
            <div className={styles.choices}>
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={styles.choice}
                  data-scene-choice
                  onClick={() => choose(option.id, option.effects)}
                >
                  {option.text}
                </button>
              ))}
            </div>
          )}

          {(step.type === 'wait' || step.type === 'setFlag' || step.type === 'effect') && (
            <p className={styles.system}>…</p>
          )}
        </div>

        {(step.type === 'say' || step.type === 'show') && (
          <button type="button" className={styles.next} onClick={advance}>
            Напред
          </button>
        )}
      </section>
    </div>
  )
}
