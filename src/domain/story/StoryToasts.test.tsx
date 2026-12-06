import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '@/domain/game/store'
import { StoryToasts } from './StoryToasts'

describe('StoryToasts', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
  })

  it('renders story notifications and closes them', () => {
    useGameStore.getState().dispatch({ type: 'NOTIFY', title: 'Нова улика', body: 'Текст' })
    render(<StoryToasts />)

    expect(screen.getByText('Нова улика')).toBeInTheDocument()
    expect(screen.getByText('Текст')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Затвори известие: Нова улика' }))

    expect(screen.queryByText('Нова улика')).not.toBeInTheDocument()
  })
})
