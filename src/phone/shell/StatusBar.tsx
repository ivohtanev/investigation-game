import { formatDeviceTime } from './deviceClock'
import styles from './StatusBar.module.css'

type StatusBarProps = {
  now: Date
}

export function StatusBar({ now }: StatusBarProps) {
  return (
    <div className={styles.bar}>
      <time dateTime={now.toISOString()}>{formatDeviceTime(now)}</time>
      <div className={styles.indicators} aria-hidden="true">
        <span className={styles.signal}>
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={styles.network}>5G</span>
        <span className={styles.battery}>
          <i />
        </span>
        <span>100%</span>
      </div>
    </div>
  )
}
