import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { router } from './router'
import * as hooks from './api/hooks'
import { setAdminToken } from './auth'
import { liveSession } from './test/liveFixtures'

vi.mock('./components/GoogleFormSourcePanel', () => ({ GoogleFormSourcePanel: () => null }))
vi.mock('./components/SessionsPanel', () => ({ SessionsPanel: () => null }))
vi.mock('./components/SessionRoster', () => ({ SessionRoster: () => null }))
vi.mock('./components/PlayersPanel', () => ({ PlayersPanel: () => null }))

vi.mock('./api/hooks', () => ({
  usePrompts: vi.fn(),
  useUpdatePromptStatus: vi.fn(),
  useGameSessions: vi.fn(() => ({ data: [] })),
  useSessionBids: vi.fn(() => ({ data: [] })),
  useEntryForm: vi.fn(() => ({ data: null })),
  usePlayers: vi.fn(() => ({ data: [] })),
  useGoogleFormStatus: vi.fn(() => ({ data: undefined })),
  useAdminCheck: vi.fn(() => ({ isSuccess: true, isPending: false, isError: false, data: { status: 'ok' } })),
  useLogin: vi.fn(() => ({ mutate: vi.fn(), isPending: false, error: null })),
  isNotFound: vi.fn(() => false),
  useWatchSession: vi.fn(() => ({ data: undefined, isLoading: true })),
  useWatchBids: vi.fn(() => ({ data: [] })),
}))

function renderRouter() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('router', () => {
  beforeEach(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.usePrompts).mockReturnValue({ data: [] } as any)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useUpdatePromptStatus).mockReturnValue({ mutate: vi.fn() } as any)
    vi.mocked(hooks.usePrompts).mockClear()
    setAdminToken('tok')
    await act(async () => {
      await router.navigate('/')
    })
  })

  it('renders the GamePage at the index route', () => {
    renderRouter()
    expect(screen.getByRole('heading', { name: 'Live game' })).toBeInTheDocument()
  })

  it('navigates to the admin route', async () => {
    renderRouter()
    await act(async () => {
      await router.navigate('/admin')
    })
    expect(screen.getByRole('heading', { name: 'Admin' })).toBeInTheDocument()
  })

  it('navigates to the leaderboard route', async () => {
    renderRouter()
    await act(async () => {
      await router.navigate('/leaderboard')
    })
    expect(screen.getByRole('heading', { name: 'Leaderboard' })).toBeInTheDocument()
  })

  it('navigates to the submit route', async () => {
    renderRouter()
    await act(async () => {
      await router.navigate('/submit')
    })
    expect(screen.getByRole('heading', { name: 'Submit a prompt' })).toBeInTheDocument()
  })

  it('without a token, / shows the login page', async () => {
    window.localStorage.clear()
    renderRouter()
    await act(async () => {
      await router.navigate('/')
    })
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Admin password')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('?next=%2F')
  })

  it('opens a player link without a token on the watch page, not the login page', async () => {
    window.localStorage.clear()
    vi.mocked(hooks.useGameSessions).mockClear()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useWatchSession).mockReturnValue({ data: liveSession({ name: 'Evening match', status: 'pending', auction: null, lots: [] }) } as any)
    renderRouter()
    await act(async () => {
      await router.navigate('/watch/abc')
    })
    expect(router.state.location.pathname).toBe('/watch/abc')
    expect(hooks.useWatchSession).toHaveBeenCalledWith('abc')
    expect(screen.getByRole('heading', { name: "The game hasn't started yet" })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
    expect(hooks.useGameSessions).not.toHaveBeenCalled()
  })

  it('opens /submit without a token, outside the admin chrome', async () => {
    window.localStorage.clear()
    renderRouter()
    await act(async () => {
      await router.navigate('/submit')
    })
    expect(router.state.location.pathname).toBe('/submit')
    expect(screen.getByRole('heading', { name: 'Submit a prompt' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
    expect(hooks.usePrompts).not.toHaveBeenCalled()
  })

  it('renders the NotFoundPage for unknown routes', async () => {
    renderRouter()
    await act(async () => {
      await router.navigate('/does-not-exist')
    })
    expect(screen.getByText('404')).toBeInTheDocument()
  })
})
