import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from './store'

describe('game store notifications', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
  })

  it('stores dispatched notifications and dismisses them by id', () => {
    useGameStore.getState().dispatch({ type: 'NOTIFY', title: 'Нова улика', body: 'Текст' })

    const notifications = useGameStore.getState().notifications
    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({ title: 'Нова улика', body: 'Текст' })

    useGameStore.getState().dismissNotification(notifications[0]!.id)
    expect(useGameStore.getState().notifications).toHaveLength(0)
  })

  it('clears notifications on reset', () => {
    useGameStore.getState().dispatch({ type: 'NOTIFY', title: 'Нова улика', body: 'Текст' })
    useGameStore.getState().reset('demo')

    expect(useGameStore.getState().notifications).toEqual([])
  })
})
