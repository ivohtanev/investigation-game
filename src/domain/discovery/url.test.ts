import { describe, expect, it } from 'vitest'
import type { WebPage } from '@/domain/content/schemas'
import { findWebPageInList, normalizeWebUrl } from './url'

const pages: WebPage[] = [
  {
    id: 'incident',
    url: 'https://records.example/incident/2023-0602-4b',
    title: 'Инцидент',
    site: { name: 'Архив' },
    body: 'Текст.',
  },
  {
    id: 'admin',
    url: 'https://records.example/incident/2023-0602-4b/admin',
    aliases: ['https://records.example/incident/2023-0602-4b/panel/'],
    title: 'Админ',
    site: { name: 'Архив' },
    body: 'Текст.',
  },
]

describe('normalizeWebUrl', () => {
  it('strips the scheme, leading slashes and trailing slashes', () => {
    expect(normalizeWebUrl('  https://records.example/incident/4b/  ')).toBe(
      'records.example/incident/4b',
    )
    expect(normalizeWebUrl('//records.example/incident/4b')).toBe('records.example/incident/4b')
  })

  it('lowercases only the host and keeps the path case', () => {
    expect(normalizeWebUrl('HTTPS://RECORDS.example/Incident/4B')).toBe(
      'records.example/Incident/4B',
    )
  })

  it('returns an empty string for empty input', () => {
    expect(normalizeWebUrl('   ')).toBe('')
  })
})

describe('findWebPageInList', () => {
  it('matches canonical URLs after normalization', () => {
    expect(findWebPageInList(pages, 'records.example/incident/2023-0602-4b/')?.id).toBe('incident')
  })

  it('matches aliases', () => {
    expect(
      findWebPageInList(pages, 'https://records.example/incident/2023-0602-4b/panel')?.id,
    ).toBe('admin')
  })

  it('does not match a near miss or prefix', () => {
    expect(findWebPageInList(pages, 'records.example/incident/2023-0602-4b/adm')).toBeUndefined()
    expect(findWebPageInList(pages, '')).toBeUndefined()
  })
})
