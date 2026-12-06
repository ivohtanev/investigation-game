import { createContext, useContext } from 'react'
import type { CaseContent } from './loader'

export const CaseContentContext = createContext<CaseContent | null>(null)

/**
 * Reads the case content loaded by `CaseContentProvider`.
 *
 * Kept in a separate module so the provider file only exports a component and
 * stays compatible with React Fast Refresh.
 */
export function useCaseContent(): CaseContent {
  const content = useContext(CaseContentContext)
  if (!content) {
    throw new Error('useCaseContent must be used inside CaseContentProvider')
  }
  return content
}
