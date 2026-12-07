/**
 * Evidence authored inside case content (ARCHITECTURE §12.3).
 *
 * Evidence lives next to the document or web page that describes it:
 *
 *   :::evidence{id="ev-door" title="Входната врата"}
 *   Две огнестрелни следи на различна височина.
 *   :::
 *
 * The loader collects these blocks into an evidence catalogue. The player adds
 * an item to the board explicitly; reading a document alone never does it.
 */

export type EvidenceSourceType = 'document' | 'page'

export type EvidenceSourceRef = {
  type: EvidenceSourceType
  id: string
}

export type EvidenceKind = 'document' | 'photo' | 'testimony' | 'digital' | 'physical'

export type Evidence = {
  id: string
  title: string
  summary: string
  kind: EvidenceKind
  sourceRefs: EvidenceSourceRef[]
}

export type EvidenceSource = {
  type: EvidenceSourceType
  id: string
  body: string
}

const EVIDENCE_KINDS: readonly EvidenceKind[] = [
  'document',
  'photo',
  'testimony',
  'digital',
  'physical',
]

const EVIDENCE_BLOCK = /:::evidence\{([^}]*)\}[ \t]*\r?\n([\s\S]*?)\r?\n:::/g
const ATTRIBUTE = /([a-zA-Z0-9_-]+)="([^"]*)"/g

function parseAttributes(raw: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const [, key, value] = match
    if (key && value !== undefined) {
      attributes[key] = value
    }
  }
  return attributes
}

/** Plain text for a board card; the full markdown stays in the source document. */
export function evidenceSummary(body: string): string {
  return body
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function evidenceKind(value: string | undefined): EvidenceKind {
  return value && (EVIDENCE_KINDS as readonly string[]).includes(value)
    ? (value as EvidenceKind)
    : 'physical'
}

export function parseEvidenceBlocks(source: EvidenceSource): Evidence[] {
  const evidence: Evidence[] = []

  for (const match of source.body.matchAll(EVIDENCE_BLOCK)) {
    const attributes = parseAttributes(match[1] ?? '')
    const id = attributes['id']?.trim()
    const title = attributes['title']?.trim()

    if (!id || !title) {
      continue
    }

    evidence.push({
      id,
      title,
      summary: evidenceSummary(match[2] ?? ''),
      kind: evidenceKind(attributes['kind']),
      sourceRefs: [{ type: source.type, id: source.id }],
    })
  }

  return evidence
}

/**
 * Collects evidence from every source in authoring order. The same ID may be
 * described in more than one document; the first description wins and the
 * remaining sources are attached to it.
 */
export function collectEvidence(sources: readonly EvidenceSource[]): Evidence[] {
  const byId = new Map<string, Evidence>()

  for (const source of sources) {
    for (const item of parseEvidenceBlocks(source)) {
      const existing = byId.get(item.id)
      if (!existing) {
        byId.set(item.id, item)
        continue
      }

      const alreadyLinked = existing.sourceRefs.some(
        (ref) => ref.type === source.type && ref.id === source.id,
      )
      if (!alreadyLinked) {
        existing.sourceRefs.push({ type: source.type, id: source.id })
      }
    }
  }

  return [...byId.values()]
}
