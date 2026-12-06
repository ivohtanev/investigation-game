import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setGameRules, useGameStore } from '@/domain/game/store'
import { NavigationController } from './NavigationController'

describe('NavigationController', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
    setGameRules([])
  })

  afterEach(() => {
    setGameRules([])
  })

  it('executes queued navigation intents from story rules', async () => {
    setGameRules([
      {
        id: 'navigate-on-flag',
        on: 'FLAG_SET',
        effects: () => [{ type: 'navigate', to: '/target' }],
      },
    ])
    useGameStore.getState().dispatch({ type: 'SET_FLAG', flag: 'go' })

    render(
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route
            path="/start"
            element={
              <>
                <NavigationController />
                <p>start</p>
              </>
            }
          />
          <Route path="/target" element={<p>target</p>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('target')).toBeInTheDocument()
    expect(useGameStore.getState().navigationIntents).toEqual([])
  })
})
