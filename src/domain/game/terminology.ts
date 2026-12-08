import type { Effect, GameCommand, GameFact } from './types'

/**
 * Runtime речници за guard test-а в ARCHITECTURE §6.5.
 *
 * Типовете изчезват по време на изпълнение, затова тези масиви/мапове са
 * единственият начин тестът да провери, че речникът не се е разпаднал.
 * Компилаторът пази пълнотата чрез `Record<...>` и проверките за `never` по-долу.
 */

type CommandType = GameCommand['type']
type FactType = GameFact['type']
type EffectType = Effect['type']

export const COMMAND_TYPES = [
  'START_CASE',
  'READ_DOCUMENT',
  'OPEN_EMAIL',
  'OPEN_URL',
  'BOOKMARK_URL',
  'PLAY_AUDIO',
  'RECORD_APP_OPEN',
  'SUBMIT_GATE',
  'SUBMIT_SOLUTION',
  'PIN_EVIDENCE',
  'CONNECT_EVIDENCE',
  'REMOVE_CONNECTION',
  'START_SCENE',
  'ADVANCE_SCENE',
  'SKIP_SCENE',
  'CHOOSE_OPTION',
  'REVEAL_DOCUMENT',
  'REVEAL_THREAD',
  'ADD_EMAIL',
  'ADD_EVIDENCE',
  'SET_FLAG',
] as const satisfies readonly CommandType[]

export const FACT_TYPES = [
  'CASE_STARTED',
  'DOCUMENT_READ',
  'EMAIL_READ',
  'URL_OPENED',
  'BOOKMARK_ADDED',
  'AUDIO_PLAYED',
  'APP_OPENED',
  'GATE_SOLVED',
  'GATE_REJECTED',
  'SOLUTION_ACCEPTED',
  'SOLUTION_REJECTED',
  'EVIDENCE_ADDED',
  'EVIDENCE_PINNED',
  'CONNECTION_ADDED',
  'CONNECTION_REMOVED',
  'DOCUMENT_REVEALED',
  'THREAD_REVEALED',
  'EMAIL_ADDED',
  'SCENE_STARTED',
  'SCENE_ADVANCED',
  'SCENE_SKIPPED',
  'CHOICE_MADE',
  'SCENE_FINISHED',
  'FLAG_SET',
] as const satisfies readonly FactType[]

export const EFFECT_TYPES = [
  'revealDocument',
  'revealThread',
  'addEmail',
  'addEvidence',
  'setFlag',
  'startScene',
  'openApp',
  'navigate',
] as const satisfies readonly EffectType[]

type MissingCommandType = Exclude<CommandType, (typeof COMMAND_TYPES)[number]>
type MissingFactType = Exclude<FactType, (typeof FACT_TYPES)[number]>
type MissingEffectType = Exclude<EffectType, (typeof EFFECT_TYPES)[number]>

/* Ако се добави нов тип и масивът не се обнови, тези константи стават `false` и tsc гърми. */
export const COMMAND_TYPES_EXHAUSTIVE: MissingCommandType extends never ? true : false = true
export const FACT_TYPES_EXHAUSTIVE: MissingFactType extends never ? true : false = true
export const EFFECT_TYPES_EXHAUSTIVE: MissingEffectType extends never ? true : false = true

/**
 * Всяка команда, която променя състоянието или проверява бариера, има дефиниран факт
 * (или двойка outcome факти при валидационните команди като `SUBMIT_GATE`).
 */
export const COMMAND_FACT: Record<CommandType, FactType | readonly [FactType, ...FactType[]]> = {
  START_CASE: 'CASE_STARTED',
  READ_DOCUMENT: 'DOCUMENT_READ',
  OPEN_EMAIL: 'EMAIL_READ',
  OPEN_URL: 'URL_OPENED',
  BOOKMARK_URL: 'BOOKMARK_ADDED',
  PLAY_AUDIO: 'AUDIO_PLAYED',
  RECORD_APP_OPEN: 'APP_OPENED',
  SUBMIT_GATE: ['GATE_SOLVED', 'GATE_REJECTED'],
  SUBMIT_SOLUTION: ['SOLUTION_ACCEPTED', 'SOLUTION_REJECTED'],
  PIN_EVIDENCE: 'EVIDENCE_PINNED',
  CONNECT_EVIDENCE: 'CONNECTION_ADDED',
  REMOVE_CONNECTION: 'CONNECTION_REMOVED',
  START_SCENE: 'SCENE_STARTED',
  ADVANCE_SCENE: 'SCENE_ADVANCED',
  SKIP_SCENE: 'SCENE_SKIPPED',
  CHOOSE_OPTION: 'CHOICE_MADE',
  REVEAL_DOCUMENT: 'DOCUMENT_REVEALED',
  REVEAL_THREAD: 'THREAD_REVEALED',
  ADD_EMAIL: 'EMAIL_ADDED',
  ADD_EVIDENCE: ['EVIDENCE_ADDED', 'EVIDENCE_PINNED'],
  SET_FLAG: 'FLAG_SET',
}

export type NavigationEffectType = 'openApp' | 'navigate'
export type CommandEffectType = Exclude<EffectType, NavigationEffectType>

/**
 * Всеки не-навигационен ефект сочи 1:1 към команда.
 * Navigation intents (`openApp`, `navigate`) умишлено не са тук — те не минават през Game State.
 */
export const EFFECT_COMMAND: Record<CommandEffectType, CommandType> = {
  revealDocument: 'REVEAL_DOCUMENT',
  revealThread: 'REVEAL_THREAD',
  addEmail: 'ADD_EMAIL',
  addEvidence: 'ADD_EVIDENCE',
  setFlag: 'SET_FLAG',
  startScene: 'START_SCENE',
}
