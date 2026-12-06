import { assertNever } from '@/lib/assert'
import { createEventLog, type EventLog } from '@/lib/eventLog'
import { connectionKey, emailKey } from '@/lib/ids'
import type { NavigationEffectType } from './terminology'
import {
  createInitialGameState,
  type CommandSource,
  type Connection,
  type Effect,
  type GameCommand,
  type GameFact,
  type GameState,
  type Notification,
} from './types'

/**
 * Command processor.
 *
 * `applyCommand` е чиста функция: state + команда → нов state + факти.
 * `GameEngine.dispatch` добавя правилата (story/investigation) и обработва
 * върнатите ефекти като нови команди, докато веригата не се стабилизира.
 */

export type CommandResult = {
  state: GameState
  facts: GameFact[]
  notifications: Notification[]
}

export type NavigationIntent =
  { type: 'openApp'; appId: string; route?: string } | { type: 'navigate'; to: string }

export type DispatchResult = {
  state: GameState
  facts: GameFact[]
  notifications: Notification[]
  navigationIntents: NavigationIntent[]
}

export type GameRule = {
  id: string
  /** По подразбиране `story:<id>`; investigation правилата подават `investigation:<id>`. */
  source?: CommandSource
  on: GameFact['type'] | '*'
  when?: (fact: GameFact, state: GameState) => boolean
  effects: (fact: GameFact, state: GameState) => readonly Effect[]
}

export type GameEngineOptions = {
  rules?: readonly GameRule[]
  logCapacity?: number
}

const MAX_DISPATCH_STEPS = 1000

function nextSeq(state: GameState): number {
  return state.commandSeq + 1
}

function noChange(state: GameState, notifications: Notification[] = []): CommandResult {
  return {
    state: { ...state, commandSeq: nextSeq(state) },
    facts: [],
    notifications,
  }
}

function change(
  state: GameState,
  patch: Partial<GameState>,
  facts: GameFact[],
  notifications: Notification[] = [],
): CommandResult {
  return {
    state: { ...state, ...patch, commandSeq: nextSeq(state) },
    facts,
    notifications,
  }
}

function factsOnly(state: GameState, facts: GameFact[]): CommandResult {
  return {
    state: { ...state, commandSeq: nextSeq(state) },
    facts,
    notifications: [],
  }
}

/**
 * Валидира и прилага една команда върху state.
 *
 * M0 не разполага със заредено съдържание, затова валидацията е само срещу
 * наличното state (напр. PIN_EVIDENCE изисква уликата да е добавена).
 * Content-aware валидацията идва заедно със Story/Content System.
 */
