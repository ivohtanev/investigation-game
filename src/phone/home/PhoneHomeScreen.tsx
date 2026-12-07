import { useRef } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { AppIcon } from '@/phone/apps/AppIcon'
import { PHONE_APPS } from '@/phone/apps/registry'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { useScreenFocus } from '@/phone/navigation/useScreenFocus'
import { useScrollRestoration } from '@/phone/navigation/useScrollRestoration'
import { formatDeviceDate, useDeviceClock } from '@/phone/shell/deviceClock'
import styles from './PhoneHomeScreen.module.css'

export function PhoneHomeScreen() {
  const { caseId } = useParams()
  const location = useLocation()
  const now = useDeviceClock()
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
        {PHONE_APPS.map((app) => (
          <button
            key={app.id}
            type="button"
            className={styles.appButton}
            onClick={() => openApp(app)}
            aria-label={`Отвори ${app.name}`}
          >
            <span className={styles.iconWrap}>
              <AppIcon name={app.icon} />
            </span>
            <span className={styles.appName}>{app.name}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
