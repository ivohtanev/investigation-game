import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type {
  CaseManifest,
  Character,
  Document,
  EmailThread,
  WebPage,
} from '@/domain/content/schemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import BrowserApp from './browser/BrowserApp'
import ContactsApp from './contacts/ContactsApp'
import EmailApp from './email/EmailApp'
import FilesApp from './files/FilesApp'
import GalleryApp from './gallery/GalleryApp'

const manifest: CaseManifest = {
  manifestSchemaVersion: 1,
  contentSchemaVersion: 1,
  id: 'demo',
  title: 'Демо случай',
  version: '0.1.0',
  engine: '>=0.1.0 <1.0.0',
  description: 'Демо случай за тестове.',
  authors: ['Test'],
  defaultLocale: 'bg',
  locales: ['bg'],
  entry: { introSceneId: 'intro', deskId: 'desk' },
}

const character: Character = {
  id: 'char-a',
  name: 'Агент Маршал',
  role: 'Връзка с местните власти',
  bio: 'Описание.',
}

const emailDocument: Document = {
  id: 'doc-report',
  type: 'report',
  title: 'Доклад от огледа',
  placement: 'phone',
  body: 'Текст на доклада.',
}

const photoDocument: Document = {
  id: 'doc-photo',
  type: 'photo',
  title: 'Снимка на вратата',
  placement: 'phone',
  coverAsset: { path: 'media/photo-door.svg', alt: 'Врата' },
  body: 'Снимка от огледа.',
}

const thread: EmailThread = {
  id: 'thread-a',
  participants: ['char-a'],
  subject: 'Материали по случая',
  messages: [
    {
      id: 'msg-1',
      from: 'char-a',
      to: ['agent@example.com'],
      subject: 'Материали по случая',
      date: '2026-06-02T10:00:00Z',
      body: 'Текст на имейла.',
      attachments: ['doc-report'],
    },
  ],
}

const page: WebPage = {
  id: 'page-a',
  url: 'https://example.com/news',
  title: 'Новина за случая',
  site: { name: 'Демо вестник' },
  body: 'Съдържание на страницата.',
}

const documents = [emailDocument, photoDocument]

const content: CaseContent = {
  caseId: 'demo',
  baseUrl: '/cases/demo',
  manifest,
  documents,
  emails: [thread],
  pages: [page],
  characters: [character],
  documentsById: new Map(documents.map((document) => [document.id, document])),
  emailsById: new Map([[thread.id, thread]]),
  pagesById: new Map([[page.id, page]]),
  charactersById: new Map([[character.id, character]]),
  scenesById: new Map(),
  assetUrl: (path: string) => `/cases/demo/${path}`,
}

function renderApp(element: ReactNode, path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CaseContentContext.Provider value={content}>
        <Routes>
          <Route path="/case/:caseId/phone/:appId/*" element={element} />
        </Routes>
      </CaseContentContext.Provider>
    </MemoryRouter>,
  )
}

describe('phone content apps', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
  })

  it('opens an email thread and records the read message', async () => {
    renderApp(<EmailApp />, '/case/demo/phone/email/inbox')

    expect(await screen.findByText('Материали по случая')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Материали по случая/ }))

    expect(await screen.findByText('Текст на имейла.')).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().factLog).toContainEqual({
        type: 'EMAIL_READ',
        threadId: 'thread-a',
        messageId: 'msg-1',
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Входящи' }))
    expect(await screen.findByText('Материали по случая')).toBeInTheDocument()
  })

  it('lists known pages and visits one in the browser', async () => {
    renderApp(<BrowserApp />, '/case/demo/phone/browser/start')

    fireEvent.click(await screen.findByRole('button', { name: /Новина за случая/ }))

    expect(await screen.findByRole('heading', { name: 'Новина за случая' })).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().factLog).toContainEqual({
        type: 'PAGE_VISITED',
        pageId: 'page-a',
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Начало на браузъра' }))
    expect(await screen.findByText('Известни адреси')).toBeInTheDocument()
  })

  it('opens a photo and toggles zoom', async () => {
    renderApp(<GalleryApp />, '/case/demo/phone/gallery/all')

    fireEvent.click(await screen.findByRole('button', { name: /Снимка на вратата/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'Увеличи снимката' }))
    expect(screen.getByRole('button', { name: 'Намали снимката' })).toBeInTheDocument()
  })

  it('opens a document from the file browser', async () => {
    renderApp(<FilesApp />, '/case/demo/phone/files/root')

    fireEvent.click(await screen.findByRole('button', { name: /Доклад от огледа/ }))

    expect(await screen.findByRole('heading', { name: 'Доклад от огледа' })).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().factLog).toContainEqual({
        type: 'DOCUMENT_READ',
        documentId: 'doc-report',
      })
    })
  })

  it('lists characters and opens a contact', async () => {
    renderApp(<ContactsApp />, '/case/demo/phone/contacts/all')

    fireEvent.click(await screen.findByRole('button', { name: /Агент Маршал/ }))

    expect(await screen.findByRole('heading', { name: 'Агент Маршал' })).toBeInTheDocument()
    expect(screen.getByText('Връзка с местните власти')).toBeInTheDocument()
    expect(screen.getByText('Описание.')).toBeInTheDocument()
  })
})