export function applyCommand(state: GameState, command: GameCommand): CommandResult {
  switch (command.type) {
    case 'START_CASE': {
      if (state.caseId === command.caseId) {
        return noChange(state)
      }
      return {
        state: { ...createInitialGameState(command.caseId), commandSeq: nextSeq(state) },
        facts: [{ type: 'CASE_STARTED', caseId: command.caseId }],
        notifications: [],
      }
    }

    case 'READ_DOCUMENT': {
      if (state.reading.documents.includes(command.documentId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          reading: {
            ...state.reading,
            documents: [...state.reading.documents, command.documentId],
          },
        },
        [{ type: 'DOCUMENT_READ', documentId: command.documentId }],
      )
    }

    case 'OPEN_EMAIL': {
      const key = emailKey(command.threadId, command.messageId)
      if (state.reading.emails.includes(key)) {
        return noChange(state)
      }
      return change(
        state,
        { reading: { ...state.reading, emails: [...state.reading.emails, key] } },
        [{ type: 'EMAIL_READ', threadId: command.threadId, messageId: command.messageId }],
      )
    }

    case 'VISIT_PAGE': {
      if (state.reading.pages.includes(command.pageId)) {
        return noChange(state)
      }
      return change(
        state,
        { reading: { ...state.reading, pages: [...state.reading.pages, command.pageId] } },
        [{ type: 'PAGE_VISITED', pageId: command.pageId }],
      )
    }

    case 'ADD_EVIDENCE': {
      if (state.investigation.evidenceIds.includes(command.evidenceId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          investigation: {
            ...state.investigation,
            evidenceIds: [...state.investigation.evidenceIds, command.evidenceId],
          },
        },
        [{ type: 'EVIDENCE_ADDED', evidenceId: command.evidenceId }],
      )
    }

    case 'PIN_EVIDENCE': {
      if (!state.investigation.evidenceIds.includes(command.evidenceId)) {
        return noChange(state)
      }
      const existing = state.investigation.pinned.find(
        (pin) => pin.evidenceId === command.evidenceId,
      )
      if (existing && existing.x === command.x && existing.y === command.y) {
        return noChange(state)
      }
      const pinned = state.investigation.pinned.filter(
        (pin) => pin.evidenceId !== command.evidenceId,
      )
      pinned.push({ evidenceId: command.evidenceId, x: command.x, y: command.y })
      return change(state, { investigation: { ...state.investigation, pinned } }, [
        { type: 'EVIDENCE_PINNED', evidenceId: command.evidenceId },
      ])
    }

    case 'CONNECT_EVIDENCE': {
      if (command.from === command.to) {
        return noChange(state)
      }
      if (
        !state.investigation.evidenceIds.includes(command.from) ||
        !state.investigation.evidenceIds.includes(command.to)
      ) {
        return noChange(state)
      }
      const id = connectionKey(command.from, command.to, command.relationId)
      if (state.investigation.connections.some((connection) => connection.id === id)) {
        return noChange(state)
      }
      const connection: Connection = {
        id,
        from: command.from,
        to: command.to,
        ...(command.relationId ? { relationId: command.relationId } : {}),
      }
      return change(
        state,
        {
          investigation: {
            ...state.investigation,
            connections: [...state.investigation.connections, connection],
          },
        },
        [{ type: 'CONNECTION_ADDED', connectionId: id, from: command.from, to: command.to }],
      )
    }

    case 'REMOVE_CONNECTION': {
      const exists = state.investigation.connections.some(
        (connection) => connection.id === command.connectionId,
      )
      if (!exists) {
        return noChange(state)
      }
      return change(
        state,
        {
          investigation: {
            ...state.investigation,
            connections: state.investigation.connections.filter(
              (connection) => connection.id !== command.connectionId,
            ),
          },
        },
        [{ type: 'CONNECTION_REMOVED', connectionId: command.connectionId }],
      )
    }

    case 'START_SCENE': {
      if (state.story.scene?.sceneId === command.sceneId) {
        return noChange(state)
      }
      return change(
        state,
        {
          story: {
            ...state.story,
            scene: { sceneId: command.sceneId, cursor: 0, waitingFor: 'advance' },
          },
        },
        [{ type: 'SCENE_STARTED', sceneId: command.sceneId }],
      )
    }

    case 'ADVANCE_SCENE': {
      const scene = state.story.scene
      if (!scene) {
        return noChange(state)
      }
      const cursor = scene.cursor + 1
      return change(
        state,
        {
          story: {
            ...state.story,
            scene: { ...scene, cursor, waitingFor: 'advance', choiceId: undefined },
          },
        },
        [{ type: 'SCENE_ADVANCED', sceneId: scene.sceneId, cursor }],
      )
    }

    case 'SKIP_SCENE': {
      const scene = state.story.scene
      if (!scene) {
        return noChange(state)
      }
      const completedScenes = state.story.completedScenes.includes(scene.sceneId)
        ? state.story.completedScenes
        : [...state.story.completedScenes, scene.sceneId]
      return change(state, { story: { ...state.story, scene: undefined, completedScenes } }, [
        { type: 'SCENE_SKIPPED', sceneId: scene.sceneId },
      ])
    }

    case 'CHOOSE_OPTION': {
      const scene = state.story.scene
      if (!scene) {
        return noChange(state)
      }
      return change(
        state,
        {
          story: {
            ...state.story,
            scene: { ...scene, choiceId: command.choiceId, waitingFor: 'advance' },
          },
        },
        [{ type: 'CHOICE_MADE', sceneId: scene.sceneId, choiceId: command.choiceId }],
      )
    }

    case 'START_OBJECTIVE': {
      const current = state.story.objectives[command.objectiveId]
      if (current === 'active' || current === 'done') {
        return noChange(state)
      }
      return change(
        state,
        {
          story: {
            ...state.story,
            objectives: { ...state.story.objectives, [command.objectiveId]: 'active' },
          },
        },
        [{ type: 'OBJECTIVE_STARTED', objectiveId: command.objectiveId }],
      )
    }

    case 'COMPLETE_OBJECTIVE': {
      if (state.story.objectives[command.objectiveId] === 'done') {
        return noChange(state)
      }
      return change(
        state,
        {
          story: {
            ...state.story,
            objectives: { ...state.story.objectives, [command.objectiveId]: 'done' },
          },
        },
        [{ type: 'OBJECTIVE_COMPLETED', objectiveId: command.objectiveId }],
      )
    }

    case 'SET_FLAG': {
      const hasFlag = Object.prototype.hasOwnProperty.call(state.story.flags, command.flag)
      if (hasFlag && Object.is(state.story.flags[command.flag], command.value)) {
        return noChange(state)
      }
      return change(
        state,
        {
          story: {
            ...state.story,
            flags: { ...state.story.flags, [command.flag]: command.value },
          },
        },
        [{ type: 'FLAG_SET', flag: command.flag, value: command.value }],
      )
    }

    case 'UNLOCK_APP': {
      if (state.phone.unlockedApps.includes(command.appId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          phone: {
            ...state.phone,
            unlockedApps: [...state.phone.unlockedApps, command.appId],
          },
        },
        [{ type: 'APP_UNLOCKED', appId: command.appId }],
      )
    }

    case 'UNLOCK_URL': {
      if (state.phone.unlockedUrls.includes(command.url)) {
        return noChange(state)
      }
      return change(
        state,
        {
          phone: {
            ...state.phone,
            unlockedUrls: [...state.phone.unlockedUrls, command.url],
          },
        },
        [{ type: 'URL_UNLOCKED', url: command.url }],
      )
    }

    case 'ADD_EMAIL': {
      if (state.mailbox.receivedThreads.includes(command.threadId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          mailbox: {
            ...state.mailbox,
            receivedThreads: [...state.mailbox.receivedThreads, command.threadId],
          },
        },
        [{ type: 'EMAIL_ADDED', threadId: command.threadId }],
      )
    }

    case 'NOTIFY': {
      return noChange(state, [
        { title: command.title, body: command.body, deepLink: command.deepLink },
      ])
    }

    case 'RECORD_APP_OPEN': {
      return factsOnly(state, [{ type: 'APP_OPENED', appId: command.appId }])
    }

    default:
      return assertNever(command)
  }
}

