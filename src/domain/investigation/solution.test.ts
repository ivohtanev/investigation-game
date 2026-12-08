import { describe, expect, it } from 'vitest'
import type { CaseSolution } from '@/domain/content/schemas'
import { createSolutionValidator, isAnswerCorrect, verifySolution } from './solution'

const solution: CaseSolution = {
  id: 'solution-demo',
  title: 'Заключение',
  questions: [
    { id: 'q-shooter', prompt: 'Кой е стрелял?', kind: 'character', correct: 'vivian-marsh' },
    {
      id: 'q-contradiction',
      prompt: 'Кое твърдение е опровергано?',
      kind: 'choice',
      options: ['Че не е отваряла вратата', 'Че е звъняла два пъти'],
      correct: 'Че не е отваряла вратата',
    },
    { id: 'q-source', prompt: 'Кой документ?', kind: 'document', correct: 'doc-dispatch-hidden' },
    { id: 'q-note', prompt: 'Какво показва записът?', kind: 'text', correct: 'Отворена врата' },
  ],
  outroSceneId: 'outro',
  wrongAnswerPolicy: 'neutral',
}

const correctAnswers = {
  'q-shooter': 'vivian-marsh',
  'q-contradiction': 'Че не е отваряла вратата',
  'q-source': 'doc-dispatch-hidden',
  'q-note': '  отворена   врата ',
}

describe('isAnswerCorrect', () => {
  it('matches choice, character and document answers exactly', () => {
    expect(isAnswerCorrect(solution.questions[0]!, 'vivian-marsh')).toBe(true)
    expect(isAnswerCorrect(solution.questions[0]!, 'Vivian-Marsh')).toBe(false)
    expect(isAnswerCorrect(solution.questions[1]!, 'Че не е отваряла вратата')).toBe(true)
    expect(isAnswerCorrect(solution.questions[1]!, 'Че е звъняла два пъти')).toBe(false)
  })

  it('normalizes whitespace and case for text answers', () => {
    expect(isAnswerCorrect(solution.questions[3]!, 'ОТВОРЕНА врата')).toBe(true)
    expect(isAnswerCorrect(solution.questions[3]!, 'отворена врата после')).toBe(false)
  })

  it('rejects empty and missing answers', () => {
    expect(isAnswerCorrect(solution.questions[0]!, '   ')).toBe(false)
    expect(isAnswerCorrect(solution.questions[0]!, undefined)).toBe(false)
  })
})

describe('verifySolution', () => {
  it('requires every question to be correct', () => {
    expect(verifySolution(solution, correctAnswers)).toBe(true)
    expect(verifySolution(solution, { ...correctAnswers, 'q-shooter': 'someone-else' })).toBe(false)
    expect(verifySolution(solution, { ...correctAnswers, 'q-note': '' })).toBe(false)
  })
})

describe('createSolutionValidator', () => {
  it('returns the outro only for the matching solution and correct answers', () => {
    const validator = createSolutionValidator(solution)

    expect(validator('solution-demo', correctAnswers)).toEqual({
      ok: true,
      outroSceneId: 'outro',
    })
    expect(validator('solution-other', correctAnswers)).toEqual({ ok: false })
    expect(validator('solution-demo', { ...correctAnswers, 'q-note': 'грешно' })).toEqual({
      ok: false,
    })
  })

  it('falls back to the manifest outro when the solution has none', () => {
    const withoutOutro: CaseSolution = { ...solution, outroSceneId: undefined }
    const validator = createSolutionValidator(withoutOutro, 'manifest-outro')

    expect(validator('solution-demo', correctAnswers)).toEqual({
      ok: true,
      outroSceneId: 'manifest-outro',
    })
  })
})
