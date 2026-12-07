import { useState, type FormEvent } from 'react'
import type { Gate } from '@/domain/content/schemas'
import { useGameStore } from '@/domain/game/store'
import styles from './GateForm.module.css'

type GateFormProps = {
  gate: Gate
  onSolved?: () => void
}

/**
 * Diegetic login / passcode gate (ARCHITECTURE §9.3).
 * Dispatches SUBMIT_GATE and renders a neutral rejection without hints.
 */
export function GateForm({ gate, onSolved }: GateFormProps) {
  const dispatch = useGameStore((state) => state.dispatch)
  const [username, setUsername] = useState('')
  const [secret, setSecret] = useState('')
  const [error, setError] = useState<string | null>(null)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const result = dispatch({
      type: 'SUBMIT_GATE',
      gateId: gate.id,
      ...(gate.kind === 'credentials' ? { username } : {}),
      secret,
      source: 'player',
    })

    const solved = result.facts.some(
      (fact) => fact.type === 'GATE_SOLVED' && fact.gateId === gate.id,
    )

    if (solved) {
      setError(null)
      setSecret('')
      onSolved?.()
      return
    }

    setError(gate.failureMessage ?? 'Невалидни данни за достъп.')
  }

  return (
    <section className={styles.gate} aria-label={gate.title ?? 'Защитен достъп'}>
      <h2 className={styles.title}>{gate.title ?? 'Служебен вход'}</h2>
      {gate.prompt && <p className={styles.prompt}>{gate.prompt}</p>}

      <form className={styles.form} onSubmit={onSubmit}>
        {gate.kind === 'credentials' && (
          <label className={styles.field}>
            <span>Потребител</span>
            <input
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              required
            />
          </label>
        )}

        <label className={styles.field}>
          <span>{gate.kind === 'credentials' ? 'Парола' : 'Код за достъп'}</span>
          <input
            type="password"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            autoComplete="off"
            required
          />
        </label>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.submit}>
          Вход
        </button>
      </form>
    </section>
  )
}
