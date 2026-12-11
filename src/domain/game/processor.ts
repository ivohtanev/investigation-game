import { assertNever } from '@/lib/assert'
import { nowIso } from '@/lib/clock'
import { createEventLog, type EventLog } from '@/lib/eventLog'
import { connectionKey, emailKey } from '@/lib/ids'
import { defaultEvidencePosition } from '@/domain/investigation/position'
import { normalizeWebUrl } from '@/domain/discovery/url'
import type { NavigationEffectType } from './terminology'
import {
  createInitialGameState,
  type BrowserBookmark,
  type CommandSource,
  type Connection,
  type Effect,
  type GameCommand,
  type GameFact,
  type GameState,
  type GateAttempt,
  type SolutionAttempt,
} from './types'

/**
 * Command processor (v2 Discovery-First).
 *
 * `applyCommand` е чиста функция: state + команда → нов state + факти.
 * `GameEngine.dispatch` добавя правилата (discovery/scene) и обработва
 * върнатите ефекти като нови команди, докато веригата не се стабилизира.
 */

export type GateValidationResult = {
  ok: boolean
  onSuccess?: readonly Effect[]
}

export type GateValidator = (
  gateId: string,
  username: string | undefined,
  secret: string,
) => GateValidationResult

export type SolutionValidationResult = {
  ok: boolean
  outroSceneId?: string
}

export type SolutionValidator = (
  solutionId: string,
  answers: Record<string, string>,
) => SolutionValidationResult

export type CommandResult = {
  state: GameState
  facts: GameFact[]
  pendingEffects?: readonly Effect[]
}

export type NavigationIntent =
  { type: 'openApp'; appId: string; route?: string } | { type: 'navigate'; to: string }

export type DispatchResult = {
  state: GameState
  facts: GameFact[]
  navigationIntents: NavigationIntent[]
}

export type GameRule = {
  id: string
  /** По подразбиране `story:<id>`; discovery правилата подават `discovery:<id>`. */
  source?: CommandSource
  on: GameFact['type'] | '*'
  when?: (fact: GameFact, state: GameState) => boolean
  effects: (fact: GameFact, state: GameState) => readonly Effect[]
}

export type GameEngineOptions = {
  rules?: readonly GameRule[]
  gateValidator?: GateValidator
  solutionValidator?: SolutionValidator
  logCapacity?: number
  /** Clock used for persisted attempt timestamps (ARCHITECTURE §6.1 rule 6). */
  clock?: () => string
}

const MAX_DISPATCH_STEPS = 1000

function nextSeq(state: GameState): number {
  return state.commandSeq + 1
}

function noChange(state: GameState): CommandResult {
  return {
    state: { ...state, commandSeq: nextSeq(state) },
    facts: [],
  }
}

function change(
  state: GameState,
  patch: Partial<GameState>,
  facts: GameFact[],
  pendingEffects?: readonly Effect[],
): CommandResult {
  return {
    state: { ...state, ...patch, commandSeq: nextSeq(state) },
    facts,
    pendingEffects,
  }
}

function factsOnly(state: GameState, facts: GameFact[]): CommandResult {
  return {
    state: { ...state, commandSeq: nextSeq(state) },
    facts,
  }
}

/**
 * Валидира и прилага една команда върху state.
 */
