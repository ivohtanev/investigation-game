import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App shell', () => {
  it('рендира foundation shell-а', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Основата е готова' })).toBeInTheDocument()
    expect(screen.getByText('engine v0.1.0')).toBeInTheDocument()
  })
})
