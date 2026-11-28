import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ThemeSwitch } from './ThemeSwitch'

describe('ThemeSwitch', () => {
  it('shows all three choices under one label, with the current one pressed', () => {
    render(<ThemeSwitch preference="light" onChange={vi.fn()} />)

    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports a new choice, and ignores a click on the current one', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ThemeSwitch preference="system" onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Dark' }))
    expect(onChange).toHaveBeenCalledWith('dark')

    await user.click(screen.getByRole('button', { name: 'System' }))
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
