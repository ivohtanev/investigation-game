import type { ComponentType, LazyExoticComponent } from 'react'

export type PhoneAppIconName = 'email' | 'browser' | 'gallery' | 'files' | 'contacts' | 'settings'

/**
 * Metadata for a phone application.
 *
 * The component is lazy so the registry can describe applications that are not
 * bundled into the initial screen (ARCHITECTURE §7.3).
 */
export type PhoneApp = {
  id: string
  name: string
  icon: PhoneAppIconName
  component: LazyExoticComponent<ComponentType>
  defaultRoute: string
  initiallyUnlocked: boolean
}
