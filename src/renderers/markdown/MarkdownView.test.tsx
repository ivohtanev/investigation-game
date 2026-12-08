import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import type { AudioClip } from '@/domain/content/schemas'
import type { Evidence } from '@/domain/investigation/evidence'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { MarkdownView } from './MarkdownView'

const audioClip: AudioClip = {
  id: 'audio-dispatch',
  title: 'Запис от диспечера',
  src: 'media/dispatch.ogg',
  captionsSrc: 'media/dispatch.vtt',
}

const evidence: Evidence = {
  id: 'ev-note',
  title: 'Бележка',
  summary: 'Описание.',
  kind: 'physical',
  sourceRefs: [{ type: 'document', id: 'doc-a' }],
}

const content = {
  audio: [audioClip],
  audioById: new Map([[audioClip.id, audioClip]]),
  gates: [],
  gatesById: new Map(),
  evidence: [evidence],
  evidenceById: new Map([[evidence.id, evidence]]),
  assetUrl: (path: string) => path,
} as unknown as CaseContent

const body = `## Събития по канала

| Час   | Подател     | Съдържание        |
| ----- | ----------- | ----------------- |
| 20:54 | Вивиан Марш | Оплакване         |

:::evidence{id="ev-call-gap" title="Празнина между обажданията"}
Между 20:54 и 21:01 няма записано обаждане.
:::

:::redact{until="flag:case-opened"}
Скрита бележка.
:::
`

function renderMarkdown(source: string) {
  return render(
    <CaseContentContext.Provider value={content}>
      <MarkdownView>{source}</MarkdownView>
    </CaseContentContext.Provider>,
  )
}

describe('MarkdownView', () => {
  it('keeps colons in text and does not nest block elements inside paragraphs', () => {
    useGameStore.getState().reset('demo')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const { container } = renderMarkdown(body)

    const aside = container.querySelector('aside')
    expect(aside?.textContent).toContain('20:54')
    expect(aside?.textContent).toContain('21:01')
    expect(container.querySelector('p div')).toBeNull()
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('renders an audio directive as the minimal audio player', () => {
    useGameStore.getState().reset('demo')
    const { container } = renderMarkdown(':::audio{id="audio-dispatch" caption="Канал 2"}\n:::')

    expect(container.querySelector('audio')?.getAttribute('src')).toBe('media/dispatch.ogg')
    expect(container.textContent).toContain('Канал 2')
    expect(container.textContent).toContain('Субтитри')
  })

  it('pins authored evidence to the board after an explicit action', async () => {
    useGameStore.getState().reset('demo')
    renderMarkdown(':::evidence{id="ev-note" title="Бележка"}\nОписание.\n:::')

    expect(useGameStore.getState().game.investigation.evidenceIds).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Закачи на дъската' }))

    expect(await screen.findByText('Закачено на дъската')).toBeInTheDocument()
    expect(useGameStore.getState().game.investigation.evidenceIds).toEqual(['ev-note'])
    expect(useGameStore.getState().game.investigation.pinned).toEqual([
      expect.objectContaining({ evidenceId: 'ev-note' }),
    ])
  })

  it('records a rendered web link as a browser bookmark', () => {
    useGameStore.getState().reset('demo')

    renderMarkdown('Виж [статията](https://example.com/news).')

    expect(useGameStore.getState().game.browser.bookmarks).toEqual([
      { url: 'https://example.com/news', label: 'статията' },
    ])
  })

  it('renders a photo grid of portrait figures', () => {
    useGameStore.getState().reset('demo')
    const { container } = renderMarkdown(
      [
        '::::photo-grid',
        ':::figure{src="media/portraits/a.svg" caption="Архив 01"}',
        ':::',
        '',
        ':::figure{src="media/portraits/b.svg" caption="Архив 02"}',
        ':::',
        '::::',
      ].join('\n'),
    )

    const figures = container.querySelectorAll('figure')
    expect(figures).toHaveLength(2)
    expect(container.querySelectorAll('figure img')).toHaveLength(2)
    expect(figures[0]?.textContent).toContain('Архив 01')
  })

  it('redacts content until its condition is satisfied', () => {
    useGameStore.getState().reset('demo')
    const first = renderMarkdown(':::redact{until="flag:case-opened"}\nСкрито.\n:::')
    expect(first.container.querySelector('[aria-label="Скрито до отключване"]')).not.toBeNull()
    first.unmount()

    useGameStore.getState().dispatch({ type: 'SET_FLAG', flag: 'case-opened', value: true })
    const second = renderMarkdown(':::redact{until="flag:case-opened"}\nСкрито.\n:::')
    expect(second.container.querySelector('[aria-label="Скрито до отключване"]')).toBeNull()
  })
})
