import { useEffect, type RefObject } from 'react'

/**
 * Moves focus to the screen container after a route change so keyboard and
 * screen-reader users start from the new screen (ARCHITECTURE §18.2).
 */
export function useScreenFocus(ref: RefObject<HTMLElement | null>, key: string): void {
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [key, ref])
}
