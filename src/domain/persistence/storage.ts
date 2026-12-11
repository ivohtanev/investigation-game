import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SaveGame } from './types'

/**
 * Low-level save storage (ARCHITECTURE §13.1).
 *
 * The database is created with all five M5 stores now, so M6 can install cases
 * without another schema upgrade. Only `saves` is used by the current code.
 */

const DATABASE_NAME = 'investigation-game'
const DATABASE_VERSION = 1

interface PersistenceDB extends DBSchema {
  cases: { key: string; value: unknown }
  caseFiles: { key: string; value: unknown }
  saves: { key: string; value: unknown }
  settings: { key: string; value: unknown }
  registryCache: { key: string; value: unknown }
}

export type SaveRecordStorage = {
  get: (caseId: string) => Promise<unknown>
  getAll: () => Promise<unknown[]>
  put: (save: SaveGame) => Promise<void>
  delete: (caseId: string) => Promise<void>
}

let dbPromise: Promise<IDBPDatabase<PersistenceDB>> | undefined

function getDatabase(): Promise<IDBPDatabase<PersistenceDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PersistenceDB>(DATABASE_NAME, DATABASE_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains('cases')) {
          database.createObjectStore('cases')
        }
        if (!database.objectStoreNames.contains('caseFiles')) {
          database.createObjectStore('caseFiles')
        }
        if (!database.objectStoreNames.contains('saves')) {
          database.createObjectStore('saves')
        }
        if (!database.objectStoreNames.contains('settings')) {
          database.createObjectStore('settings')
        }
        if (!database.objectStoreNames.contains('registryCache')) {
          database.createObjectStore('registryCache')
        }
      },
    })
    dbPromise.catch(() => {
      dbPromise = undefined
    })
  }
  return dbPromise
}

const indexedDbStorage: SaveRecordStorage = {
  async get(caseId) {
    return (await getDatabase()).get('saves', caseId)
  },
  async getAll() {
    return (await getDatabase()).getAll('saves')
  },
  async put(save) {
    await (await getDatabase()).put('saves', save, save.caseId)
  },
  async delete(caseId) {
    await (await getDatabase()).delete('saves', caseId)
  },
}

/**
 * Fallback used by non-browser environments and tests. It has the same
 * semantics as IndexedDB but lives only in memory.
 */
export function createMemorySaveStorage(): SaveRecordStorage {
  const records = new Map<string, SaveGame>()
  return {
    async get(caseId) {
      return records.get(caseId)
    },
    async getAll() {
      return [...records.values()]
    },
    async put(save) {
      records.set(save.caseId, save)
    },
    async delete(caseId) {
      records.delete(caseId)
    },
  }
}

let storageOverride: SaveRecordStorage | undefined
let memoryFallback: SaveRecordStorage | undefined

export function getSaveStorage(): SaveRecordStorage {
  if (storageOverride) {
    return storageOverride
  }
  if (typeof indexedDB !== 'undefined') {
    return indexedDbStorage
  }
  memoryFallback ??= createMemorySaveStorage()
  return memoryFallback
}

/** Replaces the storage backend in tests. */
export function setSaveStorageForTests(storage?: SaveRecordStorage): void {
  storageOverride = storage
}

/** Clears the in-memory fallback and any test override. */
export function resetSaveStorageForTests(): void {
  storageOverride = undefined
  memoryFallback = undefined
}
