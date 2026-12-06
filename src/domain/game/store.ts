import { create } from 'zustand'
import { GameEngine, type DispatchResult, type GameRule } from './processor'
import { createInitialGameState, type GameCommand, type GameFact, type GameState } from './types'

/**
 * Zustand е единственият източник на истина за Game State (ARCHITECTURE §6.3).
 * Setters не се експортират: UI-ът може само да dispatch-ва команди.
 */
export type GameStore = {
  game: GameState
  factLog: GameFact[]
  dispatch: (command: GameCommand) => DispatchResult
  reset: (caseId?: string | null) => void
}

/** Един engine за приложението. Story System ще инжектира правилата си в M3. */
const gameEngine = new GameEngine(createInitialGameState())

export function setGameRules(rules: readonly GameRule[]): void {
  gameEngine.setRules(rules)
}

const FACT_LOG_LIMIT = 200

export const useGameStore = create<GameStore>((set, get) => ({
  game: gameEngine.getState(),
  factLog: [],

  dispatch: (command) => {
    const result = gameEngine.dispatch(command)
    set({
      game: gameEngine.getState(),
      factLog: [...get().factLog, ...result.facts].slice(-FACT_LOG_LIMIT),
    })
    return result
  },

  reset: (caseId = null) => {
    gameEngine.reset(caseId)
    set({ game: gameEngine.getState(), factLog: [] })
  },
}))
