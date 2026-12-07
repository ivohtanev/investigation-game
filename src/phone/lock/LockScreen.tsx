import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { formatDeviceDate, formatDeviceTime } from '@/phone/shell/deviceClock'
import styles from './LockScreen.module.css'

type LockScreenProps = {
  now: Date
  onUnlock: () => void
}

const UNLOCK_THRESHOLD_PX = 88
const MAX_DRAG_PX = 150

type DragStart = {
  pointerId: number
  y: number
}

/**
 * Diegetic phone lock screen (ARCHITECTURE §7.1, v2).
 * Displays only time, date and swipe/tap unlock — no guiding notifications.
 */
export function LockScreen({ now, onUnlock }: LockScreenProps) {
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

        <span className={styles.lockBadge} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="5.5" y="10" width="13" height="10" rx="2.5" />
            <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" strokeLinecap="round" />
          </svg>
        </span>

        <button type="button" className={styles.unlock} onClick={onUnlock}>
          Плъзни нагоре или докосни
        </button>
      </div>
    </section>
  )
}
