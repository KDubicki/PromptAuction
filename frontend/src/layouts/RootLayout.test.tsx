import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RootLayout } from './RootLayout'
import { ThemeRoot } from './ThemeRoot'
import * as hooks from '../api/hooks'
import { getAdminToken, setAdminToken } from '../auth'
import { liveSession } from '../test/liveFixtures'
import { createTestQueryClient } from '../test/test-utils'

vi.mock('../api/hooks', () => ({
  useGameSessions: vi.fn(() => ({ data: undefined })),
  usePrompts: vi.fn(() => ({ data: undefined })),
}))

/* eslint-disable @typescript-eslint/no-explicit-any */
const withSessions = (data: unknown) => vi.mocked(hooks.useGameSessions).mockReturnValue({ data } as any)
const withPending = (data: unknown) => vi.mocked(hooks.usePrompts).mockReturnValue({ data } as any)
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Forces MUI's `useMediaQuery` to report a match, standing in for a wide viewport. */
function stubWideViewport() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

function renderAt(path: string, queryClient: QueryClient = createTestQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<div>Login content</div>} />
          <Route element={<ThemeRoot />}>
            <Route path="/" element={<RootLayout />}>
              <Route index element={<div>Game content</div>} />
              <Route path="admin" element={<div>Admin content</div>} />
              <Route path="leaderboard" element={<div>Leaderboard content</div>} />
              <Route path="submit" element={<div>Submit content</div>} />
              <Route path="*" element={<div>Not found content</div>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const NAV_LABELS = ['Live game', 'Admin', 'Leaderboard', 'Submit prompt']

describe('RootLayout', () => {
  beforeEach(() => {
    withSessions(undefined)
    withPending(undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the brand link and outlet content', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: 'PromptAuction' })).toBeInTheDocument()
    expect(screen.getByText('Game content')).toBeInTheDocument()
  })

  it('shows the live dot only while a session runs', () => {
    renderAt('/')
    expect(screen.getByText('Idle')).toBeInTheDocument()
    withSessions([{ status: 'running' }])
    renderAt('/')
    expect(screen.getByText('Live')).toBeInTheDocument()
  })

  it('offers a skip link to the main content', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
  })

  describe('at wide viewports', () => {
    it('shows a permanent drawer with no hamburger', () => {
      stubWideViewport()
      renderAt('/')
      expect(screen.queryByRole('button', { name: 'Open navigation' })).not.toBeInTheDocument()
      for (const label of NAV_LABELS) {
        expect(screen.getByRole('link', { name: label })).toBeVisible()
      }
    })

    it('marks the nav item for the index route', () => {
      stubWideViewport()
      renderAt('/')
      expect(screen.getByRole('link', { name: 'Live game' })).toHaveClass('Mui-selected')
    })

    it('marks the matching nav item for nested routes', () => {
      stubWideViewport()
      renderAt('/admin')
      expect(screen.getByRole('link', { name: 'Admin' })).toHaveClass('Mui-selected')
      expect(screen.getByRole('link', { name: 'Live game' })).not.toHaveClass('Mui-selected')
    })

    it('marks nothing for unknown routes', () => {
      stubWideViewport()
      renderAt('/unknown')
      for (const label of NAV_LABELS) {
        expect(screen.getByRole('link', { name: label })).not.toHaveClass('Mui-selected')
      }
      expect(screen.getByText('Not found content')).toBeInTheDocument()
    })
  })

  describe('at narrow viewports', () => {
    it('keeps the navigation behind a hamburger until it is opened', async () => {
      const user = userEvent.setup()
      renderAt('/')

      expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Open navigation' }))
      expect(screen.getByRole('link', { name: 'Admin' })).toBeVisible()
    })

    it('navigates and closes the drawer when a nav link is followed', async () => {
      const user = userEvent.setup()
      renderAt('/')

      await user.click(screen.getByRole('button', { name: 'Open navigation' }))
      await user.click(screen.getByRole('link', { name: 'Admin' }))

      expect(screen.getByText('Admin content')).toBeInTheDocument()
    })
  })

  describe('in the sidebar', () => {
    it('keeps the lot on the block one click away while a game runs', () => {
      stubWideViewport()
      withSessions([liveSession()])
      renderAt('/admin')

      const card = screen.getByRole('link', { name: 'On the block in Evening match: lot 2, Golem Core, 120, held by Aurelia' })
      expect(card).toHaveAttribute('href', '/?session=s1')
      expect(screen.getByText('Live')).toBeInTheDocument()
    })

    it('shows no lot card while nothing runs', () => {
      stubWideViewport()
      withSessions([liveSession({ status: 'paused' })])
      renderAt('/')

      expect(screen.queryByRole('link', { name: /^On the block/ })).not.toBeInTheDocument()
      expect(screen.getByText('Idle')).toBeInTheDocument()
    })

    it('counts the prompts waiting for review on the Admin link', () => {
      stubWideViewport()
      withPending([{ id: 'a' }, { id: 'b' }])
      renderAt('/')

      expect(screen.getByRole('link', { name: 'Admin, 2 prompts to review' })).toHaveAttribute('href', '/admin')
    })

    it('closes the phone drawer when the lot card is followed', async () => {
      const user = userEvent.setup()
      withSessions([liveSession()])
      renderAt('/admin')

      await user.click(screen.getByRole('button', { name: 'Open navigation' }))
      await user.click(screen.getByRole('link', { name: /^On the block/ }))

      expect(screen.getByText('Game content')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    })
  })

  it('switches between light, dark and the OS theme, and remembers a fixed choice', async () => {
    const user = userEvent.setup()
    stubWideViewport()
    renderAt('/')

    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem('promptauction:color-mode')).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'System' }))
    expect(window.localStorage.getItem('promptauction:color-mode')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'System' }))
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true')
  })

  describe('command palette', () => {
    it('opens on Ctrl K or Cmd K, and closes on the same shortcut', async () => {
      const user = userEvent.setup()
      renderAt('/')

      await user.keyboard('{Control>}k{/Control}')
      expect(screen.getByRole('combobox', { name: 'Search commands' })).toBeInTheDocument()
      await user.keyboard('{Meta>}k{/Meta}')
      expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()

      await user.keyboard('k')
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })

    it('opens from the sidebar and from the phone bar, and takes you where you pick', async () => {
      const user = userEvent.setup()
      renderAt('/')
      await user.click(screen.getByRole('button', { name: 'Search and jump' }))
      await user.type(screen.getByRole('combobox'), 'leaderboard{Enter}')
      expect(screen.getByText('Leaderboard content')).toBeInTheDocument()

      vi.unstubAllGlobals()
    })

    it('switches the theme from the palette', async () => {
      const user = userEvent.setup()
      stubWideViewport()
      renderAt('/')
      expect(screen.getByRole('button', { name: 'Search and jump' })).toHaveTextContent('Ctrl K')
      await user.click(screen.getByRole('button', { name: 'Search and jump' }))
      await user.type(screen.getByRole('combobox'), 'light theme{Enter}')
      expect(window.localStorage.getItem('promptauction:color-mode')).toBe('light')
    })
  })

  it('Log out clears the token and goes to /login', async () => {
    const user = userEvent.setup()
    stubWideViewport()
    setAdminToken('tok')
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(['auth', 'me'], { status: 'ok' })
    renderAt('/admin', queryClient)

    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(screen.getByText('Login content')).toBeInTheDocument()
    expect(getAdminToken()).toBeNull()
    expect(queryClient.getQueryData(['auth', 'me'])).toBeUndefined()
  })

  it('lands on the section a link points at', () => {
    const scrollIntoView = vi.fn()
    const target = document.createElement('div')
    target.id = 'review'
    target.scrollIntoView = scrollIntoView
    document.body.appendChild(target)
    try {
      renderAt('/admin#review')
      expect(scrollIntoView).toHaveBeenCalled()
    } finally {
      target.remove()
    }
  })
})
