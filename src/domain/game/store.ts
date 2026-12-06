import { create } from 'zustand'
import { GameEngine, type DispatchResult, type GameRule, type NavigationIntent } from './processor'
import {
  createInitialGameState,
  type GameCommand,
  type GameFact,
  type GameState,
  type Notification,
} from './types'

export type StoredNotification = Notification & { id: number }

/**
 * Zustand е единственият източник на истина за Game State (ARCHITECTURE §6.3).
 * Setters не се експортират: UI-ът може само да dispatch-ва команди.
 */
export type GameStore = {
  game: GameState
  factLog: GameFact[]
  notifications: StoredNotification[]
  navigationIntents: NavigationIntent[]
  dispatch: (command: GameCommand) => DispatchResult
  reset: (caseId?: string | null) => void
  dismissNotification: (id: number) => void
  consumeNavigationIntent: () => void
}

/** Един engine за приложението. Story System инжектира правилата си в M3. */
const gameEngine = new GameEngine(createInitialGameState())

export function setGameRules(rules: readonly GameRule[]): void {
  gameEngine.setRules(rules)
}

const FACT_LOG_LIMIT = 200
const NOTIFICATION_LIMIT = 5
let notificationSeq = 0

export const useGameStore = create<GameStore>((set) => ({
  game: gameEngine.getState(),
  factLog: [],
  notifications: [],
  navigationIntents: [],

  dispatch: (command) => {
    const result = gameEngine.dispatch(command)
    const notifications = result.notifications.map((notification) => ({
      ...notification,
      id: ++notificationSeq,
    }))

    set((state) => ({
      game: gameEngine.getState(),
      factLog: [...state.factLog, ...result.facts].slice(-FACT_LOG_LIMIT),
      notifications: [...state.notifications, ...notifications].slice(-NOTIFICATION_LIMIT),
      navigationIntents: [...state.navigationIntents, ...result.navigationIntents],
    }))
    return result
  },

  reset: (caseId = null) => {
    gameEngine.reset(caseId)
    set({
      game: gameEngine.getState(),
      factLog: [],
      notifications: [],
      navigationIntents: [],
    })
  },

  dismissNotification: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((notification) => notification.id !== id),
    }))
  },

  consumeNavigationIntent: () => {
    set((state) => ({ navigationIntents: state.navigationIntents.slice(1) }))
  },
}))
