import { Link } from 'react-router-dom'
import { ENGINE_VERSION } from '@/lib/versions'
import { DEMO_CASE_ID, paths } from '@/app/routes'
import styles from './MenuScreen.module.css'

export function MenuScreen() {
  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Разследване</p>
          <h1 className={styles.title}>Меню</h1>
        </header>

        <nav className={styles.actions} aria-label="Основно меню">
          <Link className={styles.start} to={paths.caseDesk(DEMO_CASE_ID)}>
            Нов случай
          </Link>
          <button type="button" className={styles.continue} disabled title="Няма запазен случай">
            Продължи
          </button>
        </nav>

        <p className={styles.note}>Съдържанието на случая се зарежда в следващ етап.</p>

        <footer className={styles.footer}>
          <span>engine v{ENGINE_VERSION}</span>
          <span>M1 Core UI</span>
        </footer>
      </div>
    </main>
  )
}
