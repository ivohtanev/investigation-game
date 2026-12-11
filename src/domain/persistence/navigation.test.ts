import { describe, expect, it } from 'vitest'
import { navigationFromPath, routeForNavigation } from './navigation'

describe('save navigation', () => {
  it('maps desk and phone locations to a snapshot', () => {
    expect(navigationFromPath('demo', '/case/demo/desk')).toEqual({ mode: 'desk' })
    expect(navigationFromPath('demo', '/case/demo/phone/home')).toEqual({ mode: 'phone' })
    expect(navigationFromPath('demo', '/case/demo/phone')).toEqual({ mode: 'phone' })
    expect(navigationFromPath('demo', '/case/demo/phone/email/inbox')).toEqual({
      mode: 'phone',
      phoneAppId: 'email',
      phoneRoute: 'inbox',
    })
    expect(navigationFromPath('demo', '/case/demo/phone/browser/records/4b')).toEqual({
      mode: 'phone',
      phoneAppId: 'browser',
      phoneRoute: 'records/4b',
    })
  })

  it('resolves saved snapshots to routes', () => {
    expect(routeForNavigation('demo', { mode: 'desk' })).toBe('/case/demo/desk')
    expect(routeForNavigation('demo', { mode: 'phone' })).toBe('/case/demo/phone/home')
    expect(
      routeForNavigation('demo', { mode: 'phone', phoneAppId: 'email', phoneRoute: 'inbox' }),
    ).toBe('/case/demo/phone/email/inbox')
  })

  it('uses the app default route when none was saved', () => {
    expect(routeForNavigation('demo', { mode: 'phone', phoneAppId: 'browser' })).toBe(
      '/case/demo/phone/browser/start',
    )
  })

  it('falls back to the desk for removed apps and board mode', () => {
    expect(routeForNavigation('demo', { mode: 'phone', phoneAppId: 'removed-app' })).toBe(
      '/case/demo/desk',
    )
    expect(routeForNavigation('demo', { mode: 'board' })).toBe('/case/demo/desk')
  })
})
