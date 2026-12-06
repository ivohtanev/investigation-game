import { describe, expect, it } from 'vitest'
import {
  caseManifestSchema,
  characterSchema,
  conditionSchema,
  documentSchema,
  emailThreadSchema,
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
  unlockCondition: {
    all: [{ flag: 'case-opened' }, { not: { documentRead: 'doc-report' } }],
  },
}

const validManifest = {
  manifestSchemaVersion: 1,
  contentSchemaVersion: 1,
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
  it('приема валиден thread с условие', () => {
    const parsed = emailThreadSchema.parse(validThread)
    expect(parsed.messages).toHaveLength(1)
    expect(parsed.unlockCondition).toBeDefined()
  })

  it('отхвърля thread без съобщения', () => {
    const result = emailThreadSchema.safeParse({ ...validThread, messages: [] })
    expect(result.success).toBe(false)
  })

  it('отхвърля празно условие', () => {
    const result = conditionSchema.safeParse({})
    expect(result.success).toBe(false)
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
})

describe('CaseManifest', () => {
  it('приема валиден manifest', () => {
    const parsed = caseManifestSchema.parse(validManifest)
    expect(parsed.id).toBe('perfect-neighbor')
    expect(parsed.bundle?.bytes).toBe(123456)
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
