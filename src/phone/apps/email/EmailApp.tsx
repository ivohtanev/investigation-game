import { useEffect } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import type { EmailThread } from '@/domain/content/schemas'
import { findWebPageInList } from '@/domain/discovery/url'
import { useGameStore } from '@/domain/game/store'
import { emailKey } from '@/lib/ids'
import { formatDateTime } from '@/lib/format'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { MarkdownView } from '@/renderers/markdown/MarkdownView'
import { AppFrame, ScreenBack } from '../AppFrame'
import styles from './EmailApp.module.css'

/**
 * Minimal email client (M2): inbox, thread view, attachments and links.
 * Reading a message dispatches OPEN_EMAIL so the Game State records it.
 */
export default function EmailApp() {
  return (
    <AppFrame title="Имейл">
      <Routes>
        <Route index element={<Navigate to="inbox" replace />} />
        <Route path="inbox" element={<InboxScreen />} />
        <Route path="thread/:threadId" element={<ThreadScreen />} />
        <Route path="*" element={<MissingScreen />} />
      </Routes>
    </AppFrame>
  )
}

function latestMessageTime(thread: EmailThread): number {
  return Math.max(...thread.messages.map((message) => new Date(message.date).getTime()))
}

function InboxScreen() {
  const { emails, charactersById } = useCaseContent()
  const revealedThreads = useGameStore((state) => state.game.revealed.threads)
  const { caseId } = useParams()
  const { openAppRoute } = usePhoneNavigation(caseId ?? '')

  const visible = emails.filter((thread) => !thread.hidden || revealedThreads.includes(thread.id))
  const sorted = [...visible].sort(
    (left, right) => latestMessageTime(right) - latestMessageTime(left),
  )

  if (sorted.length === 0) {
    return <p className={styles.empty}>Пощата е празна.</p>
  }

  return (
    <div className={styles.inbox}>
      <p className={styles.sectionLabel}>Входящи</p>
      {sorted.map((thread) => {
        const latest = thread.messages[thread.messages.length - 1]
        if (!latest) {
          return null
        }
        const sender = charactersById.get(latest.from)?.name ?? latest.from

        return (
          <button
            key={thread.id}
            type="button"
            className={styles.threadRow}
            onClick={() => openAppRoute('email', `thread/${thread.id}`)}
          >
            <span className={styles.threadTop}>
              <span className={styles.sender}>{sender}</span>
              <time dateTime={latest.date}>{formatDateTime(latest.date)}</time>
            </span>
            <span className={styles.subject}>{thread.subject}</span>
            <span className={styles.preview}>{latest.body.replace(/\s+/g, ' ').slice(0, 72)}…</span>
          </button>
        )
      })}
    </div>
  )
}

function ThreadScreen() {
  const { threadId } = useParams()
  const { emailsById, charactersById, documentsById, pages } = useCaseContent()
  const readEmails = useGameStore((state) => state.game.reading.emails)
  const revealedThreads = useGameStore((state) => state.game.revealed.threads)
  const dispatch = useGameStore((state) => state.dispatch)
  const { caseId } = useParams()
  const { back, openAppRoute } = usePhoneNavigation(caseId ?? '')
  const candidate = threadId ? emailsById.get(threadId) : undefined
  const thread =
    candidate && (!candidate.hidden || revealedThreads.includes(candidate.id))
      ? candidate
      : undefined

  useEffect(() => {
    if (!thread) {
      return
    }

    for (const message of thread.messages) {
      if (!readEmails.includes(emailKey(thread.id, message.id))) {
        dispatch({
          type: 'OPEN_EMAIL',
          threadId: thread.id,
          messageId: message.id,
          source: 'player',
        })
      }
    }
  }, [dispatch, readEmails, thread])

  useEffect(() => {
    if (!thread) {
      return
    }

    for (const message of thread.messages) {
      for (const link of message.links ?? []) {
        const target = findWebPageInList(pages, link.url)
        dispatch({
          type: 'BOOKMARK_URL',
          url: link.url,
          label: link.label,
          ...(target ? { siteName: target.site.name } : {}),
          source: 'system',
        })
      }
    }
  }, [dispatch, pages, thread])

  if (!thread) {
    return <MissingScreen />
  }

  const openUrl = (url: string) => {
    openAppRoute('browser', `browse/${encodeURIComponent(url)}`)
  }

  return (
    <div className={styles.thread}>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'email', 'inbox'))}>
        Входящи
      </ScreenBack>

      <h1 className={styles.threadSubject}>{thread.subject}</h1>

      {thread.messages.map((message) => {
        const sender = charactersById.get(message.from)?.name ?? message.from
        const attachments = (message.attachments ?? [])
          .map((id) => documentsById.get(id))
          .filter((attachment) => attachment !== undefined)

        return (
          <article key={message.id} className={styles.message}>
            <header className={styles.messageHeader}>
              <span className={styles.messageFrom}>{sender}</span>
              <time dateTime={message.date}>{formatDateTime(message.date)}</time>
            </header>
            <p className={styles.recipients}>До: {message.to.join(', ')}</p>
            <div className={styles.messageBody}>
              <MarkdownView onOpenUrl={openUrl}>{message.body}</MarkdownView>
            </div>

            {attachments.length > 0 && (
              <div className={styles.attachments}>
                <p className={styles.attachmentsTitle}>Приложения</p>
                <ul>
                  {attachments.map((attachment) => (
                    <li key={attachment.id}>
                      <button
                        type="button"
                        onClick={() => openAppRoute('files', `doc/${attachment.id}`)}
                      >
                        {attachment.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {message.links && message.links.length > 0 && (
              <div className={styles.links}>
                <p className={styles.attachmentsTitle}>Връзки</p>
                <ul>
                  {message.links.map((link) => (
                    <li key={`${link.label}-${link.url}`}>
                      <button type="button" onClick={() => openUrl(link.url)}>
                        {link.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

function MissingScreen() {
  const { caseId } = useParams()
  const { back } = usePhoneNavigation(caseId ?? '')

  return (
    <div className={styles.missing}>
      <p className={styles.empty}>Този имейл не е наличен.</p>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'email', 'inbox'))}>
        Входящи
      </ScreenBack>
    </div>
  )
}
