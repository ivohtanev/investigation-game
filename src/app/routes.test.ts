import { describe, expect, it } from 'vitest'
import { paths } from './routes'

describe('route helpers', () => {
  it('builds the case desk and phone routes', () => {
    expect(paths.caseDesk('case-1')).toBe('/case/case-1/desk')
    expect(paths.phoneRoot('case-1')).toBe('/case/case-1/phone')
    expect(paths.phoneHome('case-1')).toBe('/case/case-1/phone/home')
  })

  it('builds app routes with a default sub-route', () => {
    expect(paths.phoneApp('case-1', 'email', 'inbox')).toBe('/case/case-1/phone/email/inbox')
    expect(paths.phoneApp('case-1', 'settings')).toBe('/case/case-1/phone/settings')
  })

  it('encodes case and app identifiers', () => {
    expect(paths.phoneApp('case 1', 'mail box', 'inbox')).toBe(
      '/case/case%201/phone/mail%20box/inbox',
    )
  })
})
