import { clsx } from 'clsx'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { DOCUMENT_TYPE_LABELS } from '@/domain/content/labels'
import type { Document } from '@/domain/content/schemas'
import { useGameStore } from '@/domain/game/store'
import { formatDate } from '@/lib/format'
import { AudioPlayer } from '@/renderers/audio/AudioPlayer'
import { GateForm } from '@/renderers/gate/GateForm'
import { MarkdownView } from '@/renderers/markdown/MarkdownView'
import styles from './PaperDocument.module.css'

type PaperDocumentProps = {
  document: Document
  className?: string
  onOpenUrl?: (url: string) => void
  onOpenAttachment?: (documentId: string) => void
}

/**
 * The physical-paper presentation of a Document (ARCHITECTURE §8).
 * The same model is rendered by Files and the desk case file.
 */
export function PaperDocument({
  document,
  className,
  onOpenUrl,
  onOpenAttachment,
}: PaperDocumentProps) {
  const { charactersById, documentsById, gatesById, assetUrl } = useCaseContent()
  const solvedGates = useGameStore((state) => state.game.gates.solved)
  const gate = document.gateId ? gatesById?.get(document.gateId) : undefined
  const locked = Boolean(gate && !solvedGates.includes(gate.id))
  const author = document.authorId ? charactersById.get(document.authorId) : undefined
  const attachments = (document.attachments ?? [])
    .map((id) => documentsById.get(id))
    .filter((attachment): attachment is Document => attachment !== undefined)

  return (
    <article className={clsx(styles.paper, className)}>
      <header className={styles.header}>
        <span className={styles.type}>{DOCUMENT_TYPE_LABELS[document.type]}</span>
        <h1 className={styles.title}>{document.title}</h1>
        <p className={styles.meta}>
          {author && <span>{author.name}</span>}
          {author && document.date && <span aria-hidden="true"> · </span>}
          {document.date && <time dateTime={document.date}>{formatDate(document.date)}</time>}
        </p>
      </header>

      {locked && gate ? (
        <GateForm gate={gate} />
      ) : (
        <>
          {document.coverAsset && (
            <figure className={styles.cover}>
              <img
                src={assetUrl(document.coverAsset.path)}
                alt={document.coverAsset.alt ?? document.title}
                width={document.coverAsset.width}
                height={document.coverAsset.height}
                loading="lazy"
              />
            </figure>
          )}

          {document.audioId && <AudioPlayer clipId={document.audioId} />}

          <MarkdownView onOpenUrl={onOpenUrl}>{document.body}</MarkdownView>

          {attachments.length > 0 && (
            <footer className={styles.attachments}>
              <p className={styles.attachmentsTitle}>Приложения</p>
              <ul>
                {attachments.map((attachment) => (
                  <li key={attachment.id}>
                    {onOpenAttachment ? (
                      <button
                        type="button"
                        className={styles.attachmentButton}
                        onClick={() => onOpenAttachment(attachment.id)}
                      >
                        {attachment.title}
                      </button>
                    ) : (
                      attachment.title
                    )}
                  </li>
                ))}
              </ul>
            </footer>
          )}
        </>
      )}
    </article>
  )
}
