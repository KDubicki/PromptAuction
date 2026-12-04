import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LoginPage } from './LoginPage'
import { apiClient } from '../api/client'
import { getAdminToken, setAdminToken } from '../auth'
import { createTestQueryClient } from '../test/test-utils'

vi.mock('../api/client', () => ({ apiClient: { post: vi.fn() } }))

function httpError(status: number, detail: string) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, {
    data: { detail },
    status,
    statusText: '',
    headers: {},
    config,
  })
}

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<div>Admin content</div>} />
          <Route path="/" element={<div>Live game content</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function logIn(password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Admin password'), password)
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset()
  })

  it('logs in and goes back to where the admin was', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { token: 'tok', expires_at: '2026-12-05T00:00:00Z' } })
    renderAt('/login?next=%2Fadmin')

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled()
    await logIn('secret')

    expect(await screen.findByText('Admin content')).toBeInTheDocument()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', { password: 'secret' })
    expect(getAdminToken()).toBe('tok')
  })

  it.each(['//evil.com', 'https://evil.com', ''])('goes to the live game instead of next=%s', async (next) => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { token: 'tok', expires_at: '2026-12-05T00:00:00Z' } })
    renderAt(`/login?next=${encodeURIComponent(next)}`)
    await logIn('secret')

    expect(await screen.findByText('Live game content')).toBeInTheDocument()
  })

  it('says so when the password is wrong, and keeps no token', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(httpError(401, 'Wrong password'))
    renderAt('/login?next=%2Fadmin')
    await logIn('nope')

    expect(await screen.findByText('Wrong password')).toBeInTheDocument()
    expect(screen.getByLabelText('Admin password')).toHaveAttribute('aria-invalid', 'true')
    expect(getAdminToken()).toBeNull()
  })

  it('asks the admin to wait after too many tries', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(httpError(429, 'Too many attempts'))
    renderAt('/login')
    await logIn('nope')

    expect(await screen.findByText('Too many tries. Wait a minute and try again.')).toBeInTheDocument()
  })

  it.each([
    [new AxiosError('Network Error', AxiosError.ERR_NETWORK), 'Cannot reach the API server.'],
    [new Error('boom'), 'Something went wrong. Try again.'],
  ])('explains any other failure: %s', async (failure, message) => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(failure)
    renderAt('/login')
    await logIn('secret')

    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it('skips the form when the admin already holds a token', () => {
    setAdminToken('tok')
    renderAt('/login?next=%2Fadmin')

    expect(screen.getByText('Admin content')).toBeInTheDocument()
    expect(apiClient.post).not.toHaveBeenCalled()
  })
})
