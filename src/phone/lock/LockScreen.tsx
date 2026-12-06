import { formatDeviceDate, formatDeviceTime } from '@/phone/shell/deviceClock'
import styles from './LockScreen.module.css'

type LockScreenProps = {
  now: Date
  onUnlock: () => void
}

export function LockScreen({ now, onUnlock }: LockScreenProps) {
  return (
    <section className={styles.screen} aria-label="Заключен екран">
      <div className={styles.clockBlock}>
        <time className={styles.time} dateTime={now.toISOString()}>
          {formatDeviceTime(now)}
        </time>
        <p className={styles.date}>{formatDeviceDate(now)}</p>
      </div>

      <div className={styles.notifications}>
        <span className={styles.lockBadge} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="5.5" y="10" width="13" height="10" rx="2.5" />
            <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" strokeLinecap="round" />
          </svg>
        </span>
        <p>Няма нови известия</p>
      </div>

      <button type="button" className={styles.unlock} onClick={onUnlock}>
        Докосни, за да отключиш
      </button>
    </section>
  )
}