export function isNavigationEffect(
  effect: Effect,
): effect is Extract<Effect, { type: NavigationEffectType }> {
  return effect.type === 'openApp' || effect.type === 'navigate'
}

/**
 * EffectExecutor: превръща декларативен ефект в команда.
 * Navigation intents връщат `null` — те се изпълняват от NavigationController, не от Game State.
 */
export function effectToCommand(
  effect: Effect,
  source: CommandSource = 'system',
): GameCommand | null {
  switch (effect.type) {
    case 'addEvidence':
      return { type: 'ADD_EVIDENCE', evidenceId: effect.evidenceId, source }
    case 'startObjective':
      return { type: 'START_OBJECTIVE', objectiveId: effect.objectiveId, source }
    case 'completeObjective':
      return { type: 'COMPLETE_OBJECTIVE', objectiveId: effect.objectiveId, source }
    case 'setFlag':
      return { type: 'SET_FLAG', flag: effect.flag, value: effect.value, source }
    case 'startScene':
      return { type: 'START_SCENE', sceneId: effect.sceneId, source }
    case 'notify':
      return {
        type: 'NOTIFY',
        title: effect.title,
        body: effect.body,
        deepLink: effect.deepLink,
        source,
      }
    case 'unlockApp':
      return { type: 'UNLOCK_APP', appId: effect.appId, source }
    case 'unlockUrl':
      return { type: 'UNLOCK_URL', url: effect.url, source }
    case 'addEmail':
      return { type: 'ADD_EMAIL', threadId: effect.threadId, source }
    case 'openApp':
    case 'navigate':
      return null
    default:
      return assertNever(effect)
  }
}

/**
 * Минималният dispatch loop.
 *
 * 1. Прилага команда → state + факти.
 * 2. Всеки факт минава през правилата; те връщат ефекти.
 * 3. Ефектите се превръщат в команди и се обработват, докато опашката се изпразни.
 *
 * Guard-ът срещу безкрайни цикли е част от foundation-а, не debug екстра.
 */
export class GameEngine {
  private state: GameState
  private rules: readonly GameRule[]
  private readonly log: EventLog<GameFact>

  constructor(initialState: GameState = createInitialGameState(), options: GameEngineOptions = {}) {
    this.state = initialState
    this.rules = options.rules ?? []
    this.log = createEventLog(options.logCapacity ?? 500)
  }

  getState(): GameState {
    return this.state
  }

  getFactLog(): readonly GameFact[] {
    return this.log.entries()
  }

  setRules(rules: readonly GameRule[]): void {
    this.rules = rules
  }

  reset(caseId: string | null = null): void {
    this.state = createInitialGameState(caseId)
    this.log.clear()
  }

  dispatch(command: GameCommand): DispatchResult {
    const facts: GameFact[] = []
    const notifications: Notification[] = []
    const navigationIntents: NavigationIntent[] = []
    const queue: GameCommand[] = [command]
    let steps = 0

    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) {
        break
      }

      steps += 1
      if (steps > MAX_DISPATCH_STEPS) {
        throw new Error(
          `GameEngine: exceeded ${MAX_DISPATCH_STEPS} dispatch steps (possible rule cycle)`,
        )
      }

      const result = applyCommand(this.state, current)
      this.state = result.state
      notifications.push(...result.notifications)

      for (const fact of result.facts) {
        facts.push(fact)
        this.log.push(fact)

        for (const rule of this.rules) {
          if (rule.on !== '*' && rule.on !== fact.type) {
            continue
          }
          if (rule.when && !rule.when(fact, this.state)) {
            continue
          }

          for (const effect of rule.effects(fact, this.state)) {
            if (isNavigationEffect(effect)) {
              navigationIntents.push(effect)
              continue
            }

            const next = effectToCommand(effect, rule.source ?? `story:${rule.id}`)
            if (next) {
              queue.push(next)
            }
          }
        }
      }
    }

    return { state: this.state, facts, notifications, navigationIntents }
  }
}
