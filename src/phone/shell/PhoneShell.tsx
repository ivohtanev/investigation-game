import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useGameStore } from '@/domain/game/store'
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
  const now = useDeviceClock()
  const [locked, setLocked] = useState(true)
  const storySceneActive = useGameStore((state) => Boolean(state.game.story.scene))

  const safeCaseId = caseId ?? ''
  const { back, goDesk, goHome } = usePhoneNavigation(safeCaseId)
  const homePath = paths.phoneHome(safeCaseId)
  const isHome = location.pathname === homePath
  const isApp = !isHome && location.pathname.startsWith(`${paths.phoneRoot(safeCaseId)}/`)

  const handleBack = useCallback(() => {
    if (locked) {
      goDesk()
      return
    }

    if (isApp) {
      back(homePath)
      return
    }

    setLocked(true)
  }, [back, goDesk, homePath, isApp, locked])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || storySceneActive) {
        return
      }

      handleBack()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleBack, storySceneActive])

  if (!caseId) {
    return null
  }

  return (
    <main className={styles.screen}>
      <header className={styles.chrome}>
        <button
          type="button"
          className={`${styles.chromeButton} ${styles.chromeButtonStart}`}
          onClick={handleBack}
        >
          <span aria-hidden="true">←</span> Назад
        </button>
        <span className={styles.chromeTitle}>Телефон</span>
        <button
          type="button"
          className={`${styles.chromeButton} ${styles.chromeButtonEnd}`}
          onClick={goDesk}
        >
          Към бюрото <span aria-hidden="true">→</span>
        </button>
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
