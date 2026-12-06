import { lazy } from 'react'
import { describe, expect, it } from 'vitest'
import { getPhoneApp, isPhoneAppAvailable, PHONE_APPS } from './registry'
import type { PhoneApp } from './types'

describe('phone app registry', () => {
  it('has unique ids and default routes', () => {
    const ids = PHONE_APPS.map((app) => app.id)
    expect(new Set(ids).size).toBe(ids.length)

    for (const app of PHONE_APPS) {
      expect(app.defaultRoute.length).toBeGreaterThan(0)
      expect(getPhoneApp(app.id)).toBe(app)
    }
  })

  it('unlocks initially available apps without game state', () => {
    const settings = getPhoneApp('settings')
    expect(settings).toBeDefined()
    expect(settings ? isPhoneAppAvailable(settings, []) : false).toBe(true)
  })

  it('requires an unlock for story-gated apps', () => {
    const gated: PhoneApp = {
      id: 'gated',
      name: 'Заключено',
      icon: 'contacts',
      component: lazy(() => import('./PlaceholderApp')),
      defaultRoute: 'home',
      initiallyUnlocked: false,
    }

    expect(isPhoneAppAvailable(gated, [])).toBe(false)
    expect(isPhoneAppAvailable(gated, ['gated'])).toBe(true)
  })

  it('returns undefined for unknown apps', () => {
    expect(getPhoneApp('unknown')).toBeUndefined()
    expect(getPhoneApp(undefined)).toBeUndefined()
  })
})
