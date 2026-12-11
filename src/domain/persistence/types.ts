import type {
  BrowserBookmark,
  Connection,
  GateAttempt,
  PinnedEvidence,
  SceneCursor,
  SolutionAttempt,
} from '@/domain/game/types'

/**
 * Persisted shapes for M5 (ARCHITECTURE §13.2).
 *
 * The save format is versioned independently from case content. Migrations live
 * in `migrations.ts`; nothing outside the persistence module may write raw save
 * records.
 */

export type SaveNavigationMode = 'desk' | 'phone' | 'board'

export type SaveNavigation = {
  mode: SaveNavigationMode
  phoneAppId?: string
  phoneRoute?: string
}

export type SaveGame = {
  saveSchemaVersion: 2
  engineVersion: string
  contentSchemaVersion: 2
  caseId: string
  caseVersion: string
  createdAt: string
  updatedAt: string

  reading: {
    documents: string[]
    emails: string[]
    audio: string[]
  }

  browser: {
    visitedUrls: string[]
    bookmarks: BrowserBookmark[]
    currentUrl?: string
  }

  gates: {
    solved: string[]
    attempts: GateAttempt[]
  }

  revealed: {
    documents: string[]
    threads: string[]
  }

  solution: {
    solved: boolean
    attempts: SolutionAttempt[]
  }

  investigation: {
    evidenceIds: string[]
    pinned: PinnedEvidence[]
    connections: Connection[]
  }

  story: {
    flags: Record<string, unknown>
    completedScenes: string[]
    scene?: SceneCursor
  }

  mailbox: {
    receivedThreads: string[]
  }

  navigation: SaveNavigation

  appliedEffects: string[]
  commandSeq: number
}

/** Lightweight save entry used by the menu without loading full documents. */
export type SaveSummary = Pick<
  SaveGame,
  'caseId' | 'caseVersion' | 'createdAt' | 'updatedAt' | 'navigation'
>

export function toSaveSummary(save: SaveGame): SaveSummary {
  return {
    caseId: save.caseId,
    caseVersion: save.caseVersion,
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    navigation: { ...save.navigation },
  }
}
