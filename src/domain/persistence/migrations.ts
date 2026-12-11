import { ENGINE_VERSION, CURRENT_SAVE_SCHEMA } from '@/lib/versions'
import { parseSaveGame } from './schema'
import type { SaveGame } from './types'

/**
 * Save schema migration chain (ARCHITECTURE §12.6, §13.3).
 *
 * Every step is a pure function from one raw version to the next. A missing or
 * broken step is an explicit error: the game must never reset a save silently.
 */

type RawSave = Record<string, unknown>

export type SaveMigrationErrorCode =
  | 'invalid-save'
  | 'unsupported-version'
  | 'newer-version'
  | 'missing-migration'
  | 'invalid-migrated-save'

export class SaveMigrationError extends Error {
  readonly code: SaveMigrationErrorCode

  constructor(code: SaveMigrationErrorCode, message: string) {
    super(message)
    this.name = 'SaveMigrationError'
    this.code = code
  }
}

type MigrationStep = (raw: RawSave) => RawSave

function asRecord(value: unknown): RawSave | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return undefined
  }
  return value as RawSave
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asStringArray(value: unknown): string[] {
  return asArray(value).filter((entry): entry is string => typeof entry === 'string')
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

/**
 * v1 → v2 (Discovery-First). Drops removed v1 concepts (objectives, deductions,
 * phone unlocks, page bookmarks) and adds the v2 state branches with defaults.
 */
function migrateV1ToV2(raw: RawSave): RawSave {
  const story = asRecord(raw.story) ?? {}
  const investigation = asRecord(raw.investigation) ?? {}
  const reading = asRecord(raw.reading) ?? {}
  const mailbox = asRecord(raw.mailbox) ?? {}
  const navigation = asRecord(raw.navigation) ?? {}
  const scene = asRecord(story.scene)

  const mode = navigation.mode === 'phone' ? 'phone' : 'desk'

  return {
    saveSchemaVersion: 2,
    engineVersion: stringOr(raw.engineVersion, ENGINE_VERSION),
    contentSchemaVersion: 2,
    caseId: raw.caseId,
    caseVersion: raw.caseVersion,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,

    reading: {
      documents: asStringArray(reading.documents),
      emails: asStringArray(reading.emails),
      audio: [],
    },

    browser: {
      visitedUrls: [],
      bookmarks: [],
    },

    gates: {
      solved: [],
      attempts: [],
    },

    revealed: {
      documents: [],
      threads: [],
    },

    solution: {
      solved: false,
      attempts: [],
    },

    investigation: {
      evidenceIds: asStringArray(investigation.evidenceIds),
      pinned: asArray(investigation.pinned),
      connections: asArray(investigation.connections),
    },

    story: {
      flags: asRecord(story.flags) ?? {},
      completedScenes: asStringArray(story.completedScenes),
      ...(scene
        ? {
            scene: {
              sceneId: scene.sceneId,
              cursor: scene.cursor,
              ...(scene.waitingFor === 'choice' ? { waitingFor: 'choice' as const } : {}),
              ...(typeof scene.choiceId === 'string' ? { choiceId: scene.choiceId } : {}),
            },
          }
        : {}),
    },

    mailbox: {
      receivedThreads: asStringArray(mailbox.receivedThreads),
    },

    navigation: {
      mode,
      ...(typeof navigation.phoneAppId === 'string' ? { phoneAppId: navigation.phoneAppId } : {}),
      ...(typeof navigation.phoneRoute === 'string' ? { phoneRoute: navigation.phoneRoute } : {}),
    },

    appliedEffects: asStringArray(raw.appliedEffects),
    commandSeq: typeof raw.commandSeq === 'number' ? raw.commandSeq : 0,
  }
}

const MIGRATIONS: Readonly<Record<number, MigrationStep>> = {
  1: migrateV1ToV2,
}

/**
 * Migrates an unknown record to the current SaveGame schema.
 *
 * @throws SaveMigrationError when the format is invalid, newer than the engine,
 * or a migration step is missing.
 */
export function migrateSave(value: unknown): SaveGame {
  let raw = asRecord(value)
  if (!raw) {
    throw new SaveMigrationError('invalid-save', 'Save record is not an object')
  }

  const version = raw.saveSchemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new SaveMigrationError('invalid-save', 'Save record has no valid saveSchemaVersion')
  }

  if (version > CURRENT_SAVE_SCHEMA) {
    throw new SaveMigrationError(
      'newer-version',
      `Save schema v${version} is newer than this engine (v${CURRENT_SAVE_SCHEMA})`,
    )
  }

  let currentVersion = version
  while (currentVersion < CURRENT_SAVE_SCHEMA) {
    const step = MIGRATIONS[currentVersion]
    if (!step) {
      throw new SaveMigrationError(
        'missing-migration',
        `No migration from save schema v${currentVersion} to v${currentVersion + 1}`,
      )
    }

    raw = step(raw)
    const nextVersion = raw.saveSchemaVersion
    if (typeof nextVersion !== 'number' || nextVersion <= currentVersion) {
      throw new SaveMigrationError(
        'missing-migration',
        `Migration from v${currentVersion} did not advance saveSchemaVersion`,
      )
    }
    currentVersion = nextVersion
  }

  if (currentVersion !== CURRENT_SAVE_SCHEMA) {
    throw new SaveMigrationError(
      'unsupported-version',
      `Save schema v${currentVersion} is not supported`,
    )
  }

  try {
    return parseSaveGame(raw)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'unknown error'
    throw new SaveMigrationError('invalid-migrated-save', `Invalid save after migration: ${detail}`)
  }
}
