import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import type { Evidence } from '@/domain/investigation/evidence'
import { PinButton } from '@/ui/PinButton'
import styles from './EvidenceBoard.module.css'

type EvidenceBoardProps = {
  onClose: () => void
}

type DragPosition = {
  evidenceId: string
  x: number
  y: number
}

type DragSession = {
  evidenceId: string
  pointerId: number
  startClientX: number
  startClientY: number
  offsetX: number
  offsetY: number
  cardWidth: number
  cardHeight: number
  boardLeft: number
  boardTop: number
  boardWidth: number
  boardHeight: number
  moved: boolean
  lastX: number
  lastY: number
}

const COLUMNS = 3
const CARD_MARGIN = 0.5
const DRAG_THRESHOLD = 4
const CLICK_SUPPRESS_MS = 250

function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return (min + max) / 2
  }
  return Math.min(max, Math.max(min, value))
}

/**
 * A free-form cork board (ARCHITECTURE §12.1).
 *
 * The board is a thinking tool, not a checklist: it never marks a connection as
 * correct or wrong. Evidence only appears after the player adds it from a
 * document; pinning and connecting are explicit player actions.
 */
export function EvidenceBoard({ onClose }: EvidenceBoardProps) {
  const { evidenceById } = useCaseContent()
  const evidenceIds = useGameStore((state) => state.game.investigation.evidenceIds)
  const pinned = useGameStore((state) => state.game.investigation.pinned)
  const connections = useGameStore((state) => state.game.investigation.connections)
  const dispatch = useGameStore((state) => state.dispatch)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [drag, setDrag] = useState<DragPosition | null>(null)
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 })
  const boardRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragSession | null>(null)
  const cleanupDragRef = useRef<(() => void) | null>(null)
  const suppressClickRef = useRef(false)
  const suppressTimerRef = useRef<number | null>(null)

  const evidence = evidenceIds
    .map((id) => evidenceById?.get(id))
    .filter((item): item is Evidence => item !== undefined)
  const pinnedIds = new Set(pinned.map((pin) => pin.evidenceId))
  const unpinned = evidence.filter((item) => !pinnedIds.has(item.id))

  const positionOf = (evidenceId: string) => {
    if (drag?.evidenceId === evidenceId) {
      return drag
    }
    return pinned.find((pin) => pin.evidenceId === evidenceId)
  }

  const pins = new Map<string, { x: number; y: number }>()
  for (const pin of pinned) {
    const position = positionOf(pin.evidenceId)
    if (position) {
      pins.set(pin.evidenceId, position)
    }
  }

  const boardWidth = boardSize.width || 100
  const boardHeight = boardSize.height || 100

  const threads = connections.flatMap((connection) => {
    const from = pins.get(connection.from)
    const to = pins.get(connection.to)
    if (!from || !to) {
      return []
    }

    const x1 = (from.x / 100) * boardWidth
    const y1 = (from.y / 100) * boardHeight
    const x2 = (to.x / 100) * boardWidth
    const y2 = (to.y / 100) * boardHeight
    const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI

    return [
      {
        connection,
        x1,
        y1,
        x2,
        y2,
        angle,
        arrowX: x1 + (x2 - x1) * 0.68,
        arrowY: y1 + (y2 - y1) * 0.68,
        midX: (x1 + x2) / 2,
        midY: (y1 + y2) / 2,
        fromTitle: evidenceById?.get(connection.from)?.title ?? connection.from,
        toTitle: evidenceById?.get(connection.to)?.title ?? connection.to,
      },
    ]
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    const element = boardRef.current
    if (!element) {
      return
    }

    const updateSize = () => {
      setBoardSize({ width: element.clientWidth, height: element.clientHeight })
    }

    updateSize()

    if (typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(updateSize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(
    () => () => {
      cleanupDragRef.current?.()
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current)
      }
    },
    [],
  )

  const pinEvidence = (item: Evidence) => {
    const index = pinned.length
    const x = clamp(18 + (index % COLUMNS) * 30, 4, 96)
    const y = clamp(24 + Math.floor(index / COLUMNS) * 27, 4, 96)
    dispatch({ type: 'PIN_EVIDENCE', evidenceId: item.id, x, y, source: 'player' })
  }

  const selectEvidence = (item: Evidence) => {
    if (suppressClickRef.current) {
      return
    }

    if (!selectedId) {
      setSelectedId(item.id)
      return
    }

    if (selectedId === item.id) {
      setSelectedId(null)
      return
    }

    dispatch({
      type: 'CONNECT_EVIDENCE',
      from: selectedId,
      to: item.id,
      source: 'player',
    })
    setSelectedId(null)
  }

  const startDrag = (event: ReactPointerEvent<HTMLElement>, item: Evidence) => {
    if (event.button !== 0) {
      return
    }

    suppressClickRef.current = false

    const board = boardRef.current
    const position = positionOf(item.id)
    if (!board || !position) {
      return
    }

    const boardRect = board.getBoundingClientRect()
    const boardWidth = board.clientWidth
    const boardHeight = board.clientHeight
    if (!boardWidth || !boardHeight) {
      return
    }

    const cardRect = event.currentTarget.getBoundingClientRect()
    const boardLeft = boardRect.left + board.clientLeft
    const boardTop = boardRect.top + board.clientTop
    const centerX = boardLeft + (position.x / 100) * boardWidth
    const centerY = boardTop + (position.y / 100) * boardHeight

    const session: DragSession = {
      evidenceId: item.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      offsetX: event.clientX - centerX,
      offsetY: event.clientY - centerY,
      cardWidth: cardRect.width,
      cardHeight: cardRect.height,
      boardLeft,
      boardTop,
      boardWidth,
      boardHeight,
      moved: false,
      lastX: position.x,
      lastY: position.y,
    }

    dragRef.current = session
    setDrag({ evidenceId: item.id, x: position.x, y: position.y })

    const onPointerMove = (moveEvent: PointerEvent) => {
      const active = dragRef.current
      if (!active || active.pointerId !== moveEvent.pointerId) {
        return
      }

      if (!active.moved) {
        const distance = Math.hypot(
          moveEvent.clientX - active.startClientX,
          moveEvent.clientY - active.startClientY,
        )
        if (distance < DRAG_THRESHOLD) {
          return
        }
        active.moved = true
      }

      const halfWidth = (active.cardWidth / 2 / active.boardWidth) * 100
      const halfHeight = (active.cardHeight / 2 / active.boardHeight) * 100
      const rawX =
        ((moveEvent.clientX - active.offsetX - active.boardLeft) / active.boardWidth) * 100
      const rawY =
        ((moveEvent.clientY - active.offsetY - active.boardTop) / active.boardHeight) * 100
      const x = clamp(rawX, halfWidth + CARD_MARGIN, 100 - halfWidth - CARD_MARGIN)
      const y = clamp(rawY, halfHeight + CARD_MARGIN, 100 - halfHeight - CARD_MARGIN)

      active.lastX = x
      active.lastY = y
      setDrag({ evidenceId: active.evidenceId, x, y })
    }

    const finish = (finishEvent?: PointerEvent) => {
      const active = dragRef.current
      if (!active || (finishEvent && active.pointerId !== finishEvent.pointerId)) {
        return
      }

      dragRef.current = null
      cleanupDragRef.current?.()
      setDrag(null)

      if (!active.moved) {
        return
      }

      suppressClickRef.current = true
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current)
      }
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false
        suppressTimerRef.current = null
      }, CLICK_SUPPRESS_MS)
      dispatch({
        type: 'PIN_EVIDENCE',
        evidenceId: active.evidenceId,
        x: active.lastX,
        y: active.lastY,
        source: 'player',
      })
    }

    const onPointerUp = (upEvent: PointerEvent) => finish(upEvent)
    const onPointerCancel = (cancelEvent: PointerEvent) => finish(cancelEvent)

    const cleanup = () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      cleanupDragRef.current = null
    }

    cleanupDragRef.current = cleanup
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
  }

  const selected = selectedId ? evidenceById?.get(selectedId) : undefined

  return (
    <div
      className={styles.overlay}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-label="Дъска с улики">
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Разследване</p>
            <h1 className={styles.title}>Дъска с улики</h1>
          </div>
          <button type="button" className={styles.close} onClick={onClose}>
            Затвори
          </button>
        </header>

        <div className={styles.hint} role="note">
          {selected ? (
            <p className={styles.hintSelected}>
              Избрана улика: „{selected.title}“. Натиснете втора улика, за да ги свържете.
            </p>
          ) : (
            <p>
              <strong>Натиснете</strong> улика, за да я изберете, и втора, за да ги свържете.
            </p>
          )}
          <p>
            <strong>Плъзнете</strong> улика от всяка точка, за да я преместите по дъската.
          </p>
        </div>

        <div className={styles.layout}>
          <div ref={boardRef} className={styles.board}>
            {pins.size === 0 && (
              <p className={styles.boardEmpty}>Закачете улика от списъка, за да започнете.</p>
            )}

            <svg
              className={styles.threads}
              viewBox={`0 0 ${boardWidth} ${boardHeight}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {threads.map((thread) => (
                <g key={thread.connection.id}>
                  <line
                    x1={thread.x1}
                    y1={thread.y1}
                    x2={thread.x2}
                    y2={thread.y2}
                    className={styles.thread}
                  />
                  <polygon
                    points="-7,-4.5 7,0 -7,4.5"
                    transform={`translate(${thread.arrowX} ${thread.arrowY}) rotate(${thread.angle})`}
                    className={styles.threadArrow}
                  />
                </g>
              ))}
            </svg>

            {threads.map((thread) => (
              <button
                key={thread.connection.id}
                type="button"
                className={styles.removeThread}
                style={{
                  left: `${(thread.midX / boardWidth) * 100}%`,
                  top: `${(thread.midY / boardHeight) * 100}%`,
                }}
                aria-label={`Премахни връзката между „${thread.fromTitle}“ и „${thread.toTitle}“`}
                title="Премахни връзката"
                onClick={() =>
                  dispatch({
                    type: 'REMOVE_CONNECTION',
                    connectionId: thread.connection.id,
                    source: 'player',
                  })
                }
              >
                <span aria-hidden="true">×</span>
              </button>
            ))}

            {pinned.map((pin) => {
              const item = evidenceById?.get(pin.evidenceId)
              const position = positionOf(pin.evidenceId)
              if (!item || !position) {
                return null
              }

              return (
                <article
                  key={pin.evidenceId}
                  className={styles.card}
                  data-selected={selectedId === pin.evidenceId || undefined}
                  data-dragging={drag?.evidenceId === pin.evidenceId || undefined}
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                  onPointerDown={(event) => startDrag(event, item)}
                >
                  <span className={styles.grip} aria-hidden="true">
                    ⠿
                  </span>
                  <button
                    type="button"
                    className={styles.cardBody}
                    aria-pressed={selectedId === pin.evidenceId}
                    onClick={() => selectEvidence(item)}
                  >
                    <span className={styles.cardTitle}>{item.title}</span>
                    <span className={styles.cardSummary}>{item.summary}</span>
                  </button>
                </article>
              )
            })}
          </div>

          <aside className={styles.sidebar} aria-label="Неподредени улики">
            <section>
              <h2 className={styles.sectionTitle}>
                Неподредени
                {unpinned.length > 0 && <span className={styles.count}>{unpinned.length}</span>}
              </h2>
              {unpinned.length === 0 ? (
                <p className={styles.empty}>Няма нови улики.</p>
              ) : (
                <>
                  <p className={styles.trayHint}>
                    Натиснете „Закачи“, за да поставите уликата на дъската.
                  </p>
                  <ul className={styles.tray}>
                    {unpinned.map((item) => (
                      <li key={item.id} className={styles.trayItem}>
                        <div className={styles.trayInfo}>
                          <p className={styles.trayTitle}>{item.title}</p>
                          <p className={styles.traySummary}>{item.summary}</p>
                        </div>
                        <PinButton size="lg" onClick={() => pinEvidence(item)}>
                          Закачи
                        </PinButton>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </aside>
        </div>
      </section>
    </div>
  )
}
