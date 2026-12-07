import { lazy } from 'react'
import type { PhoneApp } from './types'

const PlaceholderApp = lazy(() => import('./PlaceholderApp'))
const EmailApp = lazy(() => import('./email/EmailApp'))
const BrowserApp = lazy(() => import('./browser/BrowserApp'))
const GalleryApp = lazy(() => import('./gallery/GalleryApp'))
const FilesApp = lazy(() => import('./files/FilesApp'))
const ContactsApp = lazy(() => import('./contacts/ContactsApp'))

/**
 * App registry (ARCHITECTURE §7.3, v2).
 * All registered phone apps are available from the start without artificial locks.
 */
export const PHONE_APPS: readonly PhoneApp[] = [
  {
    id: 'email',
    name: 'Имейл',
    icon: 'email',
    component: EmailApp,
    defaultRoute: 'inbox',
  },
  {
    id: 'browser',
    name: 'Браузър',
    icon: 'browser',
    component: BrowserApp,
    defaultRoute: 'start',
  },
  {
    id: 'gallery',
    name: 'Галерия',
    icon: 'gallery',
    component: GalleryApp,
    defaultRoute: 'all',
  },
  {
    id: 'files',
    name: 'Файлове',
    icon: 'files',
    component: FilesApp,
    defaultRoute: 'root',
  },
  {
    id: 'contacts',
    name: 'Контакти',
    icon: 'contacts',
    component: ContactsApp,
    defaultRoute: 'all',
  },
  {
    id: 'settings',
    name: 'Настройки',
    icon: 'settings',
    component: PlaceholderApp,
    defaultRoute: 'general',
  },
]

const appsById = new Map(PHONE_APPS.map((app) => [app.id, app]))

export function getPhoneApp(appId: string | undefined): PhoneApp | undefined {
  if (!appId) {
    return undefined
  }
  return appsById.get(appId)
}
