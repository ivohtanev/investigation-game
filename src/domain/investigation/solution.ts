import type { CaseSolution, SolutionQuestion } from '@/domain/content/schemas'

/**
 * Solution validation (ARCHITECTURE §9.8, §12.2).
 *
 * The only place a deduction is judged is the explicit submission form. The
 * board never says that a connection is right or wrong, and a rejected answer
 * produces a neutral message with no hint.
 */

export type SolutionValidationResult = {
  ok: boolean
  outroSceneId?: string
}

export type SolutionValidator = (
  solutionId: string,
  answers: Record<string, string>,
) => SolutionValidationResult

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('bg')
}

export function isAnswerCorrect(question: SolutionQuestion, answer: string | undefined): boolean {
  if (typeof answer !== 'string') {
    return false
  }

  const trimmed = answer.trim()
  if (!trimmed) {
    return false
  }

  if (question.kind === 'text') {
    return normalizeText(trimmed) === normalizeText(question.correct)
  }

  return trimmed === question.correct
}

export function verifySolution(solution: CaseSolution, answers: Record<string, string>): boolean {
  return solution.questions.every((question) => isAnswerCorrect(question, answers[question.id]))
}

/**
 * The solution may omit its own outro; the manifest entry then supplies the
 * scene that runs after an accepted conclusion (ARCHITECTURE §9.7, §9.8).
 */
export function createSolutionValidator(
  solution: CaseSolution,
  manifestOutroSceneId?: string,
): SolutionValidator {
  const outroSceneId = solution.outroSceneId ?? manifestOutroSceneId

  return (solutionId, answers) => {
    if (solutionId !== solution.id || !verifySolution(solution, answers)) {
      return { ok: false }
    }

    return {
      ok: true,
      ...(outroSceneId ? { outroSceneId } : {}),
    }
  }
}
