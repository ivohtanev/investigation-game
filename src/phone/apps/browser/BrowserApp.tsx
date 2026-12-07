import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { findWebPageByUrl } from '@/domain/content/loader'
import { useGameStore } from '@/domain/game/store'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { WebPageView } from '@/renderers/web/WebPageView'
import { AppFrame, ScreenBack } from '../AppFrame'
import styles from './BrowserApp.module.css'

/**
 * Discovery-first browser (ARCHITECTURE §7.4, §10.1):
 * Exposes only an address bar, page/gate renderer and neutral 404.
 * No bookmarks or list of known URLs.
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
  const { manifest } = useCaseContent()
  const startUrl = manifest.entry.startUrl

  if (startUrl) {
    return <Navigate to={`../${browsePath(startUrl)}`} replace />
  }

  return (
    <div className={styles.start}>
      <AddressBar key="start" initialValue="https://" />
      <p className={styles.empty}>Въведете адрес в лентата по-горе.</p>
    </div>
  )
}

function PageScreen() {
  const { encodedUrl } = useParams()
  const { caseId } = useParams()
  const { back, openAppRoute } = usePhoneNavigation(caseId ?? '')
  const content = useCaseContent()
  const dispatch = useGameStore((state) => state.dispatch)
  const requestedUrl = decodeAddress(encodedUrl)
  const page = findWebPageByUrl(content, requestedUrl)

  useEffect(() => {
    if (requestedUrl) {
      dispatch({
        type: 'OPEN_URL',
        url: requestedUrl,
        ...(page ? { pageId: page.id } : {}),
        source: 'player',
      })
    }
  }, [dispatch, page, requestedUrl])

  const openUrl = (url: string) => {
    openAppRoute('browser', browsePath(url))
  }

  return (
    <div className={styles.pageView}>
      <ScreenBack onClick={() => back(paths.phoneApp(caseId ?? '', 'browser', 'start'))}>
        Начало на браузъра
      </ScreenBack>

      <AddressBar key={page?.url ?? requestedUrl} initialValue={page?.url ?? requestedUrl} />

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
