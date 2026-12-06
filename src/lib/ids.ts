/**
 * Генерира стабилен, четим ID с префикс.
 * `crypto.randomUUID` се използва, когато е налично; fallback-ът е само за среда без Web Crypto.
 */
export function createId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.()
  if (uuid) {
    return `${prefix}-${uuid}`
  }

  const time = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 10)
  return `${prefix}-${time}-${random}`
}

/** Ключ за прочетен имейл в рамките на thread. */
export function emailKey(threadId: string, messageId: string): string {
  return `${threadId}:${messageId}`
}

/**
 * Детерминиран ID за връзка между две улики.
 * `relationId` е опционален в MVP, но схемата го позволява (виж ARCHITECTURE §23).
 */
export function connectionKey(from: string, to: string, relationId?: string): string {
  const base = `${from}->${to}`
  return relationId ? `${base}:${relationId}` : base
}
