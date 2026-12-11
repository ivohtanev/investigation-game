import { z } from 'zod'
import { idSchema, semverSchema } from './schemas'

/**
 * Local case catalogue (ARCHITECTURE §12, interim M6 shape).
 *
 * `npm run case:pack` writes `public/cases/index.json` next to the packed case
 * folders. The menu reads it to let the player pick a case; the future remote
 * registry can replace the source without changing the menu contract.
 */

export const caseSummarySchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  description: z.string(),
  version: semverSchema,
  defaultLocale: z.string().min(2),
})

export type CaseSummary = z.infer<typeof caseSummarySchema>

export const caseCatalogSchema = z.object({
  catalogSchemaVersion: z.literal(1),
  cases: z.array(caseSummarySchema).min(1),
})

export type CaseCatalog = z.infer<typeof caseCatalogSchema>

export function caseCatalogUrl(): string {
  const root = import.meta.env.BASE_URL.replace(/\/$/, '')
  return `${root}/cases/index.json`
}

export async function loadCaseCatalog(): Promise<readonly CaseSummary[]> {
  const response = await fetch(caseCatalogUrl(), { cache: 'no-cache' })
  if (!response.ok) {
    throw new Error(`Каталогът на случаите не се зареди (HTTP ${response.status})`)
  }

  const catalog = caseCatalogSchema.parse(await response.json())
  return catalog.cases
}
