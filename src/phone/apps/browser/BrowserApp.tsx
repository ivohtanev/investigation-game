import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { findWebPageByUrl } from '@/domain/content/loader'
import { useGameStore } from '@/domain/game/store'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { WebPageView } from '@/renderers/web/WebPageView'
import { AppFrame, ScreenBack } from '../AppFrame'
import { buildBookmarkEntries, compactUrl } from './bookmarks'
import styles from './BrowserApp.module.css'

/**
 * Discovery-first browser (ARCHITECTURE §7.4, §10.1):
 * an address bar, a bookmark shelf and a neutral 404. Main sites are bookmarked
 * from the case manifest; links discovered on pages and in emails are added to
 * the shelf automatically.
 */
export default function BrowserApp() {
  return (
    <AppFrame title="Браузър">
      <Routes>
        <Route index element={<Navigate to="start" replace />} />
        <Route path="start" element={<StartScreen />} />
        <Route path="browse/:encodedUrl" element={<PageScreen />} />
        <Route path="*" element={<MissingScreen />} />
      </Routes>
    </AppFrame>
  )
}

function browsePath(url: string): string {
  return `browse/${encodeURIComponent(url)}`
}

/** Addresses are arbitrary text; malformed percent escapes must fall back to 404. */
function decodeAddress(encodedUrl: string | undefined): string {
  if (!encodedUrl) {
    return ''
  }

  try {
    return decodeURIComponent(encodedUrl)
  } catch {
    return encodedUrl
  }
}

function AddressBar({ initialValue }: { initialValue: string }) {
  const { caseId } = useParams()
  const { openAppRoute } = usePhoneNavigation(caseId ?? '')
  const [value, setValue] = useState(initialValue)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = value.trim()
    if (!next) {
      return
    }
    openAppRoute('browser', browsePath(next))
  }

  return (
    <form className={styles.addressForm} onSubmit={onSubmit}>
      <input
        type="text"
        className={styles.addressInput}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label="Адрес"
        spellCheck={false}
        autoComplete="off"
        placeholder="https://"
      />
      <button type="submit" className={styles.goButton}>
        Отвори
      </button>
    </form>
  )
}

function StartScreen() {
  const content = useCaseContent()
  const startUrl = content.manifest.entry.startUrl
  const bookmarks = useGameStore((state) => state.game.browser.bookmarks)
  const { caseId } = useParams()
  const { openAppRoute } = usePhoneNavigation(caseId ?? '')
  const entries = buildBookmarkEntries(content, bookmarks)

  if (startUrl) {
    return <Navigate to={`../${browsePath(startUrl)}`} replace />
  }

  return (
    <div className={styles.start}>
      <AddressBar key="start" initialValue="https://" />
      <p className={styles.sectionLabel}>Отметки</p>
      {entries.length === 0 ? (
        <p className={styles.empty}>Въведете адрес в лентата по-горе.</p>
      ) : (
        <div className={styles.pageList}>
          {entries.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={styles.pageCard}
              onClick={() => openAppRoute('browser', browsePath(entry.url))}
            >
              {entry.siteName && entry.siteName !== entry.label && (
                <span className={styles.pageSite}>{entry.siteName}</span>
              )}
              <span className={styles.pageTitle}>{entry.label}</span>
              <span className={styles.pageUrl}>{compactUrl(entry.url)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function PageScreen() {
  const { encodedUrl } = useParams()
  const { caseId } = useParams()
  const { back, openAppRoute } = usePhoneNavigation(caseId ?? '')
  const content = useCaseContent()
  const { gatesById } = content
  const solvedGates = useGameStore((state) => state.game.gates.solved)
  const dispatch = useGameStore((state) => state.dispatch)
  const requestedUrl = decodeAddress(encodedUrl)
  const page = findWebPageByUrl(content, requestedUrl)
  const gate = page?.gateId ? gatesById.get(page.gateId) : undefined
  const locked = Boolean(gate && !solvedGates.includes(gate.id))

  useEffect(() => {
    if (!requestedUrl) {
      return
    }

    dispatch({
      type: 'OPEN_URL',
      url: requestedUrl,
      ...(page ? { pageId: page.id } : {}),
      source: 'player',
    })

    if (!page) {
      return
    }

    dispatch({
      type: 'BOOKMARK_URL',
      url: page.url,
      label: page.title,
      siteName: page.site.name,
      source: 'system',
    })

    if (locked) {
      return
    }

    for (const link of page.links ?? []) {
      const target = findWebPageByUrl(content, link.url)
      dispatch({
        type: 'BOOKMARK_URL',
        url: link.url,
        label: link.label,
        ...(target ? { siteName: target.site.name } : {}),
        source: 'system',
      })
    }
  }, [content, dispatch, locked, page, requestedUrl])

  const openUrl = (url: string) => {
    openAppRoute('browser', browsePath(url))
  }

  return (
    <div className={styles.pageView}>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'browser', 'start'))}>
        Начало на браузъра
      </ScreenBack>

      <AddressBar key={requestedUrl} initialValue={requestedUrl} />

      {page ? (
        <WebPageView page={page} onOpenUrl={openUrl} />
      ) : (
        <div className={styles.notFound}>
          <p className={styles.notFoundCode}>404</p>
          <h1>Страницата не е намерена</h1>
          <p className={styles.empty}>
            Адресът <code>{requestedUrl || '—'}</code> не отговаря на налична страница.
          </p>
          <p className={styles.notFoundHint}>Проверете изписването на адреса и опитайте отново.</p>
        </div>
      )}
    </div>
  )
}

function MissingScreen() {
  const { caseId } = useParams()
  const { back } = usePhoneNavigation(caseId ?? '')

  return (
    <div className={styles.pageView}>
      <p className={styles.empty}>Браузърът не може да отвори този адрес.</p>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'browser', 'start'))}>
        Начало на браузъра
      </ScreenBack>
    </div>
  )
}
