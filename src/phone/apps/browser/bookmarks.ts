import type { CaseContent } from '@/domain/content/loader'
import { findWebPageByUrl, normalizeWebUrl } from '@/domain/content/loader'
import type { BrowserBookmark } from '@/domain/game/types'

export type BookmarkEntry = {
  key: string
  url: string
  label: string
  siteName?: string
}

/** Drops the scheme so bookmarked addresses fit the narrow phone screen. */
export function compactUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

/**
 * Merges authored main-site bookmarks with the URLs the player has discovered.
 *
 * Both lists can point at the same page through different addresses (for
 * example a short main-site alias and a long deep link), so entries are
 * de-duplicated by resolved page id. Authored bookmarks win and keep the short
 * address the player can type easily.
 */
export function buildBookmarkEntries(
  content: CaseContent,
  discovered: readonly BrowserBookmark[],
): BookmarkEntry[] {
  const entries: BookmarkEntry[] = []
  const seen = new Set<string>()

  const add = (url: string, label: string | undefined, siteName: string | undefined) => {
    const normalized = normalizeWebUrl(url)
    if (!normalized) {
      return
    }

    const page = findWebPageByUrl(content, url)
    const key = page ? `page:${page.id}` : `url:${normalized}`
    if (seen.has(key)) {
      return
    }

    const resolvedLabel = label?.trim() || page?.title || url
    const resolvedSite = siteName || page?.site.name
    seen.add(key)
    entries.push({
      key,
      url,
      label: resolvedLabel,
      ...(resolvedSite ? { siteName: resolvedSite } : {}),
    })
  }

  for (const bookmark of content.manifest.bookmarks ?? []) {
    add(bookmark.url, bookmark.label, undefined)
  }

  for (const bookmark of discovered) {
    add(bookmark.url, bookmark.label, bookmark.siteName)
  }

  return entries
}
