import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCaseContentCache, findWebPageByUrl, loadCaseContent } from './loader'

const manifest = {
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
  solutionId: 'solution-demo',
}

const index = {
  caseId: 'demo',
  contentSchemaVersion: 2,
  documents: ['doc-a'],
  emails: ['thread-a'],
  pages: ['page-a'],
  characters: ['char-a'],
  audio: ['audio-call'],
  gates: ['gate-admin'],
  story: true,
}

const files: Record<string, string> = {
  '/cases/demo/index.json': JSON.stringify(index),
  '/cases/demo/case.json': JSON.stringify(manifest),
  '/cases/demo/documents/doc-a.md': [
    '---',
    'type: memo',
    'title: "Бележка"',
    'placement: desk',
    '---',
    '',
    '# Бележка',
    '',
    'Текст.',
    '',
    ':::evidence{id="ev-note" title="Бележка от мястото"}',
    'Описание на уликата.',
    ':::',
  ].join('\n'),
  '/cases/demo/emails/thread-a.md': [
    '---',
    'participants:',
    '  - char-a',
    'subject: "Първи контакт"',
    'messages:',
    '  - id: msg-1',
    '    from: char-a',
    '    to:',
    '      - agent@example.com',
    '    subject: "Първи контакт"',
    '    date: "2026-06-02T10:00:00Z"',
    '    body: "Текст."',
    '---',
  ].join('\n'),
  '/cases/demo/web/page-a.md': [
    '---',
    'url: "https://example.com/news"',
    'aliases:',
    '  - "http://www.example.com/news/"',
    'title: "Новина"',
    'site:',
    '  name: "Демо сайт"',
    '---',
    '',
    'Съдържание.',
  ].join('\n'),
  '/cases/demo/characters/char-a.json': JSON.stringify({
    id: 'char-a',
    name: 'Герой',
    role: 'Свидетел',
    bio: 'Описание.',
  }),
  '/cases/demo/audio/audio-call.json': JSON.stringify({
    id: 'audio-call',
    title: 'Запис от разговора',
    src: 'media/call.ogg',
    captionsSrc: 'media/call.vtt',
  }),
  '/cases/demo/gates/gate-admin.json': JSON.stringify({
    id: 'gate-admin',
    kind: 'passcode',
    secret: '1947',
  }),
  '/cases/demo/solution/solution-demo.json': JSON.stringify({
    id: 'solution-demo',
    title: 'Заключение',
    questions: [
      {
        id: 'q-note',
        prompt: 'Кой документ?',
        kind: 'document',
        correct: 'doc-a',
      },
    ],
    outroSceneId: 'intro',
  }),
  '/cases/demo/story/story.json': JSON.stringify({
    scenes: [
      {
        id: 'intro',
        kind: 'intro',
        steps: [{ type: 'say', text: 'Начало.' }],
      },
    ],
    triggers: [],
  }),
}

function stubFetch() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    const file = files[url]
    return {
      ok: file !== undefined,
      status: file === undefined ? 404 : 200,
      text: async () => file ?? '',
      json: async () => JSON.parse(file ?? 'null') as unknown,
    }
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('loadCaseContent', () => {
  beforeEach(() => {
    clearCaseContentCache()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads and indexes every content entity', async () => {
    stubFetch()

    const content = await loadCaseContent('demo', '/cases/demo')

    expect(content.manifest.title).toBe('Демо случай')
    expect(content.documentsById.get('doc-a')?.title).toBe('Бележка')
    expect(content.emailsById.get('thread-a')?.messages).toHaveLength(1)
    expect(content.pagesById.get('page-a')?.url).toBe('https://example.com/news')
    expect(content.charactersById.get('char-a')?.name).toBe('Герой')
    expect(content.audioById.get('audio-call')?.captionsSrc).toBe('media/call.vtt')
    expect(content.gatesById.get('gate-admin')?.secret).toBe('1947')
    expect(content.evidenceById.get('ev-note')?.title).toBe('Бележка от мястото')
    expect(content.evidence[0]?.sourceRefs).toEqual([{ type: 'document', id: 'doc-a' }])
    expect(content.solution?.id).toBe('solution-demo')
    expect(content.solution?.questions[0]?.correct).toBe('doc-a')
    expect(content.story?.scenes).toHaveLength(1)
    expect(content.scenesById.get('intro')?.steps[0]).toEqual({ type: 'say', text: 'Начало.' })
    expect(content.assetUrl('media/photo.svg')).toBe('/cases/demo/media/photo.svg')
  })

  it('resolves a page through its aliases using normalized URLs', async () => {
    stubFetch()
    const content = await loadCaseContent('demo', '/cases/demo')

    expect(findWebPageByUrl(content, 'https://example.com/news/')?.id).toBe('page-a')
    expect(findWebPageByUrl(content, 'EXAMPLE.com/news')?.id).toBe('page-a')
    expect(findWebPageByUrl(content, 'https://example.com/missing')).toBeUndefined()
  })

  it('caches a successful load until the cache is cleared', async () => {
    const fetchMock = stubFetch()

    await loadCaseContent('demo', '/cases/demo')
    const callsAfterFirstLoad = fetchMock.mock.calls.length

    await loadCaseContent('demo', '/cases/demo')
    expect(fetchMock).toHaveBeenCalledTimes(callsAfterFirstLoad)

    clearCaseContentCache()
    await loadCaseContent('demo', '/cases/demo')
    expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterFirstLoad)
  })

  it('rejects an index that belongs to another case', async () => {
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = String(input)
      const file =
        url === '/cases/other/index.json'
          ? JSON.stringify({ ...index, caseId: 'demo' })
          : files[url]
      return {
        ok: file !== undefined,
        status: file === undefined ? 404 : 200,
        text: async () => file ?? '',
        json: async () => JSON.parse(file ?? 'null') as unknown,
      }
    })

    await expect(loadCaseContent('other', '/cases/other')).rejects.toThrow(
      'Content index belongs to "demo", but the route requested "other"',
    )
  })

  it('reports a failed HTTP request', async () => {
    stubFetch()

    await expect(loadCaseContent('missing', '/cases/missing')).rejects.toThrow(
      'Неуспешно зареждане на /cases/missing/index.json (HTTP 404)',
    )
  })
})
