import { lazy } from 'react'
import type { PhoneApp } from './types'

const PlaceholderApp = lazy(() => import('./PlaceholderApp'))

/**
 * M1 app registry.
 *
 * Every entry is a stub that renders PlaceholderApp. Real applications replace
 * the lazy component in M2 without changing the registry contract or the home
 * screen. `initiallyUnlocked` mirrors the future story-driven unlocks; only
 * Settings is usable in the Core UI milestone.
 */
export const PHONE_APPS: readonly PhoneApp[] = [
  {
    id: 'email',
    name: 'Имейл',
    icon: 'email',
    component: PlaceholderApp,
    defaultRoute: 'inbox',
    initiallyUnlocked: false,
  },
  {
    id: 'browser',
    name: 'Браузър',
    icon: 'browser',
    component: PlaceholderApp,
    defaultRoute: 'start',
    initiallyUnlocked: false,
  },
  {
    id: 'gallery',
    name: 'Галерия',
    icon: 'gallery',
    component: PlaceholderApp,
    defaultRoute: 'all',
    initiallyUnlocked: false,
  },
  {
    id: 'files',
    name: 'Файлове',
    icon: 'files',
    component: PlaceholderApp,
    defaultRoute: 'root',
    initiallyUnlocked: false,
  },
  {
    id: 'contacts',
    name: 'Контакти',
    icon: 'contacts',
    component: PlaceholderApp,
    defaultRoute: 'all',
    initiallyUnlocked: false,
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
