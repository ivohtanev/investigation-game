import { parse as parseYaml } from 'yaml'

/**
 * Minimal frontmatter reader shared by the browser loader and the authoring
 * scripts. It accepts a leading `---` block and returns the YAML data plus the
 * remaining Markdown body.
 */
export type Frontmatter = {
  data: Record<string, unknown>
  body: string
}

export function parseFrontmatter(source: string): Frontmatter {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')

  if (!normalized.startsWith('---\n')) {
    return { data: {}, body: normalized }
  }

  const closingIndex = normalized.indexOf('\n---', 4)
  if (closingIndex === -1) {
    throw new Error('Frontmatter is missing its closing --- delimiter')
  }

  const yamlSource = normalized.slice(4, closingIndex)
  const afterDelimiter = normalized.slice(closingIndex + 4)
  if (afterDelimiter !== '' && !afterDelimiter.startsWith('\n')) {
    throw new Error('Unexpected content after the frontmatter delimiter')
  }

  const parsed = parseYaml(yamlSource)
  if (parsed === null || parsed === undefined) {
    return { data: {}, body: afterDelimiter.replace(/^\n/, '') }
  }
  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Frontmatter must be a YAML mapping')
  }

  return {
    data: parsed as Record<string, unknown>,
    body: afterDelimiter.replace(/^\n/, ''),
  }
}
