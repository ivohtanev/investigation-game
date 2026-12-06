import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useGameStore } from '@/domain/game/store'
import { getPhoneApp, isPhoneAppAvailable } from '@/phone/apps/registry'
import { LockScreen } from '@/phone/lock/LockScreen'
import type { LockNotification } from '@/phone/lock/types'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { useDeviceClock } from './deviceClock'
import { StatusBar } from './StatusBar'
import styles from './PhoneShell.module.css'

/**
 * M1 placeholder notification so the lock screen has a real, tappable item.
 * Story-driven notifications replace this in M3.
 */
const M1_LOCK_NOTIFICATIONS: readonly LockNotification[] = [
  {
    id: 'm1-settings',
    title: 'Телефонът е готов',
    body: 'Отворете настройките, за да продължите.',
    appId: 'settings',
  },
]

/**
 * Device frame and phone session state.
 *
 * Lock state is ephemeral and deliberately local to the phone session. The
 * route remains the source of truth for "where am I"; React Router owns
 * browser history.
 */
export function PhoneShell() {
  const { caseId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const now = useDeviceClock()
  const [locked, setLocked] = useState(true)
  const unlockedAppIds = useGameStore((state) => state.game.phone.unlockedApps)

  const safeCaseId = caseId ?? ''
  const { goHome, openApp } = usePhoneNavigation(safeCaseId)
  const homePath = paths.phoneHome(safeCaseId)
  const isHome = location.pathname === homePath
  const isApp = !isHome && location.pathname.startsWith(`${paths.phoneRoot(safeCaseId)}/`)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }

      if (locked) {
        navigate(paths.caseDesk(safeCaseId), { replace: true })
        return
      }

      if (isApp) {
        goHome()
        return
      }

      setLocked(true)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goHome, isApp, locked, navigate, safeCaseId])

  if (!caseId) {
    return null
  }

  const openNotification = (notification: LockNotification) => {
    setLocked(false)

    if (!notification.appId) {
      return
    }

    const app = getPhoneApp(notification.appId)
    if (!app || !isPhoneAppAvailable(app, unlockedAppIds)) {
      return
    }

    if (notification.route) {
      navigate(paths.phoneApp(caseId, app.id, notification.route), {
        state: { phoneDirection: 'forward', phoneFrom: 'home' },
      })
      return
    }

    openApp(app)
  }

  return (
    <main className={styles.screen}>
      <header className={styles.chrome}>
        <button
          type="button"
          className={styles.exit}
          onClick={() => navigate(paths.caseDesk(caseId), { replace: true })}
        >
          <span aria-hidden="true">←</span> Към бюрото
        </button>
        <span className={styles.chromeTitle}>Телефон</span>
        <span className={styles.chromeStatus}>{locked ? 'Заключен' : 'Активен'}</span>
      </header>

      <div className={styles.deviceWrap}>
        <div className={styles.device}>
          <span className={styles.notch} aria-hidden="true" />
          <div className={styles.aurora} aria-hidden="true" />
          <StatusBar now={now} />

          <div className={styles.screenContent}>
            {locked ? (
              <LockScreen
                now={now}
                notifications={M1_LOCK_NOTIFICATIONS}
                onUnlock={() => setLocked(false)}
                onOpenNotification={openNotification}
              />
            ) : (
              <Outlet />
            )}
          </div>

          <button
            type="button"
            className={styles.homeIndicator}
            onClick={() => {
              if (!locked) {
                goHome()
              }
            }}
            aria-label="Начален екран"
            aria-disabled={locked}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
    </main>
  )
}
