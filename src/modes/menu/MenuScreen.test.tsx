import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCaseCatalog } from '@/domain/content/caseCatalog'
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

describe('MenuScreen', () => {
  beforeEach(() => {
    vi.mocked(loadCaseCatalog).mockReset()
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
})
