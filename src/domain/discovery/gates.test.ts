import { describe, expect, it } from 'vitest'
import type { Gate } from '@/domain/content/schemas'
import { createGateValidator, verifyGateAttempt } from './gates'

const credentialsGate: Gate = {
  id: 'gate-admin',
  kind: 'credentials',
  username: 'Wade',
  secret: '2054-4B',
  caseSensitive: false,
  onSuccess: [{ type: 'revealDocument', documentId: 'doc-hidden' }],
}

const passcodeGate: Gate = {
  id: 'gate-door',
  kind: 'passcode',
  secret: '1947',
  onSuccess: [],
}

describe('verifyGateAttempt', () => {
  it('accepts case-insensitive credentials and returns success effects', () => {
    const result = verifyGateAttempt(credentialsGate, ' wade ', ' 2054-4b ')

    expect(result.ok).toBe(true)
    expect(result.onSuccess).toEqual([{ type: 'revealDocument', documentId: 'doc-hidden' }])
  })

  it('rejects a wrong username or secret without hinting which one failed', () => {
    expect(verifyGateAttempt(credentialsGate, 'harlow', '2054-4b').ok).toBe(false)
    expect(verifyGateAttempt(credentialsGate, 'wade', '1947').ok).toBe(false)
    expect(verifyGateAttempt(credentialsGate, undefined, '2054-4b').ok).toBe(false)
  })

  it('matches case-sensitively when requested', () => {
    const strict: Gate = { ...credentialsGate, caseSensitive: true }

    expect(verifyGateAttempt(strict, 'Wade', '2054-4B').ok).toBe(true)
    expect(verifyGateAttempt(strict, 'wade', '2054-4B').ok).toBe(false)
    expect(verifyGateAttempt(strict, 'Wade', '2054-4b').ok).toBe(false)
  })

  it('accepts a passcode without a username', () => {
    expect(verifyGateAttempt(passcodeGate, undefined, '1947').ok).toBe(true)
    expect(verifyGateAttempt(passcodeGate, undefined, '1948').ok).toBe(false)
  })
})

describe('createGateValidator', () => {
  it('resolves gates by ID and rejects unknown gates', () => {
    const validator = createGateValidator(new Map([[credentialsGate.id, credentialsGate]]))

    expect(validator('gate-admin', 'wade', '2054-4b').ok).toBe(true)
    expect(validator('gate-missing', 'wade', '2054-4b').ok).toBe(false)
  })
})
