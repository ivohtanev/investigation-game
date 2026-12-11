import type { GameState } from '@/domain/game/types'
import { ENGINE_VERSION, CURRENT_SAVE_SCHEMA, SUPPORTED_CONTENT_SCHEMAS } from '@/lib/versions'
import type { SaveGame, SaveNavigation } from './types'

export type BuildSaveOptions = {
  state: GameState
  caseVersion: string
  navigation: SaveNavigation
  createdAt: string
  updatedAt: string
}

/**
 * Creates a SaveGame snapshot from the persisted game state. Passwords and
 * other command payload secrets are never part of GameState, so they cannot
 * leak into a save (ARCHITECTURE §13.2).
 */
export function buildSaveGame(options: BuildSaveOptions): SaveGame {
  const { state, caseVersion, navigation, createdAt, updatedAt } = options

  if (!state.caseId) {
    throw new Error('Cannot save a game before a case is started')
  }

  return {
    saveSchemaVersion: CURRENT_SAVE_SCHEMA,
    engineVersion: ENGINE_VERSION,
    contentSchemaVersion: SUPPORTED_CONTENT_SCHEMAS[0],
    caseId: state.caseId,
    caseVersion,
    createdAt,
    updatedAt,
    reading: {
      documents: [...state.reading.documents],
      emails: [...state.reading.emails],
      audio: [...state.reading.audio],
    },
    browser: {
      visitedUrls: [...state.browser.visitedUrls],
      bookmarks: state.browser.bookmarks.map((bookmark) => ({ ...bookmark })),
      ...(state.browser.currentUrl !== undefined ? { currentUrl: state.browser.currentUrl } : {}),
    },
    gates: {
      solved: [...state.gates.solved],
      attempts: state.gates.attempts.map((attempt) => ({ ...attempt })),
    },
    revealed: {
      documents: [...state.revealed.documents],
      threads: [...state.revealed.threads],
    },
    solution: {
      solved: state.solution.attempts.some((attempt) => attempt.accepted),
      attempts: state.solution.attempts.map((attempt) => ({
        ...attempt,
        answers: { ...attempt.answers },
      })),
    },
    investigation: {
      evidenceIds: [...state.investigation.evidenceIds],
      pinned: state.investigation.pinned.map((pin) => ({ ...pin })),
      connections: state.investigation.connections.map((connection) => ({ ...connection })),
    },
    story: {
      flags: { ...state.story.flags },
      completedScenes: [...state.story.completedScenes],
      ...(state.story.scene ? { scene: { ...state.story.scene } } : {}),
    },
    mailbox: {
      receivedThreads: [...state.mailbox.receivedThreads],
    },
    navigation: { ...navigation },
    appliedEffects: [...state.appliedEffects],
    commandSeq: state.commandSeq,
  }
}

/** Reconstructs the in-memory GameState from a validated save. */
export function saveToGameState(save: SaveGame): GameState {
  return {
    caseId: save.caseId,
    story: {
      flags: { ...save.story.flags },
      completedScenes: [...save.story.completedScenes],
      ...(save.story.scene ? { scene: { ...save.story.scene } } : {}),
    },
    gates: {
      solved: [...save.gates.solved],
      attempts: save.gates.attempts.map((attempt) => ({ ...attempt })),
    },
    solution: {
      attempts: save.solution.attempts.map((attempt) => ({
        ...attempt,
        answers: { ...attempt.answers },
      })),
    },
    revealed: {
      documents: [...save.revealed.documents],
      threads: [...save.revealed.threads],
    },
    investigation: {
      evidenceIds: [...save.investigation.evidenceIds],
      pinned: save.investigation.pinned.map((pin) => ({ ...pin })),
      connections: save.investigation.connections.map((connection) => ({ ...connection })),
    },
    reading: {
      documents: [...save.reading.documents],
      emails: [...save.reading.emails],
      audio: [...save.reading.audio],
    },
    browser: {
      visitedUrls: [...save.browser.visitedUrls],
      bookmarks: save.browser.bookmarks.map((bookmark) => ({ ...bookmark })),
      ...(save.browser.currentUrl !== undefined ? { currentUrl: save.browser.currentUrl } : {}),
    },
    mailbox: {
      receivedThreads: [...save.mailbox.receivedThreads],
    },
    appliedEffects: [...save.appliedEffects],
    commandSeq: save.commandSeq,
  }
}
