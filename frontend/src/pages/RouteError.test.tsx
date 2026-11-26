import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RouteError, ShellError } from './RouteError'

function Boom({ error }: { error: unknown }): never {
  throw error
}

function renderCrash(error: unknown, shell = false) {
  const router = createMemoryRouter(
    shell
      ? [{ path: '/', element: <Boom error={error} />, errorElement: <ShellError /> }]
      : [
          {
            path: '/',
            element: (
              <div>
                <nav>Navigation</nav>
                <Outlet />
              </div>
            ),
            children: [{ errorElement: <RouteError />, children: [{ index: true, element: <Boom error={error} /> }] }],
          },
          { path: '/elsewhere', element: <p>Somewhere else</p> },
        ],
  )
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('RouteError', () => {
  it('replaces a crashed page but keeps the layout around it', () => {
    renderCrash(new Error('lots is undefined'))
    expect(screen.getByText('Navigation')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'This page stopped working' })).toBeInTheDocument()
    expect(screen.getByText('lots is undefined')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the live game' })).toHaveAttribute('href', '/')
  })

  it('reloads the page on request', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    renderCrash(new Error('x'))
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('describes a thrown string', () => {
    renderCrash('plain text failure')
    expect(screen.getByText('plain text failure')).toBeInTheDocument()
  })

  it('names an error without a message by its type', () => {
    renderCrash(new TypeError())
    expect(screen.getByText('TypeError')).toBeInTheDocument()
  })

  it('falls back for values that are not errors, and themes itself when the shell crashed', () => {
    renderCrash({ code: 7 }, true)
    expect(screen.getByRole('heading', { name: 'This page stopped working' })).toBeInTheDocument()
    expect(screen.getByText('Unknown error')).toBeInTheDocument()
  })
})
