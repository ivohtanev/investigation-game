import { lazy } from 'react'
import type { PhoneApp } from './types'

const PlaceholderApp = lazy(() => import('./PlaceholderApp'))
const EmailApp = lazy(() => import('./email/EmailApp'))
const BrowserApp = lazy(() => import('./browser/BrowserApp'))
const GalleryApp = lazy(() => import('./gallery/GalleryApp'))
const FilesApp = lazy(() => import('./files/FilesApp'))
const ContactsApp = lazy(() => import('./contacts/ContactsApp'))

/**
 * App registry.
 *
 * The content apps are unlocked for the M2 demo so the fixture can be explored
 * without Story triggers. M3 replaces `initiallyUnlocked` with story-driven
 * unlocks; the registry contract does not change.
 */
export const PHONE_APPS: readonly PhoneApp[] = [
  {
    id: 'email',
    name: 'Имейл',
    icon: 'email',
    component: EmailApp,
    defaultRoute: 'inbox',
    initiallyUnlocked: true,
  },
  {
    id: 'browser',
    name: 'Браузър',
    icon: 'browser',
    component: BrowserApp,
    defaultRoute: 'start',
    initiallyUnlocked: true,
  },
  {
    id: 'gallery',
    name: 'Галерия',
    icon: 'gallery',
    component: GalleryApp,
    defaultRoute: 'all',
    initiallyUnlocked: true,
  },
  {
    id: 'files',
    name: 'Файлове',
    icon: 'files',
    component: FilesApp,
    defaultRoute: 'root',
    initiallyUnlocked: true,
  },
  {
    id: 'contacts',
    name: 'Контакти',
    icon: 'contacts',
    component: ContactsApp,
    defaultRoute: 'all',
    initiallyUnlocked: true,
  },
  {
    id: 'settings',
    name: 'Настройки',
    icon: 'settings',
    component: PlaceholderApp,
    defaultRoute: 'general',
    initiallyUnlocked: true,
  },
]

const appsById = new Map(PHONE_APPS.map((app) => [app.id, app]))

export function getPhoneApp(appId: string | undefined): PhoneApp | undefined {
  if (!appId) {
    return undefined
  }
  return appsById.get(appId)
}

export function isPhoneAppAvailable(app: PhoneApp, unlockedAppIds: readonly string[]): boolean {
  return app.initiallyUnlocked || unlockedAppIds.includes(app.id)
}
