import { emailKey } from '@/lib/ids'
import type { GameState } from '@/domain/game/types'
import type { Condition } from './schemas'

/**
 * Evaluates the declarative content conditions against the current game state.
 *
 * Story triggers will build on this in M3. The Content System uses it for
 * conditional presentation such as `:::redact{until="flag:case-opened"}`.
 * All operators in one condition object are combined with AND.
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

  if (
    condition.documentRead !== undefined &&
    !state.reading.documents.includes(condition.documentRead)
  ) {
    return false
  }

  if (
    condition.emailRead !== undefined &&
    !state.reading.emails.some(
      (key) => key === condition.emailRead || key.startsWith(`${condition.emailRead}:`),
    )
  ) {
    return false
  }

  if (condition.pageVisited !== undefined && !state.reading.pages.includes(condition.pageVisited)) {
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

  if (condition.deductionSolved !== undefined) {
    if (state.investigation.deductions[condition.deductionSolved] !== 'solved') {
      return false
    }
  }

  if (condition.objectiveDone !== undefined) {
    if (state.story.objectives[condition.objectiveDone] !== 'done') {
      return false
    }
  }

  return true
}

export function isEmailRead(state: GameState, threadId: string, messageId: string): boolean {
  return state.reading.emails.includes(emailKey(threadId, messageId))
}
