import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '@/domain/game/store'
import { DEMO_CASE_ID, paths } from './routes'
import { App } from './App'

// The App shell tests focus on routing and phone navigation. Case content is
// loaded by the provider in production, so it is replaced with a passthrough.
vi.mock('@/domain/content/CaseContentProvider', () => ({
  CaseContentProvider: ({ children }: { children: ReactNode }) => children,
}))

// Story rules and the intro overlay are covered by dedicated story tests.
vi.mock('@/domain/story/StoryProvider', () => ({
  StoryProvider: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/domain/story/ObjectiveTracker', () => ({
  ObjectiveTracker: () => null,
}))

function BrowserBackProbe() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      browser back
    </button>
  )
}

function renderAt(entry: string, options: { historyProbe?: boolean } = {}) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      {options.historyProbe && <BrowserBackProbe />}
    </MemoryRouter>,
  )
}

describe('App shell', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
  })

  it('starts at the boot screen and opens the main menu', () => {
    renderAt(paths.boot)

    expect(screen.getByRole('heading', { name: 'Разследване' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Стартирай' }))

    expect(screen.getByRole('heading', { name: 'Меню' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Нов случай' })).toBeInTheDocument()
  })

  it('opens the phone from the desk, unlocks and opens a registry app', async () => {
    renderAt(paths.caseDesk(DEMO_CASE_ID))

    expect(await screen.findByRole('heading', { name: 'Бюро' })).toBeInTheDocument()
    expect(useGameStore.getState().game.caseId).toBe(DEMO_CASE_ID)

    fireEvent.click(screen.getByRole('button', { name: 'Отвори телефона' }))

    expect(await screen.findByLabelText('Заключен екран')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Плъзни нагоре или докосни' }))

    expect(await screen.findByRole('heading', { name: 'Начален екран' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Имейл (заключено)' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Отвори Настройки' }))

    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().factLog).toContainEqual({
        type: 'APP_OPENED',
        appId: 'settings',
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Начало' }))

    expect(await screen.findByRole('heading', { name: 'Начален екран' })).toBeInTheDocument()
  })

  it('unlocks the phone with an upward swipe', async () => {
    renderAt(paths.caseDesk(DEMO_CASE_ID))

    await screen.findByRole('heading', { name: 'Бюро' })
    fireEvent.click(screen.getByRole('button', { name: 'Отвори телефона' }))

    const dragSurface = await screen.findByTestId('lock-drag-surface')

    fireEvent.pointerDown(dragSurface, {
      button: 0,
      clientY: 520,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
    })
    fireEvent.pointerMove(dragSurface, {
      clientY: 400,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
    })
    fireEvent.pointerUp(dragSurface, {
      clientY: 400,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
    })

    expect(await screen.findByRole('heading', { name: 'Начален екран' })).toBeInTheDocument()
  })

  it('opens a lock-screen notification as a separate action from the swipe', async () => {
    renderAt(paths.caseDesk(DEMO_CASE_ID))

    await screen.findByRole('heading', { name: 'Бюро' })
    fireEvent.click(screen.getByRole('button', { name: 'Отвори телефона' }))

    const notification = await screen.findByRole('button', {
      name: /Телефонът е готов/,
    })
    fireEvent.click(notification)

    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()
  })

  it('walks back from an app to home and then to the lock screen', async () => {
    renderAt(paths.caseDesk(DEMO_CASE_ID))

    await screen.findByRole('heading', { name: 'Бюро' })
    fireEvent.click(screen.getByRole('button', { name: 'Отвори телефона' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Плъзни нагоре или докосни' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Отвори Настройки' }))

    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Назад/ }))
    expect(await screen.findByRole('heading', { name: 'Начален екран' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Назад/ }))
    expect(await screen.findByLabelText('Заключен екран')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Назад/ }))
    expect(await screen.findByRole('heading', { name: 'Бюро' })).toBeInTheDocument()
  })

  it('keeps the phone in browser history after returning to the desk', async () => {
    renderAt(paths.caseDesk(DEMO_CASE_ID), { historyProbe: true })

    await screen.findByRole('heading', { name: 'Бюро' })
    fireEvent.click(screen.getByRole('button', { name: 'Отвори телефона' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Плъзни нагоре или докосни' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Отвори Настройки' }))
    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Към бюрото/ }))
    expect(await screen.findByRole('heading', { name: 'Бюро' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'browser back' }))
    expect(await screen.findByLabelText('Заключен екран')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Плъзни нагоре или докосни' }))
    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()
  })

  it('falls back to home when a deep link has no phone history', async () => {
    renderAt(paths.phoneApp(DEMO_CASE_ID, 'settings', 'general'))

    await screen.findByLabelText('Заключен екран')
    fireEvent.click(screen.getByRole('button', { name: 'Плъзни нагоре или докосни' }))
    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Назад/ }))
    expect(await screen.findByRole('heading', { name: 'Начален екран' })).toBeInTheDocument()
  })

  it('renders a not-found screen for unknown routes', () => {
    renderAt('/missing')

    expect(screen.getByRole('heading', { name: 'Тази страница не съществува' })).toBeInTheDocument()
  })
})
