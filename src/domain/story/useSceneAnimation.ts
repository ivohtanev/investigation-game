import { useEffect, type RefObject } from 'react'
import { gsap } from 'gsap'
import type { SceneStep } from '@/domain/content/storySchemas'

/**
 * Animation Controller for story scenes (ARCHITECTURE §10.1).
 *
 * Semantic step hints are mapped to short GSAP timelines. The interpreter does
 * not know about GSAP; this hook only reacts to the presented step.
 */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function useSceneAnimation(
  scope: RefObject<HTMLElement | null>,
  stepKey: string,
  step: SceneStep | undefined,
): void {
  useEffect(() => {
    const root = scope.current
    if (!root || !step || prefersReducedMotion()) {
      return
    }

    const context = gsap.context(() => {
      const content = root.querySelector<HTMLElement>('[data-scene-content]')
      if (content) {
        gsap.fromTo(
          content,
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power2.out' },
        )
      }

      const figure = root.querySelector<HTMLElement>('[data-scene-figure]')
      if (figure) {
        const slide = step.type === 'show' && step.transition === 'slide'
        gsap.fromTo(figure, slide ? { autoAlpha: 0, x: 36 } : { autoAlpha: 0, scale: 0.97 }, {
          autoAlpha: 1,
          x: 0,
          scale: 1,
          duration: 0.5,
          ease: 'power2.out',
        })
      }

      const choices = root.querySelectorAll<HTMLElement>('[data-scene-choice]')
      if (choices.length > 0) {
        gsap.fromTo(
          choices,
          { autoAlpha: 0, y: 10 },
          { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.07, ease: 'power2.out' },
        )
      }

      const speaker = root.querySelector<HTMLElement>('[data-scene-speaker]')
      if (speaker) {
        gsap.fromTo(
          speaker,
          { autoAlpha: 0, x: -10 },
          { autoAlpha: 1, x: 0, duration: 0.3, ease: 'power2.out' },
        )
      }
    }, root)

    return () => context.revert()
  }, [scope, step, stepKey])
}
