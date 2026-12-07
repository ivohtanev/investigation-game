import { describe, expect, it } from 'vitest'
import {
  audioClipSchema,
  caseManifestSchema,
  caseSolutionSchema,
  characterSchema,
  conditionSchema,
  documentSchema,
  emailThreadSchema,
  gateSchema,
  webPageSchema,
} from './schemas'

const validDocument = {
  id: 'doc-report',
  type: 'report',
  title: 'Доклад от местопроизшествието',
  placement: 'desk',
  body: '# Доклад\n\nТекст.',
}

const validThread = {
  id: 'thread-witness',
  participants: ['char-witness'],
  subject: 'Показания',
  messages: [
    {
      id: 'msg-1',
      from: 'char-witness',
      to: ['agent'],
      subject: 'Показания',
      date: '2026-06-02T10:00:00Z',
      body: 'Текст на съобщението.',
    },
  ],
  hidden: true,
}

const validManifest = {
  manifestSchemaVersion: 1,
  contentSchemaVersion: 2,
  id: 'perfect-neighbor',
  title: 'The Perfect Neighbor',
  version: '0.1.0',
  engine: '>=0.1.0 <1.0.0',
  description: 'Разследване на смъртта на А. Дж. Колман.',
  authors: ['Автор'],
  defaultLocale: 'bg',
  locales: ['bg'],
  entry: {
    introSceneId: 'intro',
    deskId: 'desk',
  },
  bundle: {
    file: 'case.zip',
    sha256: 'a'.repeat(64),
    bytes: 123456,
  },
}

describe('Document', () => {
  it('приема валиден документ', () => {
    const parsed = documentSchema.parse(validDocument)
    expect(parsed.id).toBe('doc-report')
    expect(parsed.type).toBe('report')
  })

  it('приема hidden placement и gate/audio референции', () => {
    const parsed = documentSchema.parse({
      ...validDocument,
      placement: 'hidden',
      gateId: 'gate-admin',
      audioId: 'audio-dispatch',
    })
    expect(parsed.placement).toBe('hidden')
    expect(parsed.gateId).toBe('gate-admin')
    expect(parsed.audioId).toBe('audio-dispatch')
  })

  it('отхвърля невалиден ID', () => {
    const result = documentSchema.safeParse({ ...validDocument, id: 'Doc-Report' })
    expect(result.success).toBe(false)
  })

  it('отхвърля непознат тип', () => {
    const result = documentSchema.safeParse({ ...validDocument, type: 'video' })
    expect(result.success).toBe(false)
  })
})

describe('EmailThread', () => {
  it('приема валиден hidden thread', () => {
    const parsed = emailThreadSchema.parse(validThread)
    expect(parsed.messages).toHaveLength(1)
    expect(parsed.hidden).toBe(true)
  })

  it('отхвърля thread без съобщения', () => {
    const result = emailThreadSchema.safeParse({ ...validThread, messages: [] })
    expect(result.success).toBe(false)
  })
})

describe('Condition', () => {
  it('отхвърля празно условие', () => {
    const result = conditionSchema.safeParse({})
    expect(result.success).toBe(false)
  })

  it('отхвърля condition, базиран на прочетено съдържание', () => {
    const result = conditionSchema.safeParse({ documentRead: 'doc-report' })
    expect(result.success).toBe(false)
  })

  it('приема flag, gate и evidence', () => {
    expect(conditionSchema.safeParse({ flag: 'case-opened' }).success).toBe(true)
    expect(conditionSchema.safeParse({ gateSolved: 'gate-admin' }).success).toBe(true)
    expect(conditionSchema.safeParse({ evidence: 'ev-door' }).success).toBe(true)
  })
})

describe('Gate', () => {
  it('изисква username за credentials', () => {
    const result = gateSchema.safeParse({
      id: 'gate-admin',
      kind: 'credentials',
      secret: '2054-4b',
    })
    expect(result.success).toBe(false)
  })

  it('приема credentials с username', () => {
    const parsed = gateSchema.parse({
      id: 'gate-admin',
      kind: 'credentials',
      username: 'wade',
      secret: '2054-4b',
      onSuccess: [{ type: 'revealDocument', documentId: 'doc-hidden' }],
    })
    expect(parsed.username).toBe('wade')
    expect(parsed.onSuccess).toHaveLength(1)
  })

  it('приема passcode без username', () => {
    const parsed = gateSchema.parse({
      id: 'gate-door',
      kind: 'passcode',
      secret: '1947',
    })
    expect(parsed.username).toBeUndefined()
  })
})

