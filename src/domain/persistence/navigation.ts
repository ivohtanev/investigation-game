import { paths } from '@/app/routes'
import { getPhoneApp } from '@/phone/apps/registry'
import type { SaveNavigation } from './types'

/**
 * Maps React Router locations to the navigation snapshot stored in a save and
 * back. Navigation belongs to session state: the game engine never sees it.
 */
export function navigationFromPath(caseId: string, pathname: string): SaveNavigation {
  const phoneRoot = paths.phoneRoot(caseId)
  if (pathname === phoneRoot || pathname.startsWith(`${phoneRoot}/`)) {
    const rest = pathname.slice(phoneRoot.length).replace(/^\/+|\/+$/g, '')
    if (!rest || rest === 'home') {
      return { mode: 'phone' }
    }

    const [rawAppId, ...routeParts] = rest.split('/')
    const appId = rawAppId ? decodeURIComponent(rawAppId) : ''
    const route = routeParts.join('/')
    return {
      mode: 'phone',
      ...(appId ? { phoneAppId: appId } : {}),
      ...(route ? { phoneRoute: route } : {}),
    }
  }

  return { mode: 'desk' }
}

/**
 * Resolves a saved navigation snapshot to a route.
 *
 * A phone app that no longer exists falls back to the desk instead of a broken
 * deep link (ARCHITECTURE §13.3, replay protection rule 6).
 */
export function routeForNavigation(caseId: string, navigation: SaveNavigation): string {
  if (navigation.mode !== 'phone') {
    return paths.caseDesk(caseId)
  }

  if (!navigation.phoneAppId) {
    return paths.phoneHome(caseId)
  }

  const app = getPhoneApp(navigation.phoneAppId)
  if (!app) {
    return paths.caseDesk(caseId)
  }

  return paths.phoneApp(caseId, app.id, navigation.phoneRoute ?? app.defaultRoute)
}
