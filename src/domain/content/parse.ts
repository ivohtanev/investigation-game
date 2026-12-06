import {
  characterSchema,
  documentSchema,
  emailThreadSchema,
  webPageSchema,
  type Character,
  type Document,
  type EmailThread,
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

export function parseCharacterData(id: string, data: unknown): Character {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error(`Character ${id}: expected a JSON object`)
  }

  const record = data as Record<string, unknown>
  assertMatchingId(typeof record.id === 'string' ? record.id : undefined, id, `Character ${id}`)
  return characterSchema.parse({ ...record, id })
}
