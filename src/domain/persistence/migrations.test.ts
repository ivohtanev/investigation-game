import { describe, expect, it } from 'vitest'
import { migrateSave, SaveMigrationError } from './migrations'
import { saveGameSchema } from './schema'

const createdAt = '2026-01-01T10:00:00.000Z'
const updatedAt = '2026-01-02T10:00:00.000Z'

const v1Save = {
  saveSchemaVersion: 1,
  engineVersion: '0.1.0',
  contentSchemaVersion: 1,
  caseId: 'demo',
  caseVersion: '0.1.0',
  createdAt,
  updatedAt,
  story: {
    flags: { 'admin-accessed': true },
    completedScenes: ['intro'],
    scene: { sceneId: 'cutscene', cursor: 2, waitingFor: 'choice', choiceId: 'choice-a' },
    objectives: { 'find-body': 'done' },
  },
  investigation: {
    evidenceIds: ['ev-photo'],
    pinned: [{ evidenceId: 'ev-photo', x: 12, y: 34 }],
    connections: [{ id: 'ev-photo->ev-log', from: 'ev-photo', to: 'ev-log' }],
    deductions: { 'who-did-it': 'solved' },
  },
  reading: {
    documents: ['doc-report'],
    emails: ['thread-witness/msg-1'],
    pages: ['web-records'],
  },
  mailbox: {
    receivedThreads: ['thread-witness'],
  },
  phone: {
    unlockedApps: ['email'],
    unlockedUrls: ['https://records.example'],
    notificationsRead: ['n-1'],
  },
  navigation: {
    mode: 'phone',
    phoneAppId: 'email',
    phoneRoute: 'inbox',
  },
  appliedEffects: ['revealDocument:doc-hidden'],
  commandSeq: 7,
}

describe('save migrations', () => {
  it('migrates a v1 save to v2 and drops removed concepts', () => {
    const save = migrateSave(v1Save)

    expect(save.saveSchemaVersion).toBe(2)
    expect(save.contentSchemaVersion).toBe(2)
    expect(save.engineVersion).toBe('0.1.0')
    expect(save.story.flags).toEqual({ 'admin-accessed': true })
    expect(save.story.completedScenes).toEqual(['intro'])
    expect(save.story.scene).toEqual({
      sceneId: 'cutscene',
      cursor: 2,
      waitingFor: 'choice',
      choiceId: 'choice-a',
    })
    expect(save.investigation.evidenceIds).toEqual(['ev-photo'])
    expect(save.investigation.pinned).toEqual([{ evidenceId: 'ev-photo', x: 12, y: 34 }])
    expect(save.reading.documents).toEqual(['doc-report'])
    expect(save.reading.emails).toEqual(['thread-witness/msg-1'])
    expect(save.reading.audio).toEqual([])
    expect(save.browser.visitedUrls).toEqual([])
    expect(save.mailbox.receivedThreads).toEqual(['thread-witness'])
    expect(save.gates).toEqual({ solved: [], attempts: [] })
    expect(save.solution).toEqual({ solved: false, attempts: [] })
    expect(save.revealed).toEqual({ documents: [], threads: [] })
    expect(save.appliedEffects).toEqual(['revealDocument:doc-hidden'])
    expect(save.commandSeq).toBe(7)
    expect(save.navigation).toEqual({ mode: 'phone', phoneAppId: 'email', phoneRoute: 'inbox' })
  })

  it('accepts a current v2 save without changes', () => {
    const current = saveGameSchema.parse(migrateSave(v1Save))
    const again = migrateSave(current)

    expect(again).toEqual(current)
  })

  it('rejects a save written by a newer engine', () => {
    expect(() => migrateSave({ ...v1Save, saveSchemaVersion: 99 })).toThrow(SaveMigrationError)

    try {
      migrateSave({ ...v1Save, saveSchemaVersion: 99 })
    } catch (error) {
      expect(error).toBeInstanceOf(SaveMigrationError)
      expect((error as SaveMigrationError).code).toBe('newer-version')
    }
  })

  it('rejects records without a valid version', () => {
    expect(() => migrateSave({})).toThrow(/saveSchemaVersion/)
    expect(() => migrateSave({ ...v1Save, saveSchemaVersion: 0 })).toThrow(/saveSchemaVersion/)
    expect(() => migrateSave(null)).toThrow(/not an object/)
  })

  it('rejects a v1 save that is invalid after migration', () => {
    const { caseVersion: _caseVersion, ...broken } = v1Save

    try {
      migrateSave(broken)
      throw new Error('Expected migration to fail')
    } catch (error) {
      expect(error).toBeInstanceOf(SaveMigrationError)
      expect((error as SaveMigrationError).code).toBe('invalid-migrated-save')
    }
  })

  it('rejects unknown fields in a current save', () => {
    const current = migrateSave(v1Save)

    expect(() => migrateSave({ ...current, legacyField: true })).toThrow(SaveMigrationError)
  })
})
