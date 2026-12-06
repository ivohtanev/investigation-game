import styles from './DeskScene.module.css'

type DeskSceneProps = {
  onOpenPhone: () => void
}

/**
 * Minimal physical desk for M1. Only the phone is interactive; the remaining
 * hotspots become available in later milestones (case file M2, board M4,
 * notebook M3, photos M2).
 */
export function DeskScene({ onOpenPhone }: DeskSceneProps) {
  return (
    <section className={styles.stage} aria-label="Бюро">
      <div className={styles.wall} aria-hidden="true" />
      <div className={styles.board} aria-hidden="true">
        <span className={styles.boardPin} />
        <span className={styles.boardNote} />
        <span className={styles.boardThread} />
      </div>
      <div className={styles.surface} aria-hidden="true" />

      <button
        type="button"
        className={`${styles.object} ${styles.folder}`}
        disabled
        title="Папката на случая идва в следващ етап"
      >
        <span className={styles.folderSheet} aria-hidden="true" />
        <span className={styles.objectLabel}>Папка</span>
      </button>

      <button
        type="button"
        className={`${styles.object} ${styles.photos}`}
        disabled
        title="Снимките идват в следващ етап"
      >
        <span className={styles.photoStack} aria-hidden="true" />
        <span className={styles.objectLabel}>Снимки</span>
      </button>

      <button
        type="button"
        className={`${styles.object} ${styles.notebook}`}
        disabled
        title="Бележникът идва в следващ етап"
      >
        <span className={styles.notebookCover} aria-hidden="true" />
        <span className={styles.objectLabel}>Бележник</span>
      </button>

      <button
        type="button"
        className={`${styles.object} ${styles.boardHotspot}`}
        disabled
        title="Дъската с улики идва в следващ етап"
      >
        <span className={styles.objectLabel}>Дъска</span>
      </button>

      <button
        type="button"
        className={styles.phoneHotspot}
        onClick={onOpenPhone}
        aria-label="Отвори телефона"
      >
        <span className={styles.phoneGlow} aria-hidden="true" />
        <span className={styles.phone} aria-hidden="true">
          <span className={styles.phoneScreen}>
            <span className={styles.phoneTime}>21:40</span>
            <span className={styles.phoneNotification} />
          </span>
        </span>
        <span className={styles.phoneLabel}>Телефон</span>
      </button>
    </section>
  )
}
