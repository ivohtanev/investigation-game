import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { paths } from '@/app/routes'
import type { CaseContent } from '@/domain/content/loader'
import type { WebPage } from '@/domain/content/schemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import BrowserApp from './BrowserApp'

const records: WebPage = {
  id: 'records',
  url: 'https://records.example/incident/1',
  aliases: ['https://records.example'],
  title: 'Доклад за инцидент',
  site: { name: 'Окръжни архиви' },
  body: 'Публичен доклад.',
}

const herald: WebPage = {
  id: 'herald',
  url: 'https://herald.example/story/1',
  aliases: ['https://herald.example'],
  title: 'Статия',
  site: { name: 'Бел Кънтри Хералд' },
  body: 'Публична статия.',
}

const admin: WebPage = {
  id: 'admin',
  url: 'https://records.example/admin',
  title: 'Вътрешен архив',
  site: { name: 'Окръжни архиви' },
  body: 'Само за служебен достъп.',
}

const pages = [records, herald, admin]

const content = {
  manifest: {
    entry: { deskId: 'desk' },
    bookmarks: [
      { label: 'Окръжен архив на Бел', url: 'https://records.example' },
      { label: 'Бел Кънтри Хералд', url: 'https://herald.example' },
    ],
  },
  pages,
  pagesById: new Map(pages.map((page) => [page.id, page])),
  gatesById: new Map(),
} as unknown as CaseContent

function renderBrowser() {
  return render(
    <CaseContentContext.Provider value={content}>
      <MemoryRouter initialEntries={[paths.phoneApp('demo', 'browser', 'start')]}>
        <Routes>
          <Route path="/case/:caseId/phone/browser/*" element={<BrowserApp />} />
        </Routes>
      </MemoryRouter>
    </CaseContentContext.Provider>,
  )
}

describe('BrowserApp bookmarks', () => {
  beforeEach(() => {
    useGameStore.getState().reset('demo')
  })

  it('shows the authored main sites with short addresses', () => {
    renderBrowser()

    expect(screen.getByRole('button', { name: /Окръжен архив на Бел/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Бел Кънтри Хералд/ })).toBeInTheDocument()
    expect(screen.getByText('records.example')).toBeInTheDocument()
    expect(screen.getByText('herald.example')).toBeInTheDocument()
  })

  it('adds discovered links and collapses deep links into the authored main site', () => {
    useGameStore.getState().dispatch({
      type: 'BOOKMARK_URL',
      url: records.url,
      label: 'Доклад за инцидент',
      source: 'system',
    })
    useGameStore.getState().dispatch({
      type: 'BOOKMARK_URL',
      url: admin.url,
      label: 'Вътрешен архив',
      siteName: 'Окръжни архиви',
      source: 'system',
    })

    renderBrowser()

    expect(screen.getByRole('button', { name: /Окръжен архив на Бел/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Бел Кънтри Хералд/ })).toBeInTheDocument()
    expect(screen.queryByText('Доклад за инцидент')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Вътрешен архив/ })).toBeInTheDocument()
  })

  it('opens an authored bookmark through its short address', () => {
    renderBrowser()

    fireEvent.click(screen.getByRole('button', { name: /Окръжен архив на Бел/ }))

    expect(screen.getByLabelText('Адрес')).toHaveValue('https://records.example')
    expect(screen.getByRole('heading', { name: 'Доклад за инцидент' })).toBeInTheDocument()
  })
})
