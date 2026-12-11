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

vi.mock('@/domain/content/caseCatalog', () => ({
  loadCaseCatalog: vi.fn(async () => [
    {
      id: 'perfect-neighbor',
      title: 'Перфектната съседка',
      description: 'Демонстрационен случай.',
      version: '0.4.0',
      defaultLocale: 'bg',
    },
  ]),
}))

// Hydration and autosave are covered by dedicated persistence tests.
vi.mock('@/domain/persistence/CaseSession', () => ({
  CaseSession: ({ children }: { children: ReactNode }) => children,
}))

// Story rules and the intro overlay are covered by dedicated story tests.
vi.mock('@/domain/story/StoryProvider', () => ({
  StoryProvider: ({ children }: { children: ReactNode }) => children,
}))

// The solution validator is covered by the investigation tests.
vi.mock('@/domain/investigation/InvestigationProvider', () => ({
  InvestigationProvider: ({ children }: { children: ReactNode }) => children,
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
    // Case content and hydration are mocked in this suite, so start the demo
    // case directly; persistence tests cover the hydration path.
    useGameStore.getState().reset(DEMO_CASE_ID)
  })

  it('starts at the boot screen and opens the main menu', async () => {
    renderAt(paths.boot)

    expect(screen.getByRole('heading', { name: 'Разследване' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Стартирай' }))

    expect(screen.getByRole('heading', { name: 'Меню' })).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'Започни случая „Перфектната съседка“' }),
    ).toBeInTheDocument()
  })

  it('opens the phone, unlocks it and opens an available app', async () => {
    renderAt(paths.caseDesk(DEMO_CASE_ID))

    expect(await screen.findByRole('heading', { name: 'Бюро' })).toBeInTheDocument()
    expect(useGameStore.getState().game.caseId).toBe(DEMO_CASE_ID)

    fireEvent.click(screen.getByRole('button', { name: 'Отвори телефона' }))

    expect(await screen.findByLabelText('Заключен екран')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Плъзни нагоре или докосни' }))

    expect(await screen.findByRole('heading', { name: 'Начален екран' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Отвори Имейл' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Отвори Настройки' }))

    expect(await screen.findByRole('heading', { name: 'Настройки' })).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().factLog).toContainEqual({
        type: 'APP_OPENED',
        appId: 'settings',
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /Назад/ }))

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
