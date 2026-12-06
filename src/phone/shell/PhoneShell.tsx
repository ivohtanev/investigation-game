import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { LockScreen } from '@/phone/lock/LockScreen'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { useDeviceClock } from './deviceClock'
import { StatusBar } from './StatusBar'
import styles from './PhoneShell.module.css'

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

  const safeCaseId = caseId ?? ''
  const { goHome } = usePhoneNavigation(safeCaseId)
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
            {locked ? <LockScreen now={now} onUnlock={() => setLocked(false)} /> : <Outlet />}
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
