import { ENGINE_VERSION } from '@/lib/versions'
import styles from './App.module.css'

export function App() {
  return (
    <main className={styles.shell}>
      <p className={styles.eyebrow}>Разследване</p>
      <h1 className={styles.title}>Основата е готова</h1>
      <p className={styles.lead}>
        M0 Foundation: команден pipeline, content схеми и версии. Интерфейсът идва в следващите
        етапи.
      </p>
      <span className={styles.version}>engine v{ENGINE_VERSION}</span>
    </main>
  )
}

export default App
