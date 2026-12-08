import { afterEach, describe, expect, it, vi } from 'vitest'
import { caseCatalogUrl, loadCaseCatalog } from './caseCatalog'

const catalog = {
  catalogSchemaVersion: 1,
  cases: [
    {
      id: 'perfect-neighbor',
      title: 'Перфектната съседка',
      description: 'Демонстрационен случай.',
      version: '0.4.0',
      defaultLocale: 'bg',
    },
    {
      id: 'seventh-exhibit',
      title: 'Седмият експонат',
      description: 'Изчезнала картина и мъртъв колекционер.',
      version: '0.1.0',
      defaultLocale: 'bg',
    },
  ],
}

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}): Response {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  } as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('loadCaseCatalog', () => {
  it('loads and validates the local case catalogue', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(catalog))
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadCaseCatalog()).resolves.toEqual(catalog.cases)
    expect(fetchMock).toHaveBeenCalledWith(caseCatalogUrl(), { cache: 'no-cache' })
  })

  it('rejects when the catalogue request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, { ok: false, status: 404 })))

    await expect(loadCaseCatalog()).rejects.toThrow('HTTP 404')
  })

  it('rejects a catalogue without cases', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ catalogSchemaVersion: 1, cases: [] })),
    )

    await expect(loadCaseCatalog()).rejects.toThrow()
  })
})
