import { z } from 'zod'
import { findWebPageInList, normalizeWebUrl } from '@/domain/discovery/url'
import type {
  AudioClip,
  CaseManifest,
  CaseSolution,
  Character,
  Document,
  EmailThread,
  Gate,
  WebPage,
} from './schemas'
import { caseManifestSchema } from './schemas'
import {
  parseAudioClipData,
  parseCharacterData,
  parseDocumentSource,
  parseEmailThreadSource,
  parseGateData,
  parseSolutionData,
  parseWebPageSource,
} from './parse'
import { collectEvidence, type Evidence } from '@/domain/investigation/evidence'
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
  contentSchemaVersion: z.literal(2),
  documents: z.array(z.string().min(1)),
  emails: z.array(z.string().min(1)),
  pages: z.array(z.string().min(1)),
  characters: z.array(z.string().min(1)),
  audio: z.array(z.string().min(1)).default([]),
  gates: z.array(z.string().min(1)).default([]),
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
  audio: readonly AudioClip[]
  gates: readonly Gate[]
  evidence: readonly Evidence[]
  solution?: CaseSolution
  story?: StoryBundle
  documentsById: ReadonlyMap<string, Document>
  emailsById: ReadonlyMap<string, EmailThread>
  pagesById: ReadonlyMap<string, WebPage>
  charactersById: ReadonlyMap<string, Character>
  audioById: ReadonlyMap<string, AudioClip>
  gatesById: ReadonlyMap<string, Gate>
  evidenceById: ReadonlyMap<string, Evidence>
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

  const [manifestData, documents, emails, pages, characters, audio, gates] = await Promise.all([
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
    Promise.all(
      index.audio.map(async (id) =>
        parseAudioClipData(id, await fetchJson(`${baseUrl}/audio/${id}.json`)),
      ),
    ),
    Promise.all(
      index.gates.map(async (id) =>
        parseGateData(id, await fetchJson(`${baseUrl}/gates/${id}.json`)),
      ),
    ),
  ])

  const manifest = caseManifestSchema.parse(manifestData)
  const solution = manifest.solutionId
    ? parseSolutionData(
        manifest.solutionId,
        await fetchJson(`${baseUrl}/solution/${manifest.solutionId}.json`),
      )
    : undefined
  const story = index.story
    ? storyBundleSchema.parse(await fetchJson(`${baseUrl}/story/story.json`))
    : undefined
  const evidence = collectEvidence([
    ...documents.map((document) => ({
      type: 'document' as const,
      id: document.id,
      body: document.body,
    })),
    ...pages.map((page) => ({ type: 'page' as const, id: page.id, body: page.body })),
  ])

  return {
    caseId,
    baseUrl,
    manifest,
    documents,
    emails,
    pages,
    characters,
    audio,
    gates,
    evidence,
    solution,
    story,
    documentsById: new Map(documents.map((document) => [document.id, document])),
    emailsById: new Map(emails.map((thread) => [thread.id, thread])),
    pagesById: new Map(pages.map((page) => [page.id, page])),
    charactersById: new Map(characters.map((character) => [character.id, character])),
    audioById: new Map(audio.map((clip) => [clip.id, clip])),
    gatesById: new Map(gates.map((gate) => [gate.id, gate])),
    evidenceById: new Map(evidence.map((item) => [item.id, item])),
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
  return findWebPageInList(content.pages, url)
}

export { normalizeWebUrl }
