import { clsx } from 'clsx'
import type { ReactNode } from 'react'
import styles from './PinButton.module.css'

type PinButtonProps = {
  children: ReactNode
  onClick: () => void
  className?: string
  size?: 'md' | 'lg'
}

/**
 * Shared call-to-action for the only two places where the player adds an
 * evidence item to the board. Keeping one component keeps the affordance
 * consistent: an arrow icon, an accent border and a slow attention pulse.
 */
export function PinButton({ children, onClick, className, size = 'md' }: PinButtonProps) {
  return (
    <button
      type="button"
      className={clsx(styles.button, size === 'lg' && styles.large, className)}
      onClick={onClick}
    >
      <span className={styles.icon} aria-hidden="true">
        ↑
      </span>
      <span>{children}</span>
    </button>
  )
}
