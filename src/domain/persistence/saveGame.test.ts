import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '@/domain/game/types'
import { buildSaveGame, saveToGameState } from './saveGame'

const createdAt = '2026-01-01T10:00:00.000Z'
const updatedAt = '2026-01-02T10:00:00.000Z'

const state: GameState = {
  ...createInitialGameState('demo'),
  reading: {
    documents: ['doc-report'],
    emails: ['thread-witness/msg-1'],
    audio: ['audio-call'],
  },
  browser: {
    visitedUrls: ['https://records.example'],
    bookmarks: [{ url: 'https://records.example', label: 'Архив' }],
    currentUrl: 'https://records.example',
  },
  gates: {
    solved: ['gate-admin'],
    attempts: [
      {
        gateId: 'gate-admin',
        username: 'wade',
        at: createdAt,
        ok: true,
      },
    ],
  },
  revealed: {
    documents: ['doc-hidden'],
    threads: ['thread-hidden'],
  },
  solution: {
    attempts: [
      {
        solutionId: 'solution-demo',
        answers: { 'q-shooter': 'vivian-marsh' },
        at: createdAt,
        accepted: true,
      },
    ],
  },
  investigation: {
    evidenceIds: ['ev-photo', 'ev-log'],
    pinned: [{ evidenceId: 'ev-photo', x: 12, y: 34 }],
    connections: [{ id: 'ev-photo->ev-log', from: 'ev-photo', to: 'ev-log' }],
  },
  story: {
    flags: { 'admin-accessed': true, count: 2 },
    completedScenes: ['intro'],
    scene: { sceneId: 'cutscene', cursor: 2, waitingFor: 'advance' },
  },
  mailbox: {
    receivedThreads: ['thread-witness'],
  },
  appliedEffects: ['revealDocument:doc-hidden'],
  commandSeq: 9,
}

describe('SaveGame mapping', () => {
  it('round-trips the persistent game state', () => {
    const save = buildSaveGame({
      state,
      caseVersion: '0.1.0',
      navigation: { mode: 'phone', phoneAppId: 'email', phoneRoute: 'inbox' },
      createdAt,
      updatedAt,
    })

    expect(save.caseId).toBe('demo')
    expect(save.createdAt).toBe(createdAt)
    expect(save.updatedAt).toBe(updatedAt)
    expect(save.solution.solved).toBe(true)
    expect(save.navigation).toEqual({ mode: 'phone', phoneAppId: 'email', phoneRoute: 'inbox' })
    expect(saveToGameState(save)).toEqual(state)
  })

  it('keeps the creation timestamp stable across saves', () => {
    const first = buildSaveGame({
      state,
      caseVersion: '0.1.0',
      navigation: { mode: 'desk' },
      createdAt,
      updatedAt,
    })
    const second = buildSaveGame({
      state,
      caseVersion: '0.1.0',
      navigation: { mode: 'desk' },
      createdAt: first.createdAt,
      updatedAt: '2026-01-03T10:00:00.000Z',
    })

    expect(second.createdAt).toBe(createdAt)
    expect(second.updatedAt).not.toBe(first.updatedAt)
  })

  it('refuses to save before a case is started', () => {
    expect(() =>
      buildSaveGame({
        state: createInitialGameState(),
        caseVersion: '0.1.0',
        navigation: { mode: 'desk' },
        createdAt,
        updatedAt,
      }),
    ).toThrow(/before a case is started/)
  })
})
