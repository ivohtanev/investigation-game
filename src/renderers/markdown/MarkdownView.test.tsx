import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CaseContent } from '@/domain/content/loader'
import { CaseContentContext } from '@/domain/content/useCaseContent'
import { MarkdownView } from './MarkdownView'

const content = {
  assetUrl: (path: string) => path,
} as CaseContent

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

describe('MarkdownView', () => {
  it('keeps colons in text and does not nest block elements inside paragraphs', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const { container } = render(
      <CaseContentContext.Provider value={content}>
        <MarkdownView>{body}</MarkdownView>
      </CaseContentContext.Provider>,
    )

    const aside = container.querySelector('aside')
    expect(aside?.textContent).toContain('20:54')
    expect(aside?.textContent).toContain('21:01')
    expect(container.querySelector('p div')).toBeNull()
    expect(errorSpy).not.toHaveBeenCalled()
  })
})
