/**
 * Домейн типове на Game State (v2 Discovery-First).
 *
 * Правило: команда → факт → ефект. Виж ARCHITECTURE §6.5.
 * Тук живеят само типовете; логиката е в processor.ts.
 */

export type CommandSource =
  'player' | 'system' | `story:${string}` | `discovery:${string}` | `investigation:${string}`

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

export type BrowserBookmark = {
  url: string
  label: string
  siteName?: string
}

export type GateAttempt = {
  gateId: string
  username?: string
  seq: number
  ok: boolean
}

export type SolutionAttempt = {
  solutionId: string
  answers: Record<string, string>
  seq: number
  accepted: boolean
}

/**
 * Payload-ът на командата. `source` се добавя отделно, за да не се повтаря във всеки вариант.
 */
export type GameCommandPayload =
  // player intents (наблюдателни — inert)
  | { type: 'START_CASE'; caseId: string }
  | { type: 'READ_DOCUMENT'; documentId: string }
  | { type: 'OPEN_EMAIL'; threadId: string; messageId: string }
  | { type: 'OPEN_URL'; url: string; pageId?: string }
  | { type: 'BOOKMARK_URL'; url: string; label?: string; siteName?: string }
  | { type: 'PLAY_AUDIO'; audioId: string }
  | { type: 'RECORD_APP_OPEN'; appId: string }
  // player intents (активни проверки и свободна дъска)
  | { type: 'SUBMIT_GATE'; gateId: string; username?: string; secret: string }
  | { type: 'SUBMIT_SOLUTION'; solutionId: string; answers: Record<string, string> }
  | { type: 'PIN_EVIDENCE'; evidenceId: string; x: number; y: number }
  | { type: 'CONNECT_EVIDENCE'; from: string; to: string; relationId?: string }
  | { type: 'REMOVE_CONNECTION'; connectionId: string }
  // story/presentation (intro, outro, cutscene)
  | { type: 'START_SCENE'; sceneId: string }
  | { type: 'ADVANCE_SCENE' }
  | { type: 'SKIP_SCENE' }
  | { type: 'CHOOSE_OPTION'; choiceId: string }
  // system effects
  | { type: 'REVEAL_DOCUMENT'; documentId: string }
  | { type: 'REVEAL_THREAD'; threadId: string }
  | { type: 'ADD_EMAIL'; threadId: string }
  | { type: 'ADD_EVIDENCE'; evidenceId: string; origin?: string }
  | { type: 'SET_FLAG'; flag: string; value?: unknown }

export type GameCommand = GameCommandPayload & { source?: CommandSource }

export type GameFact =
  | { type: 'CASE_STARTED'; caseId: string }
  | { type: 'DOCUMENT_READ'; documentId: string }
  | { type: 'EMAIL_READ'; threadId: string; messageId: string }
  | { type: 'URL_OPENED'; url: string; pageId?: string }
  | { type: 'BOOKMARK_ADDED'; url: string }
  | { type: 'AUDIO_PLAYED'; audioId: string }
  | { type: 'APP_OPENED'; appId: string }
  | { type: 'GATE_SOLVED'; gateId: string }
  | { type: 'GATE_REJECTED'; gateId: string }
  | { type: 'SOLUTION_ACCEPTED'; solutionId: string }
  | { type: 'SOLUTION_REJECTED'; solutionId: string }
  | { type: 'EVIDENCE_ADDED'; evidenceId: string }
  | { type: 'EVIDENCE_PINNED'; evidenceId: string }
  | { type: 'CONNECTION_ADDED'; connectionId: string; from: string; to: string }
  | { type: 'CONNECTION_REMOVED'; connectionId: string }
  | { type: 'DOCUMENT_REVEALED'; documentId: string }
  | { type: 'THREAD_REVEALED'; threadId: string }
  | { type: 'EMAIL_ADDED'; threadId: string }
  | { type: 'SCENE_STARTED'; sceneId: string }
  | { type: 'SCENE_ADVANCED'; sceneId: string; cursor: number }
  | { type: 'SCENE_SKIPPED'; sceneId: string }
  | { type: 'CHOICE_MADE'; sceneId: string; choiceId: string }
  | { type: 'SCENE_FINISHED'; sceneId: string }
  | { type: 'FLAG_SET'; flag: string; value?: unknown }

/** Наблюдателни факти, които не могат да отключват прогрес (ARCHITECTURE §6.1, §6.5). */
export const INERT_READING_FACTS = [
  'DOCUMENT_READ',
  'EMAIL_READ',
  'URL_OPENED',
  'AUDIO_PLAYED',
] as const satisfies readonly GameFact['type'][]

/**
 * Декларативно намерение от Discovery/Scene/Investigation.
 * EffectExecutor го превръща в команда или в navigation intent (виж processor.ts).
 */
export type Effect =
  | { type: 'revealDocument'; documentId: string }
  | { type: 'revealThread'; threadId: string }
  | { type: 'addEmail'; threadId: string }
  | { type: 'addEvidence'; evidenceId: string }
  | { type: 'setFlag'; flag: string; value?: unknown }
  | { type: 'startScene'; sceneId: string }
  | { type: 'openApp'; appId: string; route?: string } // navigation intent
  | { type: 'navigate'; to: string } // navigation intent

/**
 * Персистентното игрово състояние.
 *
 * `navigation` умишлено не е тук: то е session state и се пази отделно в save-а
 * (виж ARCHITECTURE §6.3 и §13.2).
 */
export type GameState = {
  caseId: string | null

  story: {
    flags: Record<string, unknown>
    completedScenes: string[]
    scene?: SceneCursor
  }

  gates: {
    solved: string[]
    attempts: GateAttempt[]
  }

  solution: {
    attempts: SolutionAttempt[]
  }

  revealed: {
    documents: string[]
    threads: string[]
  }

  investigation: {
    evidenceIds: string[]
    pinned: PinnedEvidence[]
    connections: Connection[]
  }

  reading: {
    documents: string[]
    emails: string[] // emailKey(threadId, messageId)
    audio: string[]
  }

  browser: {
    visitedUrls: string[]
    bookmarks: BrowserBookmark[]
    currentUrl?: string
  }

  mailbox: {
    receivedThreads: string[]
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
    },
    gates: {
      solved: [],
      attempts: [],
    },
    solution: {
      attempts: [],
    },
    revealed: {
      documents: [],
      threads: [],
    },
    investigation: {
      evidenceIds: [],
      pinned: [],
      connections: [],
    },
    reading: {
      documents: [],
      emails: [],
      audio: [],
    },
    browser: {
      visitedUrls: [],
      bookmarks: [],
    },
    mailbox: {
      receivedThreads: [],
    },
    appliedEffects: [],
    commandSeq: 0,
  }
}
