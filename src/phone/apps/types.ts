import type { ComponentType, LazyExoticComponent } from 'react'

export type PhoneAppIconName = 'email' | 'browser' | 'gallery' | 'files' | 'contacts' | 'settings'

/**
 * Metadata for a phone application (ARCHITECTURE §7.3, v2).
 */
export type PhoneApp = {
  id: string
  name: string
  icon: PhoneAppIconName
  component: LazyExoticComponent<ComponentType>
  defaultRoute: string
}
