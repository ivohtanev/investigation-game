import styles from './DeskScene.module.css'

type DeskSceneProps = {
  onOpenPhone: () => void
  onOpenCaseFile: () => void
  onOpenBoard: () => void
}

/**
 * Physical desk. The phone, the case folder and the evidence board are
 * interactive; the photo hotspot arrives in a later milestone. There is
 * deliberately no objective notebook (REWORK, ARCHITECTURE §8).
 */
export function DeskScene({ onOpenPhone, onOpenCaseFile, onOpenBoard }: DeskSceneProps) {
  return (
    <section className={styles.stage} aria-label="Бюро">
      <div className={styles.wall} aria-hidden="true" />
      <div className={styles.surface} aria-hidden="true" />

      <button
        type="button"
        className={styles.board}
        onClick={onOpenBoard}
        aria-label="Отвори дъската с улики"
      >
        <span className={styles.boardPin} aria-hidden="true" />
        <span className={styles.boardNote} aria-hidden="true" />
        <span className={styles.boardThread} aria-hidden="true" />
        <span className={`${styles.objectLabel} ${styles.boardLabel}`}>Дъска</span>
      </button>

      <button
        type="button"
        className={`${styles.object} ${styles.folder}`}
        onClick={onOpenCaseFile}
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
        className={styles.phoneHotspot}
        onClick={onOpenPhone}
        aria-label="Отвори телефона"
      >
        <span className={styles.phoneGlow} aria-hidden="true" />
        <span className={styles.phone} aria-hidden="true">
          <span className={styles.phoneScreen}>
            <span className={styles.phoneTime}>21:40</span>
          </span>
        </span>
        <span className={styles.phoneLabel}>Телефон</span>
      </button>
    </section>
  )
}
