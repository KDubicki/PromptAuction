import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PublicError } from './PublicError'

function Boom(): never {
  throw new Error('secret stack detail')
}

describe('PublicError', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows a plain message with a reload button, no links and no technical details', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const router = createMemoryRouter([{ path: '/', element: <Boom />, errorElement: <PublicError /> }])
    render(<RouterProvider router={router} />)

    expect(screen.getByText('Something went wrong on this page.')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByText(/secret stack detail/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
