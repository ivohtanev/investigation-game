import { Link } from 'react-router-dom'
import { ENGINE_VERSION } from '@/lib/versions'
import { paths } from '@/app/routes'
import styles from './BootScreen.module.css'

export function BootScreen() {
  return (
    <main className={styles.screen}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.content}>
        <p className={styles.eyebrow}>Разследване</p>
        <h1 className={styles.title}>Разследване</h1>
        <p className={styles.lead}>
          Документи, телефони и противоречиви показания. Всичко започва от бюрото.
        </p>
        <Link className={styles.start} to={paths.menu}>
          Стартирай
        </Link>
      </div>
      <span className={styles.version}>engine v{ENGINE_VERSION}</span>
    </main>
  )
}
