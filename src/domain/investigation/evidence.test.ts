import { describe, expect, it } from 'vitest'
import { collectEvidence, evidenceSummary, parseEvidenceBlocks } from './evidence'

describe('parseEvidenceBlocks', () => {
  it('collects authored evidence with plain-text summaries', () => {
    const items = parseEvidenceBlocks({
      type: 'document',
      id: 'doc-report',
      body: `# Доклад

:::evidence{id="ev-door" title="Входната врата" kind="physical"}
Две **огнестрелни** следи и [снимка](https://example.test/photo).
:::
`,
    })

    expect(items).toEqual([
      {
        id: 'ev-door',
        title: 'Входната врата',
        summary: 'Две огнестрелни следи и снимка.',
        kind: 'physical',
        sourceRefs: [{ type: 'document', id: 'doc-report' }],
      },
    ])
  })

  it('ignores blocks without an id or title', () => {
    const items = parseEvidenceBlocks({
      type: 'page',
      id: 'page-a',
      body: `:::evidence{title="Без ID"}
Текст.
:::

:::evidence{id="ev-empty"}
Текст.
:::
`,
    })

    expect(items).toEqual([])
  })
})

describe('collectEvidence', () => {
  it('merges the same evidence described in more than one source', () => {
    const body = `:::evidence{id="ev-door" title="Вратата"}
Описание.
:::`

    const items = collectEvidence([
      { type: 'document', id: 'doc-a', body },
      { type: 'document', id: 'doc-b', body },
      { type: 'page', id: 'page-a', body },
    ])

    expect(items).toHaveLength(1)
    expect(items[0]?.sourceRefs).toEqual([
      { type: 'document', id: 'doc-a' },
      { type: 'document', id: 'doc-b' },
      { type: 'page', id: 'page-a' },
    ])
  })

  it('falls back to the physical kind for unknown values', () => {
    const items = collectEvidence([
      {
        type: 'document',
        id: 'doc-a',
        body: ':::evidence{id="ev-x" title="Улика" kind="unknown"}\nТекст.\n:::',
      },
    ])

    expect(items[0]?.kind).toBe('physical')
  })
})

describe('evidenceSummary', () => {
  it('collapses whitespace and strips markdown decoration', () => {
    expect(evidenceSummary('\n**Една**  улика\n\nс _детайли_.\n')).toBe('Една улика с детайли.')
  })
})
