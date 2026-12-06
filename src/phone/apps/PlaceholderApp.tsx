import { useParams } from 'react-router-dom'
import { AppIcon } from '@/phone/apps/AppIcon'
import { getPhoneApp } from '@/phone/apps/registry'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import styles from './PlaceholderApp.module.css'

/**
 * Shared M1 stub for every registered app. M2 replaces entries in the app
 * registry with real lazy components; this file then becomes unused.
 */
export default function PlaceholderApp() {
  const { caseId, appId } = useParams()
  const app = getPhoneApp(appId)
  const { goHome } = usePhoneNavigation(caseId ?? '')

  return (
    <section className={styles.screen} aria-label={app?.name ?? 'Приложение'}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={goHome}>
          <span aria-hidden="true">←</span> Начало
        </button>
        <span className={styles.headerTitle}>{app?.name ?? 'Приложение'}</span>
        <span className={styles.headerSpacer} />
      </header>

      <div className={styles.body}>
        {app && (
          <span className={styles.icon}>
            <AppIcon name={app.icon} />
          </span>
        )}
        <h1 className={styles.title}>{app?.name ?? 'Приложение'}</h1>
        <p className={styles.text}>
          Приложението е регистрирано в телефона. Съдържанието му ще се появи в следващ етап.
        </p>
      </div>
    </section>
  )
}
