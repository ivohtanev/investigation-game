import { useEffect, useState } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { SolutionForm } from '@/desk/solution/SolutionForm'
import { PaperDocument } from '@/renderers/paper/PaperDocument'
import styles from './CaseFile.module.css'

type CaseFileProps = {
  onClose: () => void
}

/**
 * The physical case folder on the desk. It lists documents placed on the desk
 * and renders them with the paper renderer.
 */
export function CaseFile({ onClose }: CaseFileProps) {
  const { documents, solution } = useCaseContent()
  const revealedDocuments = useGameStore((state) => state.game.revealed.documents)
  const dispatch = useGameStore((state) => state.dispatch)
  const [view, setView] = useState<'documents' | 'solution'>('documents')
  const deskDocuments = documents.filter(
    (document) =>
      document.placement !== 'phone' &&
      (document.placement !== 'hidden' || revealedDocuments.includes(document.id)),
  )
  const [selectedId, setSelectedId] = useState<string | undefined>(deskDocuments[0]?.id)
  const selected = deskDocuments.find((document) => document.id === selectedId) ?? deskDocuments[0]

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
    if (view === 'documents' && selected) {
      dispatch({ type: 'READ_DOCUMENT', documentId: selected.id, source: 'player' })
    }
  }, [dispatch, selected, view])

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
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Папка на случая"
      >
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Папка на случая</p>
            <h1 className={styles.title}>
              {view === 'solution' ? 'Заключение по случая' : 'Материали по разследването'}
            </h1>
          </div>
          <div className={styles.headerActions}>
            {solution && (
              <button
                type="button"
                className={styles.close}
                onClick={() => setView(view === 'solution' ? 'documents' : 'solution')}
              >
                {view === 'solution' ? 'Материали' : 'Заключение'}
              </button>
            )}
            <button type="button" className={styles.close} onClick={onClose}>
              Затвори
            </button>
          </div>
        </header>

        {view === 'solution' ? (
          <div className={styles.solutionWrap}>
            <SolutionForm />
          </div>
        ) : deskDocuments.length === 0 ? (
          <p className={styles.empty}>В папката още няма документи.</p>
        ) : (
          <div className={styles.layout}>
            <nav className={styles.list} aria-label="Документи">
              {deskDocuments.map((document) => (
                <button
                  key={document.id}
                  type="button"
                  className={selected?.id === document.id ? styles.itemActive : styles.item}
                  onClick={() => setSelectedId(document.id)}
                >
                  {document.title}
                </button>
              ))}
            </nav>

            <div className={styles.paperWrap}>
              {selected && <PaperDocument document={selected} />}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
