import { useEffect } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { DOCUMENT_TYPE_LABELS, DOCUMENT_TYPE_ORDER } from '@/domain/content/labels'
import { useGameStore } from '@/domain/game/store'
import { formatDate } from '@/lib/format'
import { PaperDocument } from '@/renderers/paper/PaperDocument'
import { AppFrame, ScreenBack } from '../AppFrame'
import styles from './FilesApp.module.css'

/** Minimal phone file browser for documents available on the phone. */
export default function FilesApp() {
  return (
    <AppFrame title="Файлове">
      <Routes>
        <Route index element={<Navigate to="root" replace />} />
        <Route path="root" element={<FilesScreen />} />
        <Route path="doc/:documentId" element={<DocumentScreen />} />
        <Route path="*" element={<MissingScreen />} />
      </Routes>
    </AppFrame>
  )
}

function FilesScreen() {
  const { documents } = useCaseContent()
  const readDocuments = useGameStore((state) => state.game.reading.documents)
  const { caseId } = useParams()
  const navigate = useNavigate()
  const available = documents.filter((document) => document.placement !== 'desk')

  if (available.length === 0) {
    return <p className={styles.empty}>Няма документи в телефона.</p>
  }

  return (
    <div className={styles.list}>
      <p className={styles.sectionLabel}>Документи</p>

      {DOCUMENT_TYPE_ORDER.map((type) => {
        const group = available.filter((document) => document.type === type)
        if (group.length === 0) {
          return null
        }

        return (
          <section key={type} className={styles.group} aria-label={DOCUMENT_TYPE_LABELS[type]}>
            <h2 className={styles.groupTitle}>{DOCUMENT_TYPE_LABELS[type]}</h2>
            {group.map((document) => {
              const unread = !readDocuments.includes(document.id)

              return (
                <button
                  key={document.id}
                  type="button"
                  className={styles.fileRow}
                  onClick={() =>
                    navigate(paths.phoneApp(caseId ?? '', 'files', `doc/${document.id}`))
                  }
                >
                  <span className={styles.fileTitle}>
                    {unread && <span className={styles.unreadDot} aria-label="Непрочетено" />}
                    {document.title}
                  </span>
                  {document.date && (
                    <time dateTime={document.date}>{formatDate(document.date)}</time>
                  )}
                </button>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}

function DocumentScreen() {
  const { documentId } = useParams()
  const { documentsById } = useCaseContent()
  const dispatch = useGameStore((state) => state.dispatch)
  const { caseId } = useParams()
  const navigate = useNavigate()
  const document = documentId ? documentsById.get(documentId) : undefined

  useEffect(() => {
    if (document) {
      dispatch({ type: 'READ_DOCUMENT', documentId: document.id, source: 'player' })
    }
  }, [dispatch, document])

  if (!document) {
    return <MissingScreen />
  }

  const openUrl = (url: string) => {
    navigate(paths.phoneApp(caseId ?? '', 'browser', `browse/${encodeURIComponent(url)}`))
  }

  return (
    <div className={styles.documentView}>
      <ScreenBack onClick={() => navigate(paths.phoneApp(caseId ?? '', 'files', 'root'))}>
        Файлове
      </ScreenBack>
      <PaperDocument
        document={document}
        onOpenUrl={openUrl}
        onOpenAttachment={(attachmentId) =>
          navigate(paths.phoneApp(caseId ?? '', 'files', `doc/${attachmentId}`))
        }
      />
    </div>
  )
}

function MissingScreen() {
  const { caseId } = useParams()
  const navigate = useNavigate()

  return (
    <div className={styles.documentView}>
      <p className={styles.empty}>Документът не е наличен.</p>
      <ScreenBack onClick={() => navigate(paths.phoneApp(caseId ?? '', 'files', 'root'))}>
        Файлове
      </ScreenBack>
    </div>
  )
}
