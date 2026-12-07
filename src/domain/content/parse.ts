import {
  audioClipSchema,
  caseSolutionSchema,
  characterSchema,
  documentSchema,
  emailThreadSchema,
  gateSchema,
  webPageSchema,
  type AudioClip,
  type CaseSolution,
  type Character,
  type Document,
  type EmailThread,
  type Gate,
  type WebPage,
} from './schemas'
import { parseFrontmatter } from './frontmatter'

/**
 * Parsers that turn authoring files into validated content models.
 *
 * The file name is the canonical ID. A mismatching `id` in frontmatter is a
 * build error rather than a silent override.
 */

function assertMatchingId(sourceId: string | undefined, fileId: string, fileLabel: string): void {
  if (sourceId !== undefined && sourceId !== fileId) {
    throw new Error(
      `${fileLabel}: frontmatter id "${sourceId}" does not match file name "${fileId}"`,
    )
  }
}

export function parseDocumentSource(id: string, source: string): Document {
  const { data, body } = parseFrontmatter(source)
  assertMatchingId(typeof data.id === 'string' ? data.id : undefined, id, `Document ${id}`)
  return documentSchema.parse({ ...data, id, body })
}

export function parseWebPageSource(id: string, source: string): WebPage {
  const { data, body } = parseFrontmatter(source)
  assertMatchingId(typeof data.id === 'string' ? data.id : undefined, id, `Web page ${id}`)
  return webPageSchema.parse({ ...data, id, body })
}

export function parseEmailThreadSource(id: string, source: string): EmailThread {
  const { data, body } = parseFrontmatter(source)
  assertMatchingId(typeof data.id === 'string' ? data.id : undefined, id, `Email thread ${id}`)

  if (body.trim().length > 0) {
    throw new Error(
      `Email thread ${id}: put message text in messages[].body, not below the frontmatter`,
    )
  }

  return emailThreadSchema.parse({ ...data, id })
}

function assertJsonObject(data: unknown, label: string): Record<string, unknown> {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error(`${label}: expected a JSON object`)
  }
  return data as Record<string, unknown>
}

export function parseCharacterData(id: string, data: unknown): Character {
  const record = assertJsonObject(data, `Character ${id}`)
  assertMatchingId(typeof record.id === 'string' ? record.id : undefined, id, `Character ${id}`)
  return characterSchema.parse({ ...record, id })
}

export function parseAudioClipData(id: string, data: unknown): AudioClip {
  const record = assertJsonObject(data, `Audio clip ${id}`)
  assertMatchingId(typeof record.id === 'string' ? record.id : undefined, id, `Audio clip ${id}`)
  return audioClipSchema.parse({ ...record, id })
}

export function parseGateData(id: string, data: unknown): Gate {
  const record = assertJsonObject(data, `Gate ${id}`)
  assertMatchingId(typeof record.id === 'string' ? record.id : undefined, id, `Gate ${id}`)
  return gateSchema.parse({ ...record, id })
}

export function parseSolutionData(id: string, data: unknown): CaseSolution {
  const record = assertJsonObject(data, `Solution ${id}`)
  assertMatchingId(typeof record.id === 'string' ? record.id : undefined, id, `Solution ${id}`)
  return caseSolutionSchema.parse({ ...record, id })
}
