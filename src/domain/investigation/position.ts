const COLUMNS = 3
const START_X = 18
const START_Y = 24
const STEP_X = 30
const STEP_Y = 27

function clamp(value: number): number {
  return Math.min(96, Math.max(4, value))
}

/**
 * Deterministic starting position for a newly added evidence card.
 *
 * Evidence is pinned as soon as the player adds it, so the domain needs a
 * stable default position without knowing the rendered board size. The layout
 * mirrors the 3-column scatter the board used before the tray was removed.
 */
export function defaultEvidencePosition(index: number): { x: number; y: number } {
  const column = index % COLUMNS
  const row = Math.floor(index / COLUMNS)
  return {
    x: clamp(START_X + column * STEP_X),
    y: clamp(START_Y + row * STEP_Y),
  }
}
