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
  'VISIT_PAGE',
  'ADD_EVIDENCE',
  'PIN_EVIDENCE',
  'CONNECT_EVIDENCE',
  'REMOVE_CONNECTION',
  'START_SCENE',
  'ADVANCE_SCENE',
  'SKIP_SCENE',
  'CHOOSE_OPTION',
  'COMPLETE_OBJECTIVE',
  'START_OBJECTIVE',
  'SET_FLAG',
  'UNLOCK_APP',
  'UNLOCK_URL',
  'ADD_EMAIL',
  'NOTIFY',
  'RECORD_APP_OPEN',
] as const satisfies readonly CommandType[]

export const FACT_TYPES = [
  'CASE_STARTED',
  'DOCUMENT_READ',
  'EMAIL_READ',
  'EMAIL_ADDED',
  'PAGE_VISITED',
  'EVIDENCE_ADDED',
  'EVIDENCE_PINNED',
  'CONNECTION_ADDED',
  'CONNECTION_REMOVED',
  'DEDUCTION_SOLVED',
  'OBJECTIVE_STARTED',
  'OBJECTIVE_COMPLETED',
  'SCENE_STARTED',
  'SCENE_ADVANCED',
  'SCENE_SKIPPED',
  'CHOICE_MADE',
  'SCENE_FINISHED',
  'APP_UNLOCKED',
  'APP_OPENED',
  'URL_UNLOCKED',
  'FLAG_SET',
] as const satisfies readonly FactType[]

export const EFFECT_TYPES = [
  'addEvidence',
  'startObjective',
  'completeObjective',
  'setFlag',
  'startScene',
  'notify',
  'unlockApp',
  'unlockUrl',
  'addEmail',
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
 * Всяка команда, която променя персистентен state, има факт.
 * `NOTIFY` е единственото изключение — presentation-only (ARCHITECTURE §6.5, правило 4).
 */
export const COMMAND_FACT: Record<CommandType, FactType | null> = {
  START_CASE: 'CASE_STARTED',
  READ_DOCUMENT: 'DOCUMENT_READ',
  OPEN_EMAIL: 'EMAIL_READ',
  VISIT_PAGE: 'PAGE_VISITED',
  ADD_EVIDENCE: 'EVIDENCE_ADDED',
  PIN_EVIDENCE: 'EVIDENCE_PINNED',
  CONNECT_EVIDENCE: 'CONNECTION_ADDED',
  REMOVE_CONNECTION: 'CONNECTION_REMOVED',
  START_SCENE: 'SCENE_STARTED',
  ADVANCE_SCENE: 'SCENE_ADVANCED',
  SKIP_SCENE: 'SCENE_SKIPPED',
  CHOOSE_OPTION: 'CHOICE_MADE',
  COMPLETE_OBJECTIVE: 'OBJECTIVE_COMPLETED',
  START_OBJECTIVE: 'OBJECTIVE_STARTED',
  SET_FLAG: 'FLAG_SET',
  UNLOCK_APP: 'APP_UNLOCKED',
  UNLOCK_URL: 'URL_UNLOCKED',
  ADD_EMAIL: 'EMAIL_ADDED',
  NOTIFY: null,
  RECORD_APP_OPEN: 'APP_OPENED',
}

export type NavigationEffectType = 'openApp' | 'navigate'
export type CommandEffectType = Exclude<EffectType, NavigationEffectType>

/**
 * Всеки не-навигационен ефект сочи 1:1 към команда.
 * Navigation intents (`openApp`, `navigate`) умишлено не са тук — те не минават през Game State.
 */
export const EFFECT_COMMAND: Record<CommandEffectType, CommandType> = {
  addEvidence: 'ADD_EVIDENCE',
  startObjective: 'START_OBJECTIVE',
  completeObjective: 'COMPLETE_OBJECTIVE',
  setFlag: 'SET_FLAG',
  startScene: 'START_SCENE',
  notify: 'NOTIFY',
  unlockApp: 'UNLOCK_APP',
  unlockUrl: 'UNLOCK_URL',
  addEmail: 'ADD_EMAIL',
}
