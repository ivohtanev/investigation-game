import { describe, expect, it } from 'vitest'
import type { StoryBundle } from '@/domain/content/storySchemas'
import { GameEngine } from '@/domain/game/processor'
import { createInitialGameState } from '@/domain/game/types'
import { buildStoryRules, matchesFact } from './rules'

const story: StoryBundle = {
  scenes: [],
  objectives: [
    {
      id: 'read-report',
      title: 'Прочетете доклада',
      description: 'Отворете доклада.',
      order: 1,
      completeWhen: { documentRead: 'doc-report' },
    },
  ],
  triggers: [
    {
      id: 'report-read',
      on: 'DOCUMENT_READ',
      match: { documentId: 'doc-report' },
      when: { flag: 'case-opened' },
      run: [
        { type: 'setFlag', flag: 'report-seen', value: true },
        { type: 'notify', title: 'Нова улика', body: 'Докладът е прочетен.' },
      ],
    },
    {
      id: 'unlock-email',
      on: 'APP_OPENED',
      match: { appId: 'email' },
      run: [{ type: 'unlockApp', appId: 'email' }],
    },
  ],
}

describe('story rules', () => {
  it('matches only the requested fact fields', () => {
    expect(
      matchesFact(
        { type: 'DOCUMENT_READ', documentId: 'doc-report' },
        { documentId: 'doc-report' },
      ),
    ).toBe(true)
    expect(
      matchesFact({ type: 'DOCUMENT_READ', documentId: 'doc-other' }, { documentId: 'doc-report' }),
    ).toBe(false)
    expect(matchesFact({ type: 'CASE_STARTED', caseId: 'demo' }, undefined)).toBe(true)
  })

  it('runs trigger effects when fact and condition match', () => {
    const state = createInitialGameState('demo')
    state.story.flags['case-opened'] = true
    const engine = new GameEngine(state, { rules: buildStoryRules(story) })

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.state.story.flags['report-seen']).toBe(true)
    expect(result.notifications).toContainEqual({
      title: 'Нова улика',
      body: 'Докладът е прочетен.',
      deepLink: undefined,
    })
  })

  it('does not run a trigger when its condition is false', () => {
    const engine = new GameEngine(createInitialGameState('demo'), {
      rules: buildStoryRules(story),
    })

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.state.story.flags['report-seen']).toBeUndefined()
  })

  it('completes active objectives when completeWhen is satisfied', () => {
    const state = createInitialGameState('demo')
    state.story.objectives['read-report'] = 'active'
    const engine = new GameEngine(state, { rules: buildStoryRules(story) })

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.state.story.objectives['read-report']).toBe('done')
  })

  it('does not start or complete objectives that are not active', () => {
    const engine = new GameEngine(createInitialGameState('demo'), {
      rules: buildStoryRules(story),
    })

    const result = engine.dispatch({ type: 'READ_DOCUMENT', documentId: 'doc-report' })

    expect(result.state.story.objectives['read-report']).toBeUndefined()
  })
})
