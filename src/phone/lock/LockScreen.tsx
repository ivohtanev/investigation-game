import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { formatDeviceDate, formatDeviceTime } from '@/phone/shell/deviceClock'
import type { LockNotification } from './types'
import styles from './LockScreen.module.css'

type LockScreenProps = {
  now: Date
  notifications: readonly LockNotification[]
  onUnlock: () => void
  onOpenNotification: (notification: LockNotification) => void
}

const UNLOCK_THRESHOLD_PX = 88
const MAX_DRAG_PX = 150

type DragStart = {
  pointerId: number
  y: number
}

export function LockScreen({ now, notifications, onUnlock, onOpenNotification }: LockScreenProps) {
  const dragStart = useRef<DragStart | null>(null)
  const [dragOffset, setDragOffset] = useState(0)
  const [dragging, setDragging] = useState(false)

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStart.current || event.isPrimary === false) {
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    dragStart.current = { pointerId: event.pointerId, y: event.clientY }
    setDragging(true)
    setDragOffset(0)
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = dragStart.current
    if (!active || active.pointerId !== event.pointerId) {
      return
    }

    const distance = active.y - event.clientY
    setDragOffset(Math.min(MAX_DRAG_PX, Math.max(0, distance)))
  }

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = dragStart.current
    if (!active || active.pointerId !== event.pointerId) {
      return
    }

    const distance = active.y - event.clientY
    dragStart.current = null
    setDragging(false)

    if (distance >= UNLOCK_THRESHOLD_PX) {
      onUnlock()
      return
    }

    setDragOffset(0)
  }

  const handlePointerCancel = () => {
    dragStart.current = null
    setDragging(false)
    setDragOffset(0)
  }

  const dragProgress = dragOffset / MAX_DRAG_PX

  return (
    <section className={styles.screen} aria-label="Заключен екран">
      <div
        className={styles.dragSurface}
        data-testid="lock-drag-surface"
        aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerCancel}
      />

      <div
        className={`${styles.content} ${dragging ? styles.contentDragging : ''}`}
        style={{
          transform: `translateY(${-dragOffset}px)`,
          opacity: 1 - dragProgress * 0.18,
        }}
      >
        <div className={styles.clockBlock}>
          <time className={styles.time} dateTime={now.toISOString()}>
            {formatDeviceTime(now)}
          </time>
          <p className={styles.date}>{formatDeviceDate(now)}</p>
        </div>

        <div className={styles.notificationArea}>
          {notifications.length === 0 ? (
            <div className={styles.emptyNotifications}>
              <span className={styles.lockBadge} aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="5.5" y="10" width="13" height="10" rx="2.5" />
                  <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" strokeLinecap="round" />
                </svg>
              </span>
              <p>Няма нови известия</p>
            </div>
          ) : (
            notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                className={styles.notification}
                onClick={() => onOpenNotification(notification)}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <span className={styles.notificationIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path
                      d="M6.2 9.6a5.8 5.8 0 0 1 11.6 0v3.1l1.3 2.4H4.9l1.3-2.4V9.6Z"
                      strokeLinejoin="round"
                    />
                    <path d="M10 18a2.2 2.2 0 0 0 4 0" strokeLinecap="round" />
                  </svg>
                </span>
                <span className={styles.notificationText}>
                  <span className={styles.notificationTitle}>{notification.title}</span>
                  <span className={styles.notificationBody}>{notification.body}</span>
                </span>
                {notification.appId && (
                  <span className={styles.notificationChevron} aria-hidden="true">
                    ›
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        <button type="button" className={styles.unlock} onClick={onUnlock}>
          Плъзни нагоре или докосни
        </button>
      </div>
    </section>
  )
}
