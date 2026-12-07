import { describe, expect, it } from 'vitest'
import { getPhoneApp, PHONE_APPS } from './registry'

describe('phone app registry', () => {
  it('has unique ids and default routes', () => {
    const ids = PHONE_APPS.map((app) => app.id)
    expect(new Set(ids).size).toBe(ids.length)

    for (const app of PHONE_APPS) {
      expect(app.defaultRoute.length).toBeGreaterThan(0)
      expect(getPhoneApp(app.id)).toBe(app)
    }
  })

  it('exposes every registered app without unlock state', () => {
    expect(PHONE_APPS.map((app) => app.id).sort()).toEqual([
      'browser',
      'contacts',
      'email',
      'files',
      'gallery',
      'settings',
    ])

    for (const app of PHONE_APPS) {
      expect(app).not.toHaveProperty('initiallyUnlocked')
    }
  })

  it('returns undefined for unknown apps', () => {
    expect(getPhoneApp('unknown')).toBeUndefined()
    expect(getPhoneApp(undefined)).toBeUndefined()
  })
})
