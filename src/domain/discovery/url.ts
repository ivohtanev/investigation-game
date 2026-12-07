import type { WebPage } from '@/domain/content/schemas'

/**
 * Normalizes a browser address or page URL for exact matching (ARCHITECTURE §10.1).
 *
 * The scheme (`http://` / `https://`), leading `//` and trailing slashes are
 * stripped. Only the host is lowercased; the path keeps its case because it is
 * part of the authored address. This makes typed addresses such as
 * `RECORDS.example/incident/4b/admin/` match canonical
 * `https://records.example/incident/4b/admin`.
 */
export function normalizeWebUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) {
    return ''
  }

  const withoutScheme = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
  const withoutLeadingSlashes = withoutScheme.replace(/^\/+/, '')
  const pathStart = withoutLeadingSlashes.indexOf('/')
  const host = pathStart === -1 ? withoutLeadingSlashes : withoutLeadingSlashes.slice(0, pathStart)
  const path = pathStart === -1 ? '' : withoutLeadingSlashes.slice(pathStart)

  return `${host.toLowerCase()}${path}`.replace(/\/+$/, '')
}

export function findWebPageInList(pages: readonly WebPage[], url: string): WebPage | undefined {
  const target = normalizeWebUrl(url)
  if (!target) {
    return undefined
  }

  return pages.find(
    (page) =>
      normalizeWebUrl(page.url) === target ||
      (page.aliases?.some((alias) => normalizeWebUrl(alias) === target) ?? false),
  )
}
