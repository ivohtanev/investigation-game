import type { GameState } from '@/domain/game/types'
import type { Condition } from './schemas'

/**
 * Evaluates declarative conditions against the current game state.
 *
 * Reading facts are inert under v2 (ARCHITECTURE §6.1, §9), so conditions only
 * inspect flags, solved gates and optional investigation board state.
 */
export function evaluateCondition(condition: Condition | undefined, state: GameState): boolean {
  if (!condition) {
    return true
  }

  if (condition.all && !condition.all.every((entry) => evaluateCondition(entry, state))) {
    return false
  }

  if (condition.any && !condition.any.some((entry) => evaluateCondition(entry, state))) {
    return false
  }

  if (condition.not && evaluateCondition(condition.not, state)) {
    return false
  }

  if (condition.flag !== undefined && !state.story.flags[condition.flag]) {
    return false
  }

  if (condition.gateSolved !== undefined && !state.gates.solved.includes(condition.gateSolved)) {
    return false
  }

  if (
    condition.evidence !== undefined &&
    !state.investigation.evidenceIds.includes(condition.evidence)
  ) {
    return false
  }

  if (condition.connection) {
    const { from, to, relationId } = condition.connection
    const exists = state.investigation.connections.some(
      (connection) =>
        connection.from === from &&
        connection.to === to &&
        (relationId === undefined || connection.relationId === relationId),
    )
    if (!exists) {
      return false
    }
  }

  return true
}