export function applyCommand(
  state: GameState,
  command: GameCommand,
  options?: {
    validateGate?: GateValidator
    validateSolution?: SolutionValidator
    now?: () => string
  },
): CommandResult {
  const now = options?.now ?? nowIso
  switch (command.type) {
    case 'START_CASE': {
      if (state.caseId === command.caseId) {
        return noChange(state)
      }
      return {
        state: { ...createInitialGameState(command.caseId), commandSeq: nextSeq(state) },
        facts: [{ type: 'CASE_STARTED', caseId: command.caseId }],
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

    case 'OPEN_URL': {
      const visited = state.browser.visitedUrls.includes(command.url)
      if (visited && state.browser.currentUrl === command.url) {
        return noChange(state)
      }
      return change(
        state,
        {
          browser: {
            ...state.browser,
            visitedUrls: visited
              ? state.browser.visitedUrls
              : [...state.browser.visitedUrls, command.url],
            currentUrl: command.url,
          },
        },
        [
          {
            type: 'URL_OPENED',
            url: command.url,
            ...(command.pageId ? { pageId: command.pageId } : {}),
          },
        ],
      )
    }

    case 'BOOKMARK_URL': {
      const key = normalizeWebUrl(command.url)
      if (!key) {
        return noChange(state)
      }

      const existingIndex = state.browser.bookmarks.findIndex(
        (bookmark) => normalizeWebUrl(bookmark.url) === key,
      )
      if (existingIndex === -1) {
        const bookmark: BrowserBookmark = {
          url: command.url,
          label: command.label?.trim() || command.url,
          ...(command.siteName ? { siteName: command.siteName } : {}),
        }
        return change(
          state,
          { browser: { ...state.browser, bookmarks: [...state.browser.bookmarks, bookmark] } },
          [{ type: 'BOOKMARK_ADDED', url: command.url }],
        )
      }

      const existing = state.browser.bookmarks[existingIndex]
      if (!existing) {
        return noChange(state)
      }

      const label = command.label?.trim() || existing.label
      const siteName = command.siteName ?? existing.siteName
      if (label === existing.label && siteName === existing.siteName) {
        return noChange(state)
      }

      const bookmarks = [...state.browser.bookmarks]
      bookmarks[existingIndex] = {
        url: existing.url,
        label,
        ...(siteName ? { siteName } : {}),
      }
      return change(state, { browser: { ...state.browser, bookmarks } }, [
        { type: 'BOOKMARK_ADDED', url: existing.url },
      ])
    }

    case 'PLAY_AUDIO': {
      if (state.reading.audio.includes(command.audioId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          reading: {
            ...state.reading,
            audio: [...state.reading.audio, command.audioId],
          },
        },
        [{ type: 'AUDIO_PLAYED', audioId: command.audioId }],
      )
    }

    case 'SUBMIT_GATE': {
      if (state.gates.solved.includes(command.gateId)) {
        return noChange(state)
      }

      const validation = options?.validateGate
        ? options.validateGate(command.gateId, command.username, command.secret)
        : { ok: false }

      const attempt: GateAttempt = {
        gateId: command.gateId,
        ...(command.username ? { username: command.username } : {}),
        at: now(),
        ok: validation.ok,
      }

      const attempts = [...state.gates.attempts, attempt]

      if (!validation.ok) {
        return change(state, { gates: { ...state.gates, attempts } }, [
          { type: 'GATE_REJECTED', gateId: command.gateId },
        ])
      }

      return change(
        state,
        {
          gates: {
            solved: [...state.gates.solved, command.gateId],
            attempts,
          },
        },
        [{ type: 'GATE_SOLVED', gateId: command.gateId }],
        validation.onSuccess,
      )
    }

    case 'SUBMIT_SOLUTION': {
      if (
        state.solution.attempts.some(
          (attempt) => attempt.solutionId === command.solutionId && attempt.accepted,
        )
      ) {
        return noChange(state)
      }

      const validation = options?.validateSolution
        ? options.validateSolution(command.solutionId, command.answers)
        : { ok: false }

      const attempt: SolutionAttempt = {
        solutionId: command.solutionId,
        answers: { ...command.answers },
        at: now(),
        accepted: validation.ok,
      }
      const attempts = [...state.solution.attempts, attempt]

      if (!validation.ok) {
        return change(state, { solution: { attempts } }, [
          { type: 'SOLUTION_REJECTED', solutionId: command.solutionId },
        ])
      }

      return change(
        state,
        { solution: { attempts } },
        [{ type: 'SOLUTION_ACCEPTED', solutionId: command.solutionId }],
        validation.outroSceneId ? [{ type: 'startScene', sceneId: validation.outroSceneId }] : [],
      )
    }

    case 'REVEAL_DOCUMENT': {
      if (state.revealed.documents.includes(command.documentId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          revealed: {
            ...state.revealed,
            documents: [...state.revealed.documents, command.documentId],
          },
        },
        [{ type: 'DOCUMENT_REVEALED', documentId: command.documentId }],
      )
    }

    case 'REVEAL_THREAD': {
      if (state.revealed.threads.includes(command.threadId)) {
        return noChange(state)
      }
      return change(
        state,
        {
          revealed: {
            ...state.revealed,
            threads: [...state.revealed.threads, command.threadId],
          },
        },
        [{ type: 'THREAD_REVEALED', threadId: command.threadId }],
      )
    }

    case 'ADD_EVIDENCE': {
      const alreadyAdded = state.investigation.evidenceIds.includes(command.evidenceId)
      const existingPin = state.investigation.pinned.find(
        (pin) => pin.evidenceId === command.evidenceId,
      )
      if (alreadyAdded && existingPin) {
        return noChange(state)
      }

      const evidenceIds = alreadyAdded
        ? state.investigation.evidenceIds
        : [...state.investigation.evidenceIds, command.evidenceId]
      const pinned = existingPin
        ? state.investigation.pinned
        : [
            ...state.investigation.pinned,
            {
              evidenceId: command.evidenceId,
              ...defaultEvidencePosition(state.investigation.pinned.length),
            },
          ]
      const facts: GameFact[] = []
      if (!alreadyAdded) {
        facts.push({ type: 'EVIDENCE_ADDED', evidenceId: command.evidenceId })
      }
      if (!existingPin) {
        facts.push({ type: 'EVIDENCE_PINNED', evidenceId: command.evidenceId })
      }

      return change(
        state,
        { investigation: { ...state.investigation, evidenceIds, pinned } },
        facts,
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
 * Stable idempotency key for a declarative effect (ARCHITECTURE §6.1 rule 7).
 * Keys are persisted in `appliedEffects` so a reloaded save does not apply the
 * same one-shot effect twice.
 */
export function effectKey(effect: Effect): string {
  switch (effect.type) {
    case 'revealDocument':
      return `revealDocument:${effect.documentId}`
    case 'revealThread':
      return `revealThread:${effect.threadId}`
    case 'addEmail':
      return `addEmail:${effect.threadId}`
    case 'addEvidence':
      return `addEvidence:${effect.evidenceId}`
    case 'setFlag':
      return `setFlag:${effect.flag}:${stableValueKey(effect.value)}`
    case 'startScene':
      return `startScene:${effect.sceneId}`
    case 'openApp':
      return `openApp:${effect.appId}:${effect.route ?? ''}`
    case 'navigate':
      return `navigate:${effect.to}`
    default:
      return assertNever(effect)
  }
}

function stableValueKey(value: unknown): string {
  if (value === undefined) {
    return 'undefined'
  }
  if (value === null || typeof value !== 'object') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableValueKey).join(',')}]`
  }
  const record = value as Record<string, unknown>
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${key}:${stableValueKey(record[key])}`)
    .join(',')}}`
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
    case 'revealDocument':
      return { type: 'REVEAL_DOCUMENT', documentId: effect.documentId, source }
    case 'revealThread':
      return { type: 'REVEAL_THREAD', threadId: effect.threadId, source }
    case 'addEmail':
      return { type: 'ADD_EMAIL', threadId: effect.threadId, source }
    case 'addEvidence':
      return { type: 'ADD_EVIDENCE', evidenceId: effect.evidenceId, source }
    case 'setFlag':
      return { type: 'SET_FLAG', flag: effect.flag, value: effect.value, source }
    case 'startScene':
      return { type: 'START_SCENE', sceneId: effect.sceneId, source }
    case 'openApp':
    case 'navigate':
      return null
    default:
      return assertNever(effect)
  }
}

/**
 * Минималният dispatch loop.
 */
export class GameEngine {
  private state: GameState
  private rules: readonly GameRule[]
  private gateValidator?: GateValidator
  private solutionValidator?: SolutionValidator
  private readonly now: () => string
  private readonly log: EventLog<GameFact>

  constructor(initialState: GameState = createInitialGameState(), options: GameEngineOptions = {}) {
    this.state = initialState
    this.rules = options.rules ?? []
    this.gateValidator = options.gateValidator
    this.solutionValidator = options.solutionValidator
    this.now = options.clock ?? nowIso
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

  setGateValidator(validator?: GateValidator): void {
    this.gateValidator = validator
  }

  setSolutionValidator(validator?: SolutionValidator): void {
    this.solutionValidator = validator
  }

  reset(caseId: string | null = null): void {
    this.state = createInitialGameState(caseId)
    this.log.clear()
  }

  /**
   * Restores persisted state without emitting facts for work already done
   * (ARCHITECTURE §13.3). Callers must hydrate before installing rules.
   */
  hydrate(state: GameState): void {
    this.state = state
    this.log.clear()
  }

  /** Marks a one-shot effect as applied. Returns false when it was already applied. */
  private applyEffectOnce(effect: Effect): boolean {
    const key = effectKey(effect)
    if (this.state.appliedEffects.includes(key)) {
      return false
    }
    this.state = {
      ...this.state,
      appliedEffects: [...this.state.appliedEffects, key],
    }
    return true
  }

  dispatch(command: GameCommand): DispatchResult {
    const facts: GameFact[] = []
    const navigationIntents: NavigationIntent[] = []
    const queue: GameCommand[] = [command]
    let steps = 0

    const enqueueEffects = (effects: readonly Effect[], source: CommandSource) => {
      for (const effect of effects) {
        if (isNavigationEffect(effect)) {
          navigationIntents.push(effect)
          continue
        }

        if (!this.applyEffectOnce(effect)) {
          continue
        }

        const next = effectToCommand(effect, source)
        if (next) {
          queue.push(next)
        }
      }
    }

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

      const result = applyCommand(this.state, current, {
        validateGate: this.gateValidator,
        validateSolution: this.solutionValidator,
        now: this.now,
      })
      this.state = result.state

      if (result.pendingEffects && current.type === 'SUBMIT_GATE') {
        enqueueEffects(result.pendingEffects, `discovery:${current.gateId}`)
      }
      if (result.pendingEffects && current.type === 'SUBMIT_SOLUTION') {
        enqueueEffects(result.pendingEffects, `investigation:${current.solutionId}`)
      }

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

          enqueueEffects(rule.effects(fact, this.state), rule.source ?? `story:${rule.id}`)
        }
      }
    }

    return { state: this.state, facts, navigationIntents }
  }
}
