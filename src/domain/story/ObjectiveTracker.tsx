import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import styles from './ObjectiveTracker.module.css'

/** Compact objective list for the desk (ARCHITECTURE §10.4). */
export function ObjectiveTracker() {
  const { story } = useCaseContent()
  const objectiveStates = useGameStore((state) => state.game.story.objectives)

  if (!story) {
    return null
  }

  const visible = [...story.objectives]
    .sort((left, right) => left.order - right.order)
    .filter((objective) => objectiveStates[objective.id] !== undefined)

  if (visible.length === 0) {
    return null
  }

  return (
    <section className={styles.tracker} aria-label="Цели">
      <p className={styles.title}>Цели</p>
      <ul className={styles.list}>
        {visible.map((objective) => {
          const done = objectiveStates[objective.id] === 'done'
          return (
            <li key={objective.id} className={done ? styles.done : styles.active}>
              <span className={styles.marker} aria-hidden="true">
                {done ? '✓' : '•'}
              </span>
              <span>{objective.title}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
