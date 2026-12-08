import { describe, expect, it } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { WebPage } from '@/domain/content/schemas'
import type { BrowserBookmark } from '@/domain/game/types'
import { buildBookmarkEntries, compactUrl } from './bookmarks'

function page(
  id: string,
  url: string,
  title: string,
  siteName: string,
  aliases?: string[],
): WebPage {
  return {
    id,
    url,
    title,
    site: { name: siteName },
    body: '',
    ...(aliases ? { aliases } : {}),
  }
}

const records = page(
  'records',
  'https://records.example/incident/1',
  'Доклад за инцидент',
  'Окръжни архиви',
  ['https://records.example'],
)
const herald = page('herald', 'https://herald.example/story/1', 'Статия', 'Бел Кънтри Хералд', [
  'https://herald.example',
])
const admin = page('admin', 'https://records.example/admin', 'Вътрешен архив', 'Окръжни архиви')

const content = {
  manifest: {
    bookmarks: [
      { label: 'Окръжни архиви', url: 'https://records.example' },
      { label: 'Бел Кънтри Хералд', url: 'https://herald.example' },
    ],
  },
  pages: [records, herald, admin],
} as unknown as CaseContent

describe('buildBookmarkEntries', () => {
  it('keeps authored short main-site addresses and merges matching deep links', () => {
    const discovered: BrowserBookmark[] = [
      { url: records.url, label: 'Доклад', siteName: 'Окръжни архиви' },
      { url: herald.url, label: 'Статия', siteName: 'Бел Кънтри Хералд' },
    ]

    const entries = buildBookmarkEntries(content, discovered)

    expect(entries.map((entry) => entry.url)).toEqual([
      'https://records.example',
      'https://herald.example',
    ])
    expect(entries.map((entry) => entry.label)).toEqual(['Окръжни архиви', 'Бел Кънтри Хералд'])
  })

  it('adds newly discovered links after the main sites', () => {
    const entries = buildBookmarkEntries(content, [
      { url: admin.url, label: 'Вътрешен архив', siteName: 'Окръжни архиви' },
    ])

    expect(entries).toHaveLength(3)
    expect(entries[2]).toMatchObject({
      url: admin.url,
      label: 'Вътрешен архив',
      siteName: 'Окръжни архиви',
    })
  })

  it('compacts a URL for the phone screen', () => {
    expect(compactUrl('https://records.example/incident/1')).toBe('records.example/incident/1')
  })
})
