import { useState, type FormEvent } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import type { SolutionQuestion } from '@/domain/content/schemas'
import { useGameStore } from '@/domain/game/store'
import styles from './SolutionForm.module.css'

/**
 * Explicit case conclusion form (ARCHITECTURE §9.8, §12.2).
 *
 * Questions are shown only when the player opens this form. A rejected answer
 * gets a neutral message; nothing marks which question was wrong.
 */
export function SolutionForm() {
  const { solution, characters, documents } = useCaseContent()
  const revealedDocuments = useGameStore((state) => state.game.revealed.documents)
  const attempts = useGameStore((state) => state.game.solution.attempts)
  const dispatch = useGameStore((state) => state.dispatch)
  const [answers, setAnswers] = useState<Record<string, string>>({})

  if (!solution) {
    return null
  }

  const lastAttempt = [...attempts].reverse().find((attempt) => attempt.solutionId === solution.id)
  const accepted = lastAttempt?.accepted ?? false
  const rejected = lastAttempt !== undefined && !lastAttempt.accepted
  const complete = solution.questions.every((question) => (answers[question.id] ?? '').trim())

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!complete || accepted) {
      return
    }

    dispatch({
      type: 'SUBMIT_SOLUTION',
      solutionId: solution.id,
      answers,
      source: 'player',
    })
  }

  const renderInput = (question: SolutionQuestion) => {
    const id = `solution-${question.id}`
    const value = answers[question.id] ?? ''
    const update = (next: string) => setAnswers((current) => ({ ...current, [question.id]: next }))

    if (question.kind === 'character') {
      return (
        <>
          <label htmlFor={id}>{question.prompt}</label>
          <select
            id={id}
            value={value}
            disabled={accepted}
            onChange={(event) => update(event.target.value)}
          >
            <option value="">Изберете…</option>
            {characters.map((character) => (
              <option key={character.id} value={character.id}>
                {character.name}
              </option>
            ))}
          </select>
        </>
      )
    }

    if (question.kind === 'document') {
      const available = documents.filter(
        (document) => document.placement !== 'hidden' || revealedDocuments.includes(document.id),
      )
      return (
        <>
          <label htmlFor={id}>{question.prompt}</label>
          <select
            id={id}
            value={value}
            disabled={accepted}
            onChange={(event) => update(event.target.value)}
          >
            <option value="">Изберете…</option>
            {available.map((document) => (
              <option key={document.id} value={document.id}>
                {document.title}
              </option>
            ))}
          </select>
        </>
      )
    }

    if (question.kind === 'choice') {
      return (
        <>
          <label htmlFor={id}>{question.prompt}</label>
          <select
            id={id}
            value={value}
            disabled={accepted}
            onChange={(event) => update(event.target.value)}
          >
            <option value="">Изберете…</option>
            {(question.options ?? []).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </>
      )
    }

    return (
      <>
        <label htmlFor={id}>{question.prompt}</label>
        <input
          id={id}
          type="text"
          value={value}
          disabled={accepted}
          onChange={(event) => update(event.target.value)}
          autoComplete="off"
        />
      </>
    )
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Заключение</p>
        <h2 className={styles.title}>{solution.title}</h2>
        <p className={styles.description}>
          Отговорете на въпросите въз основа на материалите. Проверката се извършва само при
          подаване.
        </p>
      </header>

      <div className={styles.questions}>
        {solution.questions.map((question) => (
          <fieldset key={question.id} className={styles.question}>
            {renderInput(question)}
          </fieldset>
        ))}
      </div>

      <footer className={styles.footer}>
        <button type="submit" className={styles.submit} disabled={!complete || accepted}>
          Подай заключение
        </button>

        <div aria-live="polite">
          {accepted && <p className={styles.accepted}>Заключението е прието.</p>}
          {rejected && (
            <p className={styles.rejected}>
              Заключението не съвпада с наличните доказателства. Прегледайте материалите и опитайте
              отново.
            </p>
          )}
        </div>
      </footer>
    </form>
  )
}
