import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import type { Evidence } from '@/domain/investigation/evidence'
import styles from './EvidenceBoard.module.css'

type EvidenceBoardProps = {
  onClose: () => void
}

type DragPosition = {
  evidenceId: string
  x: number
  y: number
}

const COLUMNS = 3

function clamp(value: number): number {
  return Math.min(96, Math.max(4, value))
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
  const boardRef = useRef<HTMLDivElement>(null)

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

  const pinEvidence = (item: Evidence) => {
    const index = pinned.length
    const x = clamp(18 + (index % COLUMNS) * 30)
    const y = clamp(24 + Math.floor(index / COLUMNS) * 27)
    dispatch({ type: 'PIN_EVIDENCE', evidenceId: item.id, x, y, source: 'player' })
  }

  const selectEvidence = (item: Evidence) => {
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

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, item: Evidence) => {
    event.preventDefault()
    const position = positionOf(item.id)
    if (!position) {
      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ evidenceId: item.id, x: position.x, y: position.y })
  }

  const moveDrag = (event: ReactPointerEvent<HTMLButtonElement>, evidenceId: string) => {
    if (drag?.evidenceId !== evidenceId) {
      return
    }
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) {
      return
    }

    setDrag({
      evidenceId,
      x: clamp(((event.clientX - rect.left) / rect.width) * 100),
      y: clamp(((event.clientY - rect.top) / rect.height) * 100),
    })
  }

  const endDrag = (evidenceId: string) => {
    if (drag?.evidenceId !== evidenceId) {
      return
    }

    dispatch({
      type: 'PIN_EVIDENCE',
      evidenceId,
      x: drag.x,
      y: drag.y,
      source: 'player',
    })
    setDrag(null)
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

        <p className={styles.hint}>
          {selected
            ? `Избрана улика: „${selected.title}“. Изберете втора, за да ги свържете.`
            : 'Изберете две улики, за да ги свържете. Плъзнете дръжката, за да ги подредите.'}
        </p>

        <div className={styles.layout}>
          <div ref={boardRef} className={styles.board}>
            {pins.size === 0 && (
              <p className={styles.boardEmpty}>Закачете улика от списъка, за да започнете.</p>
            )}

            <svg
              className={styles.threads}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {connections.map((connection) => {
                const from = pins.get(connection.from)
                const to = pins.get(connection.to)
                if (!from || !to) {
                  return null
                }

                return (
                  <line
                    key={connection.id}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    className={styles.thread}
                  />
                )
              })}
            </svg>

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
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                >
                  <button
                    type="button"
                    className={styles.dragHandle}
                    aria-label={`Премести ${item.title}`}
                    onPointerDown={(event) => startDrag(event, item)}
                    onPointerMove={(event) => moveDrag(event, item.id)}
                    onPointerUp={() => endDrag(item.id)}
                    onPointerCancel={() => setDrag(null)}
                  >
                    ⠿
                  </button>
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

          <aside className={styles.sidebar} aria-label="Улики и връзки">
            <section>
              <h2 className={styles.sectionTitle}>Неподредени</h2>
              {unpinned.length === 0 ? (
                <p className={styles.empty}>Няма нови улики.</p>
              ) : (
                <ul className={styles.tray}>
                  {unpinned.map((item) => (
                    <li key={item.id} className={styles.trayItem}>
                      <div>
                        <p className={styles.trayTitle}>{item.title}</p>
                        <p className={styles.traySummary}>{item.summary}</p>
                      </div>
                      <button
                        type="button"
                        className={styles.trayButton}
                        onClick={() => pinEvidence(item)}
                      >
                        Закачи
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className={styles.sectionTitle}>Връзки</h2>
              {connections.length === 0 ? (
                <p className={styles.empty}>Все още няма връзки.</p>
              ) : (
                <ul className={styles.connectionList}>
                  {connections.map((connection) => {
                    const from = evidenceById?.get(connection.from)
                    const to = evidenceById?.get(connection.to)

                    return (
                      <li key={connection.id} className={styles.connectionItem}>
                        <span>
                          {from?.title ?? connection.from} — {to?.title ?? connection.to}
                        </span>
                        <button
                          type="button"
                          className={styles.removeConnection}
                          onClick={() =>
                            dispatch({
                              type: 'REMOVE_CONNECTION',
                              connectionId: connection.id,
                              source: 'player',
                            })
                          }
                        >
                          Премахни
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </section>
    </div>
  )
}
