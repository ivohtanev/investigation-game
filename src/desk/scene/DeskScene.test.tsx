import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DeskScene } from './DeskScene'

describe('DeskScene', () => {
  it('opens the evidence board from the board object and its label', () => {
    const onOpenBoard = vi.fn()
    render(<DeskScene onOpenPhone={vi.fn()} onOpenCaseFile={vi.fn()} onOpenBoard={onOpenBoard} />)

    const board = screen.getByRole('button', { name: 'Отвори дъската с улики' })
    expect(within(board).getByText('Дъска')).toBeInTheDocument()

    fireEvent.click(board)

    expect(onOpenBoard).toHaveBeenCalledTimes(1)
  })
})
