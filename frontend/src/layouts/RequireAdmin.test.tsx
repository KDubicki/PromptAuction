import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RequireAdmin } from './RequireAdmin'
import { apiClient } from '../api/client'
import { getAdminToken, setAdminToken } from '../auth'
import { createTestQueryClient } from '../test/test-utils'

vi.mock('../api/client', () => ({ apiClient: { get: vi.fn() } }))

function LoginProbe() {
  const { search } = useLocation()
  return <div>Login page {search}</div>
}

function unauthorized() {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed with status code 401', AxiosError.ERR_BAD_REQUEST, config, null, {
    data: { detail: 'Not authenticated' },
    status: 401,
    statusText: '',
    headers: {},
    config,
  })
}

const offline = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK)

function renderAt(path: string, queryClient: QueryClient = createTestQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<div>Admin content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('RequireAdmin', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset()
  })

  it('sends a visitor without a token to log in, remembering where they were', () => {
    renderAt('/admin?x=1')
    expect(screen.getByText('Login page ?next=%2Fadmin%3Fx%3D1')).toBeInTheDocument()
    expect(apiClient.get).not.toHaveBeenCalled()
  })

  it('checks a stored token, then shows the page', async () => {
    setAdminToken('tok')
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { status: 'ok' } })
    renderAt('/admin')

    expect(screen.getByRole('progressbar', { name: 'Checking your login' })).toBeInTheDocument()
    expect(await screen.findByText('Admin content')).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me')
  })

  it('sends the admin to log in when the server turns the token down, and drops it', async () => {
    setAdminToken('expired')
    vi.mocked(apiClient.get).mockRejectedValueOnce(unauthorized())
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(['roster'], [{ prompt_text: 'secret' }])
    renderAt('/admin', queryClient)

    expect(await screen.findByText('Login page ?next=%2Fadmin')).toBeInTheDocument()
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument()
    expect(getAdminToken()).toBeNull()
    await waitFor(() => expect(queryClient.getQueryCache().getAll()).toEqual([]))
  })

  it('keeps the token when the server cannot be reached, and checks again on request', async () => {
    const user = userEvent.setup()
    setAdminToken('tok')
    vi.mocked(apiClient.get).mockRejectedValueOnce(offline()).mockResolvedValueOnce({ data: { status: 'ok' } })
    renderAt('/admin')

    expect(await screen.findByText(/Cannot reach the API server\./)).toBeInTheDocument()
    expect(screen.queryByText(/Login page/)).not.toBeInTheDocument()
    expect(getAdminToken()).toBe('tok')

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Admin content')).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledTimes(2)
  })

  it('keeps showing the page when a later check fails', async () => {
    setAdminToken('tok')
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { status: 'ok' } }).mockRejectedValueOnce(offline())
    const queryClient = createTestQueryClient()
    renderAt('/admin', queryClient)
    expect(await screen.findByText('Admin content')).toBeInTheDocument()

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['auth', 'me'] })
      // TanStack notifies observers on the next tick; let the guard re-render before asserting.
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(queryClient.getQueryState(['auth', 'me'])?.status).toBe('error')
    expect(screen.getByText('Admin content')).toBeInTheDocument()
    expect(getAdminToken()).toBe('tok')
  })
})
