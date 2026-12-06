import { useLayoutEffect, type RefObject } from 'react'

/**
 * Remembers scroll offsets per React Router history entry.
 *
 * The map is ephemeral session state, not a history stack: React Router still
 * owns navigation (ARCHITECTURE §7.2, point 6).
 */
const scrollPositions = new Map<string, number>()

export function useScrollRestoration(ref: RefObject<HTMLElement | null>, key: string): void {
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) {
      return
    }

    element.scrollTop = scrollPositions.get(key) ?? 0

    return () => {
      scrollPositions.set(key, element.scrollTop)
    }
  }, [key, ref])
}
