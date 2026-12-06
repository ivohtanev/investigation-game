/**
 * Домейн типове на Game State.
 *
 * Правило: команда → факт → ефект. Виж ARCHITECTURE §6.5.
 * Тук живеят само типовете; логиката е в processor.ts.
 */

export type CommandSource = 'player' | 'system' | `story:${string}` | `investigation:${string}`

export type ObjectiveStatus = 'active' | 'done' | 'failed'

export type SceneCursor = {
  sceneId: string
  cursor: number
  waitingFor?: 'advance' | 'choice'
  choiceId?: string
}

export type Connection = {
  id: string
  from: string
  to: string
  relationId?: string
}

export type PinnedEvidence = {
  evidenceId: string
  x: number
  y: number
}

export type Notification = {
  title: string
  body: string
  deepLink?: string
}

/**
 * Payload-ът на командата. `source` се добавя отделно, за да не се повтаря във всеки вариант.
 */
export type GameCommandPayload =
  // player intents
  | { type: 'START_CASE'; caseId: string }
  | { type: 'READ_DOCUMENT'; documentId: string }
  | { type: 'OPEN_EMAIL'; threadId: string; messageId: string }
  | { type: 'VISIT_PAGE'; pageId: string }
  | { type: 'ADD_EVIDENCE'; evidenceId: string; origin?: string }
  | { type: 'PIN_EVIDENCE'; evidenceId: string; x: number; y: number }
  | { type: 'CONNECT_EVIDENCE'; from: string; to: string; relationId?: string }
  | { type: 'REMOVE_CONNECTION'; connectionId: string }
  // story/presentation
  | { type: 'START_SCENE'; sceneId: string }
  | { type: 'ADVANCE_SCENE' }
  | { type: 'SKIP_SCENE' }
  | { type: 'CHOOSE_OPTION'; choiceId: string }
  // system effects
  | { type: 'COMPLETE_OBJECTIVE'; objectiveId: string }
  | { type: 'START_OBJECTIVE'; objectiveId: string }
  | { type: 'SET_FLAG'; flag: string; value?: unknown }
  | { type: 'UNLOCK_APP'; appId: string }
  | { type: 'UNLOCK_URL'; url: string }
  | { type: 'ADD_EMAIL'; threadId: string }
  | { type: 'NOTIFY'; title: string; body: string; deepLink?: string }
  | { type: 'RECORD_APP_OPEN'; appId: string }

export type GameCommand = GameCommandPayload & { source?: CommandSource }

export type GameFact =
  | { type: 'CASE_STARTED'; caseId: string }
  | { type: 'DOCUMENT_READ'; documentId: string }
  | { type: 'EMAIL_READ'; threadId: string; messageId: string }
  | { type: 'EMAIL_ADDED'; threadId: string }
  | { type: 'PAGE_VISITED'; pageId: string }
  | { type: 'EVIDENCE_ADDED'; evidenceId: string }
  | { type: 'EVIDENCE_PINNED'; evidenceId: string }
  | { type: 'CONNECTION_ADDED'; connectionId: string; from: string; to: string }
  | { type: 'CONNECTION_REMOVED'; connectionId: string }
  | { type: 'DEDUCTION_SOLVED'; deductionId: string }
  | { type: 'OBJECTIVE_STARTED'; objectiveId: string }
  | { type: 'OBJECTIVE_COMPLETED'; objectiveId: string }
  | { type: 'SCENE_STARTED'; sceneId: string }
  | { type: 'SCENE_ADVANCED'; sceneId: string; cursor: number }
  | { type: 'SCENE_SKIPPED'; sceneId: string }
  | { type: 'CHOICE_MADE'; sceneId: string; choiceId: string }
  | { type: 'SCENE_FINISHED'; sceneId: string }
  | { type: 'APP_UNLOCKED'; appId: string }
  | { type: 'APP_OPENED'; appId: string }
  | { type: 'URL_UNLOCKED'; url: string }
  | { type: 'FLAG_SET'; flag: string; value?: unknown }

/**
 * Декларативно намерение от Story/Investigation.
 * EffectExecutor го превръща в команда или в navigation intent (виж processor.ts).
 */
export type Effect =
  | { type: 'addEvidence'; evidenceId: string }
  | { type: 'startObjective'; objectiveId: string }
  | { type: 'completeObjective'; objectiveId: string }
  | { type: 'setFlag'; flag: string; value?: unknown }
  | { type: 'startScene'; sceneId: string }
  | { type: 'notify'; title: string; body: string; deepLink?: string }
  | { type: 'unlockApp'; appId: string }
  | { type: 'unlockUrl'; url: string }
  | { type: 'addEmail'; threadId: string }
  | { type: 'openApp'; appId: string; route?: string } // navigation intent
  | { type: 'navigate'; to: string } // navigation intent

/**
 * Персистентното игрово състояние.
 *
 * `navigation` умишлено не е тук: то е session state и се пази отделно в save-а
 * (виж ARCHITECTURE §6.3 и §13.3).
 */
export type GameState = {
  caseId: string | null

  story: {
    flags: Record<string, unknown>
    completedScenes: string[]
    scene?: SceneCursor
    objectives: Record<string, ObjectiveStatus>
  }

  investigation: {
    evidenceIds: string[]
    pinned: PinnedEvidence[]
    connections: Connection[]
    deductions: Record<string, 'solved'>
  }

  reading: {
    documents: string[]
    emails: string[] // emailKey(threadId, messageId)
    pages: string[]
  }

  mailbox: {
    receivedThreads: string[]
  }

  phone: {
    unlockedApps: string[]
    unlockedUrls: string[]
    notificationsRead: string[]
  }

  appliedEffects: string[] // idempotency ключове (M5)
  commandSeq: number // последна обработена команда (debug/replay)
}

export function createInitialGameState(caseId: string | null = null): GameState {
  return {
    caseId,
    story: {
      flags: {},
      completedScenes: [],
      objectives: {},
    },
    investigation: {
      evidenceIds: [],
      pinned: [],
      connections: [],
      deductions: {},
    },
    reading: {
      documents: [],
      emails: [],
      pages: [],
    },
    mailbox: {
      receivedThreads: [],
    },
    phone: {
      unlockedApps: [],
      unlockedUrls: [],
      notificationsRead: [],
    },
    appliedEffects: [],
    commandSeq: 0,
  }
}
