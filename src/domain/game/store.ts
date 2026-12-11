import { create } from 'zustand'
import {
  GameEngine,
  type DispatchResult,
  type GameRule,
  type GateValidator,
  type NavigationIntent,
  type SolutionValidator,
} from './processor'
import { createInitialGameState, type GameCommand, type GameFact, type GameState } from './types'

/**
 * Zustand е единственият източник на истина за Game State (ARCHITECTURE §6.3).
 * Setters не се експортват: UI-ът може само да dispatch-ва команди.
 */
export type GameStore = {
  game: GameState
  factLog: GameFact[]
  navigationIntents: NavigationIntent[]
  dispatch: (command: GameCommand) => DispatchResult
  reset: (caseId?: string | null) => void
  hydrate: (state: GameState) => void
  consumeNavigationIntent: () => void
}

/** Един engine за приложението. Discovery/Scene инжектират правилата и валидатора си. */
const gameEngine = new GameEngine(createInitialGameState())

export function setGameRules(rules: readonly GameRule[]): void {
  gameEngine.setRules(rules)
}

export function setGateValidator(validator?: GateValidator): void {
  gameEngine.setGateValidator(validator)
}

export function setSolutionValidator(validator?: SolutionValidator): void {
  gameEngine.setSolutionValidator(validator)
}

const FACT_LOG_LIMIT = 200

export const useGameStore = create<GameStore>((set) => ({
  game: gameEngine.getState(),
  factLog: [],
  navigationIntents: [],

  dispatch: (command) => {
    const result = gameEngine.dispatch(command)

    set((state) => ({
      game: gameEngine.getState(),
      factLog: [...state.factLog, ...result.facts].slice(-FACT_LOG_LIMIT),
      navigationIntents: [...state.navigationIntents, ...result.navigationIntents],
    }))
    return result
  },

  reset: (caseId = null) => {
    gameEngine.reset(caseId)
    set({
      game: gameEngine.getState(),
      factLog: [],
      navigationIntents: [],
    })
  },

  hydrate: (state) => {
    gameEngine.hydrate(state)
    set({
      game: gameEngine.getState(),
      factLog: [],
      navigationIntents: [],
    })
  },

  consumeNavigationIntent: () => {
    set((state) => ({ navigationIntents: state.navigationIntents.slice(1) }))
  },
}))
