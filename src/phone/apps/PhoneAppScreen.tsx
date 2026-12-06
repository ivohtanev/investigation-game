import { Suspense } from 'react'
import { useParams } from 'react-router-dom'
import { useGameStore } from '@/domain/game/store'
import { getPhoneApp, isPhoneAppAvailable } from '@/phone/apps/registry'
import { useAppOpenFact } from '@/phone/navigation/useAppOpenFact'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import styles from './PhoneAppScreen.module.css'

export function PhoneAppScreen() {
  const { caseId, appId } = useParams()
  const safeCaseId = caseId ?? ''
  const { goHome } = usePhoneNavigation(safeCaseId)
  const unlockedAppIds = useGameStore((state) => state.game.phone.unlockedApps)
  const app = getPhoneApp(appId)
  const available = app ? isPhoneAppAvailable(app, unlockedAppIds) : false

  useAppOpenFact(app?.id, available)

  if (!caseId) {
    return null
  }

  if (!app) {
    return (
      <section className={styles.message} aria-label="Приложение">
        <p className={styles.eyebrow}>Приложения</p>
        <h1>Приложението не е намерено</h1>
        <p>Този адрес не съответства на регистрирано приложение.</p>
        <button type="button" className={styles.action} onClick={goHome}>
          Към началния екран
        </button>
      </section>
    )
  }

  if (!available) {
    return (
      <section className={styles.message} aria-label={app.name}>
        <p className={styles.eyebrow}>Заключено приложение</p>
        <h1>{app.name}</h1>
        <p>Приложението още не е отключено.</p>
        <button type="button" className={styles.action} onClick={goHome}>
          Към началния екран
        </button>
      </section>
    )
  }

  const AppComponent = app.component

  return (
    <Suspense
      fallback={
        <div className={styles.loading} aria-busy="true">
          Зареждане…
        </div>
      }
    >
      <AppComponent />
    </Suspense>
  )
}
