import { useRef } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useGameStore } from '@/domain/game/store'
import { AppIcon } from '@/phone/apps/AppIcon'
import { isPhoneAppAvailable, PHONE_APPS } from '@/phone/apps/registry'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { useScreenFocus } from '@/phone/navigation/useScreenFocus'
import { useScrollRestoration } from '@/phone/navigation/useScrollRestoration'
import { formatDeviceDate, useDeviceClock } from '@/phone/shell/deviceClock'
import styles from './PhoneHomeScreen.module.css'

export function PhoneHomeScreen() {
  const { caseId } = useParams()
  const location = useLocation()
  const now = useDeviceClock()
  const unlockedAppIds = useGameStore((state) => state.game.phone.unlockedApps)
  const safeCaseId = caseId ?? ''
  const { openApp } = usePhoneNavigation(safeCaseId)
  const screenRef = useRef<HTMLElement>(null)

  useScreenFocus(screenRef, location.key)
  useScrollRestoration(screenRef, location.key)

  if (!caseId) {
    return null
  }

  return (
    <section ref={screenRef} tabIndex={-1} className={styles.screen} aria-label="Начален екран">
      <h1 className={styles.srOnly}>Начален екран</h1>

      <div className={styles.widget}>
        <p className={styles.widgetDate}>{formatDeviceDate(now)}</p>
        <p className={styles.widgetHint}>Всичко необходимо е на едно място.</p>
      </div>

      <div className={styles.grid}>
        {PHONE_APPS.map((app) => {
          const available = isPhoneAppAvailable(app, unlockedAppIds)
          const label = available ? `Отвори ${app.name}` : `${app.name} (заключено)`

          return (
            <button
              key={app.id}
              type="button"
              className={styles.appButton}
              onClick={() => {
                if (available) {
                  openApp(app)
                }
              }}
              disabled={!available}
              aria-label={label}
            >
              <span className={styles.iconWrap}>
                <AppIcon name={app.icon} />
                {!available && (
                  <span className={styles.lock} aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="6" y="10.5" width="12" height="9" rx="2" />
                      <path d="M8.8 10.5V8a3.2 3.2 0 0 1 6.4 0v2.5" strokeLinecap="round" />
                    </svg>
                  </span>
                )}
              </span>
              <span className={styles.appName}>{app.name}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
