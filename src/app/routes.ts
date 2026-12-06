/**
 * Route table for the application.
 *
 * React Router is the single owner of browser history (ARCHITECTURE §7.2).
 * Phone navigation must only build paths through these helpers; it must not
 * keep a parallel history stack.
 */

/** Placeholder case used until the Content System (M2) ships a real fixture. */
export const DEMO_CASE_ID = 'perfect-neighbor'

function caseRoot(caseId: string): string {
  return `/case/${encodeURIComponent(caseId)}`
}

export const paths = {
  boot: '/',
  menu: '/menu',
  caseDesk: (caseId: string) => `${caseRoot(caseId)}/desk`,
  phoneRoot: (caseId: string) => `${caseRoot(caseId)}/phone`,
  phoneHome: (caseId: string) => `${caseRoot(caseId)}/phone/home`,
  phoneApp: (caseId: string, appId: string, defaultRoute = '') => {
    const suffix = defaultRoute ? `/${defaultRoute}` : ''
    return `${caseRoot(caseId)}/phone/${encodeURIComponent(appId)}${suffix}`
  },
} as const