describe('AudioClip', () => {
  it('изисква субтитри', () => {
    const result = audioClipSchema.safeParse({
      id: 'audio-call',
      title: 'Запис',
      src: 'media/call.ogg',
    })
    expect(result.success).toBe(false)
  })

  it('приема запис с WebVTT субтитри', () => {
    const parsed = audioClipSchema.parse({
      id: 'audio-call',
      title: 'Запис',
      src: 'media/call.ogg',
      captionsSrc: 'media/call.vtt',
    })
    expect(parsed.captionsSrc).toBe('media/call.vtt')
  })
})

describe('Character', () => {
  it('приема валиден герой', () => {
    const parsed = characterSchema.parse({
      id: 'char-witness',
      name: 'Свидетел',
      role: 'Съсед',
      bio: 'Кратко описание.',
      contacts: { phone: '+359 000 000 000' },
    })
    expect(parsed.id).toBe('char-witness')
  })
})

describe('WebPage', () => {
  it('приема валидна страница', () => {
    const parsed = webPageSchema.parse({
      id: 'page-news',
      url: 'https://news.example/perfect-neighbor',
      title: 'Новина',
      site: { name: 'Example News' },
      body: 'Текст.',
    })
    expect(parsed.site.name).toBe('Example News')
  })

  it('приема страница със gate', () => {
    const parsed = webPageSchema.parse({
      id: 'page-admin',
      url: 'https://news.example/perfect-neighbor/admin',
      title: 'Админ',
      site: { name: 'Example News' },
      gateId: 'gate-admin',
      body: 'Текст.',
    })
    expect(parsed.gateId).toBe('gate-admin')
  })
})

describe('CaseSolution', () => {
  it('приема валидно заключение с различни типове въпроси', () => {
    const parsed = caseSolutionSchema.parse({
      id: 'solution-demo',
      title: 'Заключение',
      questions: [
        { id: 'q-character', prompt: 'Кой?', kind: 'character', correct: 'char-a' },
        { id: 'q-text', prompt: 'Какво?', kind: 'text', correct: 'Отворена врата' },
        {
          id: 'q-choice',
          prompt: 'Кое?',
          kind: 'choice',
          options: ['А', 'Б'],
          correct: 'Б',
        },
      ],
      outroSceneId: 'outro',
    })

    expect(parsed.questions).toHaveLength(3)
    expect(parsed.wrongAnswerPolicy).toBe('neutral')
  })

  it('изисква опции и верен отговор за choice', () => {
    const missingOptions = caseSolutionSchema.safeParse({
      id: 'solution-demo',
      title: 'Заключение',
      questions: [{ id: 'q-choice', prompt: 'Кое?', kind: 'choice', correct: 'Б' }],
    })
    expect(missingOptions.success).toBe(false)

    const wrongOption = caseSolutionSchema.safeParse({
      id: 'solution-demo',
      title: 'Заключение',
      questions: [
        {
          id: 'q-choice',
          prompt: 'Кое?',
          kind: 'choice',
          options: ['А', 'Б'],
          correct: 'В',
        },
      ],
    })
    expect(wrongOption.success).toBe(false)
  })

  it('отхвърля празен списък с въпроси', () => {
    const result = caseSolutionSchema.safeParse({
      id: 'solution-demo',
      title: 'Заключение',
      questions: [],
    })
    expect(result.success).toBe(false)
  })
})

describe('CaseManifest', () => {
  it('приема валиден manifest за content schema v2', () => {
    const parsed = caseManifestSchema.parse(validManifest)
    expect(parsed.id).toBe('perfect-neighbor')
    expect(parsed.contentSchemaVersion).toBe(2)
    expect(parsed.bundle?.bytes).toBe(123456)
  })

  it('отхвърля content schema v1', () => {
    const result = caseManifestSchema.safeParse({ ...validManifest, contentSchemaVersion: 1 })
    expect(result.success).toBe(false)
  })

  it('отхвърля невалиден SHA-256', () => {
    const result = caseManifestSchema.safeParse({
      ...validManifest,
      bundle: { ...validManifest.bundle, sha256: 'not-a-hash' },
    })
    expect(result.success).toBe(false)
  })

  it('отхвърля невалиден semver', () => {
    const result = caseManifestSchema.safeParse({ ...validManifest, version: '1.0' })
    expect(result.success).toBe(false)
  })
})
