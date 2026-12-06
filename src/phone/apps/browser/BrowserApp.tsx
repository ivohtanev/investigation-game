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

/** Minimal browser: address bar, known pages and a 404 state. */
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
  const { pages } = useCaseContent()
  const { caseId } = useParams()
  const { openAppRoute } = usePhoneNavigation(caseId ?? '')

  return (
    <div className={styles.start}>
      <AddressBar key="start" initialValue="https://" />
      <p className={styles.sectionLabel}>Известни адреси</p>

      {pages.length === 0 ? (
        <p className={styles.empty}>Няма запазени адреси.</p>
      ) : (
        <div className={styles.pageList}>
          {pages.map((page) => (
            <button
              key={page.id}
              type="button"
              className={styles.pageCard}
              onClick={() => openAppRoute('browser', browsePath(page.url))}
            >
              <span className={styles.pageSite}>{page.site.name}</span>
              <span className={styles.pageTitle}>{page.title}</span>
              <span className={styles.pageUrl}>{page.url}</span>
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
  const dispatch = useGameStore((state) => state.dispatch)
  const requestedUrl = encodedUrl ? decodeURIComponent(encodedUrl) : ''
  const page = findWebPageByUrl(content, requestedUrl)

  useEffect(() => {
    if (page) {
      dispatch({ type: 'VISIT_PAGE', pageId: page.id, source: 'player' })
    }
  }, [dispatch, page])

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
            Адресът <code>{requestedUrl || '—'}</code> не съществува в този случай.
          </p>
          <p className={styles.notFoundHint}>
            Проверете дали адресът е записан правилно, или се върнете към известните страници.
          </p>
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
