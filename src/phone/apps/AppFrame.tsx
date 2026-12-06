import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { usePhoneNavigation } from '@/phone/navigation/usePhoneNavigation'
import styles from './AppFrame.module.css'

type AppFrameProps = {
  title: string
  children: ReactNode
  action?: ReactNode
}

/**
 * Shared phone-app chrome: a small header that returns to the home screen and
 * a scrollable content area. Individual apps own their nested routes.
 */
export function AppFrame({ title, children, action }: AppFrameProps) {
  const { caseId } = useParams()
  const { goHome } = usePhoneNavigation(caseId ?? '')

  return (
    <section className={styles.screen} aria-label={title}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={goHome}>
          <span aria-hidden="true">←</span> Начало
        </button>
        <span className={styles.title}>{title}</span>
        <span className={styles.action}>{action}</span>
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  )
}

export function ScreenBack({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button type="button" className={styles.screenBack} onClick={onClick}>
      <span aria-hidden="true">←</span> {children}
    </button>
  )
}
