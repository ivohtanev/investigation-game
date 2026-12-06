import { useRef, type ReactNode } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { paths } from '@/app/routes'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import { useScreenFocus } from '@/phone/navigation/useScreenFocus'
import { useScrollRestoration } from '@/phone/navigation/useScrollRestoration'
import styles from './AppFrame.module.css'

type AppFrameProps = {
  title: string
  children: ReactNode
  action?: ReactNode
}

/**
 * Shared phone-app chrome: a back button that follows phone history and a
 * scrollable content area. Individual apps own their nested routes.
 */
export function AppFrame({ title, children, action }: AppFrameProps) {
  const { caseId } = useParams()
  const location = useLocation()
  const { back } = usePhoneNavigation(caseId ?? '')
  const screenRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  useScreenFocus(screenRef, location.key)
  useScrollRestoration(bodyRef, location.key)

  return (
    <section ref={screenRef} tabIndex={-1} className={styles.screen} aria-label={title}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.back}
          onClick={() => back(paths.phoneHome(caseId ?? ''))}
        >
          <span aria-hidden="true">←</span> Назад
        </button>
        <span className={styles.title}>{title}</span>
        <span className={styles.action}>{action}</span>
      </header>
      <div ref={bodyRef} className={styles.body}>
        {children}
      </div>
    </section>
  )
}

export function ScreenBack({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className={styles.screenBack} onClick={onClick}>
      <span aria-hidden="true">←</span> {children}
    </button>
  )
}
