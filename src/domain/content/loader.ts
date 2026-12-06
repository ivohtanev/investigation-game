import { z } from 'zod'
import type { CaseManifest, Character, Document, EmailThread, WebPage } from './schemas'
import { caseManifestSchema } from './schemas'
import {
  parseCharacterData,
  parseDocumentSource,
  parseEmailThreadSource,
  parseWebPageSource,
} from './parse'
import { storyBundleSchema, type Scene, type StoryBundle } from './storySchemas'

/**
 * Case content loader (ARCHITECTURE §14).
 *
 * The authoring sources live in `cases/<id>/`. `npm run case:pack` validates
 * them and writes a demo bundle to `public/cases/<id>/`; the browser only ever
 * reads that bundle through this loader.
 */

const indexSchema = z.object({
  caseId: z.string().min(1),
  contentSchemaVersion: z.literal(1),
  documents: z.array(z.string().min(1)),
  emails: z.array(z.string().min(1)),
  pages: z.array(z.string().min(1)),
  characters: z.array(z.string().min(1)),
  story: z.boolean().optional(),
})

export type CaseIndex = z.infer<typeof indexSchema>

export type CaseContent = {
  caseId: string
  baseUrl: string
  manifest: CaseManifest
  documents: readonly Document[]
  emails: readonly EmailThread[]
  pages: readonly WebPage[]
  characters: readonly Character[]
  story?: StoryBundle
  documentsById: ReadonlyMap<string, Document>
  emailsById: ReadonlyMap<string, EmailThread>
  pagesById: ReadonlyMap<string, WebPage>
  charactersById: ReadonlyMap<string, Character>
  scenesById: ReadonlyMap<string, Scene>
  assetUrl: (path: string) => string
}

const contentCache = new Map<string, Promise<CaseContent>>()

export function caseBaseUrl(caseId: string): string {
  const root = import.meta.env.BASE_URL.replace(/\/$/, '')
  return `${root}/cases/${encodeURIComponent(caseId)}`
}

export function loadCaseContent(
  caseId: string,
  baseUrl = caseBaseUrl(caseId),
): Promise<CaseContent> {
  const cacheKey = `${baseUrl}::${caseId}`
  const cached = contentCache.get(cacheKey)
  if (cached) {
    return cached
  }

  const pending = loadCaseContentUncached(caseId, baseUrl).catch((error: unknown) => {
    contentCache.delete(cacheKey)
    throw error
  })

  contentCache.set(cacheKey, pending)
  return pending
}

export function clearCaseContentCache(): void {
  contentCache.clear()
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) {
    throw new Error(`Неуспешно зареждане на ${url} (HTTP ${response.status})`)
  }
  return response.text()
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) {
    throw new Error(`Неуспешно зареждане на ${url} (HTTP ${response.status})`)
  }
  return response.json()
}

async function loadCaseContentUncached(caseId: string, baseUrl: string): Promise<CaseContent> {
  const index = indexSchema.parse(await fetchJson(`${baseUrl}/index.json`))

  if (index.caseId !== caseId) {
    throw new Error(
      `Content index belongs to "${index.caseId}", but the route requested "${caseId}"`,
    )
  }

  const [manifestData, documents, emails, pages, characters] = await Promise.all([
    fetchJson(`${baseUrl}/case.json`),
    Promise.all(
      index.documents.map(async (id) =>
        parseDocumentSource(id, await fetchText(`${baseUrl}/documents/${id}.md`)),
      ),
    ),
    Promise.all(
      index.emails.map(async (id) =>
        parseEmailThreadSource(id, await fetchText(`${baseUrl}/emails/${id}.md`)),
      ),
    ),
    Promise.all(
      index.pages.map(async (id) =>
        parseWebPageSource(id, await fetchText(`${baseUrl}/web/${id}.md`)),
      ),
    ),
    Promise.all(
      index.characters.map(async (id) =>
        parseCharacterData(id, await fetchJson(`${baseUrl}/characters/${id}.json`)),
      ),
    ),
  ])

  const manifest = caseManifestSchema.parse(manifestData)
  const story = index.story
    ? storyBundleSchema.parse(await fetchJson(`${baseUrl}/story/story.json`))
    : undefined

  return {
    caseId,
    baseUrl,
    manifest,
    documents,
    emails,
    pages,
    characters,
    story,
    documentsById: new Map(documents.map((document) => [document.id, document])),
    emailsById: new Map(emails.map((thread) => [thread.id, thread])),
    pagesById: new Map(pages.map((page) => [page.id, page])),
    charactersById: new Map(characters.map((character) => [character.id, character])),
    scenesById: new Map((story?.scenes ?? []).map((scene) => [scene.id, scene])),
    assetUrl: (path: string) => resolveAssetUrl(baseUrl, path),
  }
}

export function resolveAssetUrl(baseUrl: string, path: string): string {
  if (/^(?:https?:|data:|blob:)/.test(path)) {
    return path
  }
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\.?\//, '')}`
}

export function findWebPageByUrl(content: CaseContent, url: string): WebPage | undefined {
  const target = normalizeWebUrl(url)
  return content.pages.find((page) => normalizeWebUrl(page.url) === target)
}

export function normalizeWebUrl(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')
}
