import type { Gate } from '@/domain/content/schemas'
import type { GateValidationResult, GateValidator } from '@/domain/game/processor'

/**
 * Evaluates a login or passcode attempt against a declarative `Gate`
 * (ARCHITECTURE §9.3, §10). Runs inside `CommandProcessor`, never in UI.
 */
export function verifyGateAttempt(
  gate: Gate,
  username: string | undefined,
  secret: string,
): GateValidationResult {
  const secretMatches =
    gate.caseSensitive === false
      ? secret.trim().toLowerCase() === gate.secret.trim().toLowerCase()
      : secret.trim() === gate.secret.trim()

  if (!secretMatches) {
    return { ok: false }
  }

  if (gate.kind === 'credentials') {
    const expectedUser = gate.username ?? ''
    const actualUser = username ?? ''
    const userMatches =
      gate.caseSensitive === true
        ? actualUser.trim() === expectedUser.trim()
        : actualUser.trim().toLowerCase() === expectedUser.trim().toLowerCase()

    if (!userMatches) {
      return { ok: false }
    }
  }

  return { ok: true, onSuccess: gate.onSuccess }
}

export function createGateValidator(gatesById: ReadonlyMap<string, Gate>): GateValidator {
  return (gateId, username, secret) => {
    const gate = gatesById.get(gateId)
    if (!gate) {
      return { ok: false }
    }

    return verifyGateAttempt(gate, username, secret)
  }
}
