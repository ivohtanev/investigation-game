import type { PhoneAppIconName } from './types'
import styles from './AppIcon.module.css'

type AppIconProps = {
  name: PhoneAppIconName
}

/** Decorative, CSS-coloured icons for the phone home screen. */
export function AppIcon({ name }: AppIconProps) {
  return (
    <span className={`${styles.icon} ${styles[name]}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        {name === 'email' && (
          <>
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="m4 7 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {name === 'browser' && (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.7 9.5h16.6M3.7 14.5h16.6M12 3.5c2.2 2.3 3.4 5.2 3.4 8.5S14.2 18.2 12 20.5c-2.2-2.3-3.4-5.2-3.4-8.5S9.8 5.8 12 3.5Z" />
          </>
        )}
        {name === 'gallery' && (
          <>
            <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
            <circle cx="8.2" cy="9.3" r="1.7" fill="currentColor" stroke="none" />
            <path
              d="m5 17 4.5-4.6 3 2.7 2.4-2.3L19 17"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {name === 'files' && (
          <path
            d="M3.5 7.2c0-1.1.9-2 2-2h4l2 2h7c1.1 0 2 .9 2 2v8.4c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2V7.2Z"
            strokeLinejoin="round"
          />
        )}
        {name === 'contacts' && (
          <>
            <circle cx="12" cy="8.5" r="3.3" />
            <path d="M5.4 19.4c.6-3 3.2-5 6.6-5s6 2 6.6 5" strokeLinecap="round" />
          </>
        )}
        {name === 'settings' && (
          <>
            <circle cx="12" cy="12" r="3.1" />
            <path
              d="M12 3.7v2.2M12 18.1v2.2M20.3 12h-2.2M5.9 12H3.7M17.9 6.1l-1.6 1.6M7.7 16.3l-1.6 1.6M17.9 17.9l-1.6-1.6M7.7 7.7 6.1 6.1"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </span>
  )
}
