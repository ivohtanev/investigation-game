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
  Gate,
  WebPage,
} from '@/domain/content/schemas'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { createGateValidator } from '@/domain/discovery/gates'
import { setGateValidator, useGameStore } from '@/domain/game/store'
import BrowserApp from './browser/BrowserApp'
import ContactsApp from './contacts/ContactsApp'
import EmailApp from './email/EmailApp'
import FilesApp from './files/FilesApp'
import GalleryApp from './gallery/GalleryApp'

const manifest: CaseManifest = {
  manifestSchemaVersion: 1,
  contentSchemaVersion: 2,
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

const reportDocument: Document = {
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

const hiddenDocument: Document = {
  id: 'doc-hidden',
  type: 'memo',
  title: 'Скрита бележка',
  placement: 'hidden',
  body: 'Вътрешна информация.',
}

const hiddenPhoto: Document = {
  id: 'doc-hidden-photo',
  type: 'photo',
  title: 'Скрита снимка',
  placement: 'hidden',
  body: 'Снимка от вътрешния архив.',
}

const hiddenThread: EmailThread = {
  id: 'thread-hidden',
  participants: ['char-a'],
  subject: 'Скрита нишка',
  hidden: true,
  messages: [
    {
      id: 'msg-hidden',
      from: 'char-a',
      to: ['agent@example.com'],
      subject: 'Скрита нишка',
      date: '2026-06-02T11:00:00Z',
      body: 'Скрито съобщение.',
    },
  ],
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

const adminPage: WebPage = {
  id: 'page-admin',
  url: 'https://example.com/admin',
  title: 'Вътрешен архив',
  site: { name: 'Демо архив' },
  gateId: 'gate-admin',
  body: 'Поверително съдържание.',
}

const gate: Gate = {
  id: 'gate-admin',
  kind: 'credentials',
  username: 'wade',
  secret: '2054-4b',
  failureMessage: 'Невалидно потребителско име или код за достъп.',
  onSuccess: [{ type: 'revealDocument', documentId: 'doc-hidden' }],
}

const documents = [reportDocument, photoDocument, hiddenDocument, hiddenPhoto]

const content: CaseContent = {
  caseId: 'demo',
  baseUrl: '/cases/demo',
  manifest,
  documents,
  emails: [thread, hiddenThread],
  pages: [page, adminPage],
  characters: [character],
  audio: [],
  gates: [gate],
  evidence: [],
  documentsById: new Map(documents.map((document) => [document.id, document])),
  emailsById: new Map([
    [thread.id, thread],
    [hiddenThread.id, hiddenThread],
  ]),
  pagesById: new Map([
    [page.id, page],
    [adminPage.id, adminPage],
  ]),
  charactersById: new Map([[character.id, character]]),
  audioById: new Map(),
  gatesById: new Map([[gate.id, gate]]),
  evidenceById: new Map(),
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
    setGateValidator(createGateValidator(content.gatesById))
  })

  it('opens an email thread and records the read message without unread markers', async () => {
    renderApp(<EmailApp />, '/case/demo/phone/email/inbox')

    expect(await screen.findByText('Материали по случая')).toBeInTheDocument()
    expect(screen.queryByLabelText('Непрочетено')).not.toBeInTheDocument()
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

  it('hides an unrevealed email thread until it is revealed', async () => {
    renderApp(<EmailApp />, '/case/demo/phone/email/inbox')

    expect(await screen.findByText('Материали по случая')).toBeInTheDocument()
    expect(screen.queryByText('Скрита нишка')).not.toBeInTheDocument()

    useGameStore.getState().dispatch({ type: 'REVEAL_THREAD', threadId: 'thread-hidden' })

    expect(await screen.findByText('Скрита нишка')).toBeInTheDocument()
  })

  it('opens a typed URL in the browser and records URL_OPENED', async () => {
    renderApp(<BrowserApp />, '/case/demo/phone/browser/start')

    expect(await screen.findByText('Въведете адрес в лентата по-горе.')).toBeInTheDocument()
    expect(screen.queryByText('Известни адреси')).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('textbox', { name: 'Адрес' }), {
      target: { value: 'https://example.com/news' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Отвори' }))

    expect(await screen.findByRole('heading', { name: 'Новина за случая' })).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().factLog).toContainEqual({
        type: 'URL_OPENED',
        url: 'https://example.com/news',
        pageId: 'page-a',
      })
    })
  })

  it('shows a neutral 404 for an unknown URL', async () => {
    renderApp(
      <BrowserApp />,
      `/case/demo/phone/browser/browse/${encodeURIComponent('https://example.com/missing')}`,
    )

    expect(await screen.findByText('404')).toBeInTheDocument()
    expect(screen.getByText('Страницата не е намерена')).toBeInTheDocument()
    expect(screen.queryByText('Поверително съдържание.')).not.toBeInTheDocument()
  })

  it('renders a login gate and reveals hidden content only after success', async () => {
    renderApp(
      <BrowserApp />,
      `/case/demo/phone/browser/browse/${encodeURIComponent('https://example.com/admin')}`,
    )

    expect(await screen.findByRole('heading', { name: 'Служебен вход' })).toBeInTheDocument()
    expect(screen.queryByText('Поверително съдържание.')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Потребител'), { target: { value: 'wade' } })
    fireEvent.change(screen.getByLabelText('Парола'), { target: { value: 'wrong' } })
    fireEvent.click(screen.getByRole('button', { name: 'Вход' }))

    expect(
      await screen.findByText('Невалидно потребителско име или код за достъп.'),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Парола'), { target: { value: '2054-4b' } })
    fireEvent.click(screen.getByRole('button', { name: 'Вход' }))

    expect(await screen.findByText('Поверително съдържание.')).toBeInTheDocument()
    await waitFor(() => {
      expect(useGameStore.getState().game.gates.solved).toContain('gate-admin')
      expect(useGameStore.getState().game.revealed.documents).toContain('doc-hidden')
    })
  })

  it('opens a photo and toggles zoom', async () => {
    renderApp(<GalleryApp />, '/case/demo/phone/gallery/all')

    fireEvent.click(await screen.findByRole('button', { name: /Снимка на вратата/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'Увеличи снимката' }))
    expect(screen.getByRole('button', { name: 'Намали снимката' })).toBeInTheDocument()
  })

  it('hides an unrevealed photo until it is revealed', async () => {
    renderApp(<GalleryApp />, '/case/demo/phone/gallery/all')

    expect(await screen.findByText('Снимка на вратата')).toBeInTheDocument()
    expect(screen.queryByText('Скрита снимка')).not.toBeInTheDocument()

    useGameStore.getState().dispatch({ type: 'REVEAL_DOCUMENT', documentId: 'doc-hidden-photo' })

    expect(await screen.findByText('Скрита снимка')).toBeInTheDocument()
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

  it('hides an unrevealed document until it is revealed', async () => {
    renderApp(<FilesApp />, '/case/demo/phone/files/root')

    expect(await screen.findByText('Доклад от огледа')).toBeInTheDocument()
    expect(screen.queryByText('Скрита бележка')).not.toBeInTheDocument()

    useGameStore.getState().dispatch({ type: 'REVEAL_DOCUMENT', documentId: 'doc-hidden' })

    expect(await screen.findByText('Скрита бележка')).toBeInTheDocument()
  })

  it('lists characters and opens a contact', async () => {
    renderApp(<ContactsApp />, '/case/demo/phone/contacts/all')

    fireEvent.click(await screen.findByRole('button', { name: /Агент Маршал/ }))

    expect(await screen.findByRole('heading', { name: 'Агент Маршал' })).toBeInTheDocument()
    expect(screen.getByText('Връзка с местните власти')).toBeInTheDocument()
    expect(screen.getByText('Описание.')).toBeInTheDocument()
  })
})
