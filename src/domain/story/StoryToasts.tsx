import { useEffect } from 'react'
import { useGameStore } from '@/domain/game/store'
import styles from './StoryToasts.module.css'

const TOAST_MS = 6000

/**
 * Ephemeral story notifications. The store keeps them outside Game State;
 * they are dismissed automatically or by the player.
 */
export function StoryToasts() {
  const notifications = useGameStore((state) => state.notifications)
  const dismiss = useGameStore((state) => state.dismissNotification)

  useEffect(() => {
    if (notifications.length === 0) {
      return
    }

    const timers = notifications.map((notification) =>
      setTimeout(() => dismiss(notification.id), TOAST_MS),
    )
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [dismiss, notifications])

  if (notifications.length === 0) {
    return null
  }

  return (
    <div className={styles.toasts} aria-live="polite" aria-label="Известия">
      {notifications.map((notification) => (
        <article key={notification.id} className={styles.toast}>
          <div className={styles.text}>
            <p className={styles.title}>{notification.title}</p>
            <p className={styles.body}>{notification.body}</p>
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={() => dismiss(notification.id)}
            aria-label={`Затвори известие: ${notification.title}`}
          >
            ×
          </button>
        </article>
      ))}
    </div>
  )
}
