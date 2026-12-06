/**
 * Ring buffer за debug/event log. Пази последните N събития, без да расте неограничено.
 */
export type EventLog<T> = {
  push: (event: T) => void
  entries: () => readonly T[]
  clear: () => void
  size: () => number
}

export function createEventLog<T>(capacity = 200): EventLog<T> {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new Error('EventLog capacity must be a positive integer')
  }

  let buffer: T[] = []

  return {
    push(event) {
      buffer.push(event)
      if (buffer.length > capacity) {
        buffer = buffer.slice(buffer.length - capacity)
      }
    },
    entries() {
      return [...buffer]
    },
    clear() {
      buffer = []
    },
    size() {
      return buffer.length
    },
  }
}
