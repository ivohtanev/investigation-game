import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { formatDate } from '@/lib/format'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { MarkdownView } from '@/renderers/markdown/MarkdownView'
import { AppFrame, ScreenBack } from '../AppFrame'
import styles from './GalleryApp.module.css'

/** Minimal gallery: case photos and a zoomable single-photo view. */
export default function GalleryApp() {
  return (
    <AppFrame title="Галерия">
      <Routes>
        <Route index element={<Navigate to="all" replace />} />
        <Route path="all" element={<GalleryScreen />} />
        <Route path="photo/:documentId" element={<PhotoScreen />} />
        <Route path="*" element={<MissingScreen />} />
      </Routes>
    </AppFrame>
  )
}

function GalleryScreen() {
  const { documents, assetUrl } = useCaseContent()
  const revealedDocuments = useGameStore((state) => state.game.revealed.documents)
  const { caseId } = useParams()
  const { openAppRoute } = usePhoneNavigation(caseId ?? '')
  const photos = documents.filter(
    (document) =>
      document.type === 'photo' &&
      document.placement !== 'desk' &&
      (document.placement !== 'hidden' || revealedDocuments.includes(document.id)),
  )

  if (photos.length === 0) {
    return <p className={styles.empty}>В случая още няма снимки.</p>
  }

  return (
    <div className={styles.grid}>
      {photos.map((photo) => (
        <button
          key={photo.id}
          type="button"
          className={styles.card}
          onClick={() => openAppRoute('gallery', `photo/${photo.id}`)}
        >
          <span className={styles.thumb}>
            {photo.coverAsset ? (
              <img
                src={assetUrl(photo.coverAsset.path)}
                alt={photo.coverAsset.alt ?? photo.title}
                loading="lazy"
              />
            ) : (
              <span className={styles.thumbFallback} aria-hidden="true" />
            )}
          </span>
          <span className={styles.cardTitle}>{photo.title}</span>
          {photo.date && <time dateTime={photo.date}>{formatDate(photo.date)}</time>}
        </button>
      ))}
    </div>
  )
}

function PhotoScreen() {
  const { documentId } = useParams()
  const { documentsById, assetUrl } = useCaseContent()
  const dispatch = useGameStore((state) => state.dispatch)
  const { caseId } = useParams()
  const { back } = usePhoneNavigation(caseId ?? '')
  const [zoomedId, setZoomedId] = useState<string | undefined>(undefined)
  const photo = documentId ? documentsById.get(documentId) : undefined
  const zoomed = documentId !== undefined && zoomedId === documentId

  useEffect(() => {
    if (photo) {
      dispatch({ type: 'READ_DOCUMENT', documentId: photo.id, source: 'player' })
    }
  }, [dispatch, photo])

  if (!photo) {
    return <MissingScreen />
  }

  return (
    <div className={styles.photoView}>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'gallery', 'all'))}>
        Галерия
      </ScreenBack>

      <button
        type="button"
        className={zoomed ? `${styles.imageWrap} ${styles.zoomed}` : styles.imageWrap}
        onClick={() => setZoomedId(zoomed ? undefined : documentId)}
        aria-label={zoomed ? 'Намали снимката' : 'Увеличи снимката'}
      >
        {photo.coverAsset ? (
          <img src={assetUrl(photo.coverAsset.path)} alt={photo.coverAsset.alt ?? photo.title} />
        ) : (
          <span className={styles.thumbFallback} aria-hidden="true" />
        )}
      </button>

      <h1 className={styles.photoTitle}>{photo.title}</h1>
      {photo.date && (
        <time className={styles.photoDate} dateTime={photo.date}>
          {formatDate(photo.date)}
        </time>
      )}
      <div className={styles.caption}>
        <MarkdownView>{photo.body}</MarkdownView>
      </div>
    </div>
  )
}

function MissingScreen() {
  const { caseId } = useParams()
  const { back } = usePhoneNavigation(caseId ?? '')

  return (
    <div className={styles.photoView}>
      <p className={styles.empty}>Снимката не е налична.</p>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'gallery', 'all'))}>
        Галерия
      </ScreenBack>
    </div>
  )
}
