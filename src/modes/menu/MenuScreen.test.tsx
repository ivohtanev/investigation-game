import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCaseCatalog } from '@/domain/content/caseCatalog'
import { createInitialGameState } from '@/domain/game/types'
import { saveGame } from '@/domain/persistence/repository'
import { buildSaveGame } from '@/domain/persistence/saveGame'
import { resetSaveStorageForTests } from '@/domain/persistence/storage'
import { MenuScreen } from './MenuScreen'

vi.mock('@/domain/content/caseCatalog', () => ({
  loadCaseCatalog: vi.fn(),
}))

const cases = [
  {
    id: 'perfect-neighbor',
    title: 'Перфектната съседка',
    description: 'Демонстрационен случай.',
    version: '0.4.0',
    defaultLocale: 'bg',
  },
  {
    id: 'seventh-exhibit',
    title: 'Седмият експонат',
    description: 'Изчезнала картина и мъртъв колекционер.',
    version: '0.1.0',
    defaultLocale: 'bg',
  },
]

function renderMenu() {
  return render(
    <MemoryRouter>
      <MenuScreen />
    </MemoryRouter>,
  )
}

async function storeSave(
  caseId: string,
  navigation: { mode: 'desk' } | { mode: 'phone'; phoneAppId: string; phoneRoute?: string },
) {
  await saveGame(
    buildSaveGame({
      state: createInitialGameState(caseId),
      caseVersion: '0.1.0',
      navigation,
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-02T10:00:00.000Z',
    }),
  )
}

describe('MenuScreen', () => {
  beforeEach(() => {
    vi.mocked(loadCaseCatalog).mockReset()
    resetSaveStorageForTests()
  })

  afterEach(() => {
    resetSaveStorageForTests()
  })

  it('lists every case from the catalogue and links to its desk', async () => {
    vi.mocked(loadCaseCatalog).mockResolvedValue(cases)

    renderMenu()

    expect(await screen.findByRole('heading', { name: 'Перфектната съседка' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Седмият експонат' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Започни случая „Седмият експонат“' })).toHaveAttribute(
      'href',
      '/case/seventh-exhibit/desk',
    )
    expect(
      screen.getByRole('link', { name: 'Започни случая „Перфектната съседка“' }),
    ).toHaveAttribute('href', '/case/perfect-neighbor/desk')
  })

  it('shows the error and retries the catalogue request', async () => {
    vi.mocked(loadCaseCatalog)
      .mockRejectedValueOnce(new Error('Каталогът не се зареди'))
      .mockResolvedValueOnce(cases)

    renderMenu()

    expect(await screen.findByRole('alert')).toHaveTextContent('Каталогът не се зареди')

    fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }))

    expect(await screen.findByRole('heading', { name: 'Седмият експонат' })).toBeInTheDocument()
    expect(loadCaseCatalog).toHaveBeenCalledTimes(2)
  })

  it('offers continue links for saved cases and the latest save', async () => {
    vi.mocked(loadCaseCatalog).mockResolvedValue(cases)
    await storeSave('seventh-exhibit', {
      mode: 'phone',
      phoneAppId: 'email',
      phoneRoute: 'inbox',
    })

    renderMenu()

    expect(
      await screen.findByRole('link', { name: 'Продължи случая „Седмият експонат“' }),
    ).toHaveAttribute('href', '/case/seventh-exhibit/phone/email/inbox')
    expect(screen.getByRole('link', { name: 'Продължи „Седмият експонат“' })).toHaveAttribute(
      'href',
      '/case/seventh-exhibit/phone/email/inbox',
    )
    expect(screen.getByRole('button', { name: 'Започни отначало' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Започни случая „Перфектната съседка“' }),
    ).toHaveAttribute('href', '/case/perfect-neighbor/desk')
  })

  it('keeps the continue button disabled without saves', async () => {
    vi.mocked(loadCaseCatalog).mockResolvedValue(cases)

    renderMenu()

    expect(await screen.findByRole('heading', { name: 'Седмият експонат' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продължи' })).toBeDisabled()
  })
})
