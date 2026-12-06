import { Link } from 'react-router-dom'
import styles from './App.module.css'
import { paths } from './routes'

export function NotFoundScreen() {
  return (
    <main className={styles.statusScreen}>
      <p className={styles.eyebrow}>Грешен адрес</p>
      <h1 className={styles.statusTitle}>Тази страница не съществува</h1>
      <Link className={styles.primaryAction} to={paths.menu}>
        Към менюто
      </Link>
    </main>
  )
}
