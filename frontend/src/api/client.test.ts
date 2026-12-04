import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getAdminToken, setAdminToken } from '../auth'

describe('apiClient', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('defaults to http://localhost:8000/api when VITE_API_BASE_URL is unset', async () => {
    const { apiClient } = await import('./client')
    expect(apiClient.defaults.baseURL).toBe('http://localhost:8000/api')
  })

  it('uses VITE_API_BASE_URL when it is provided', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://example.test/api')
    const { apiClient } = await import('./client')
    expect(apiClient.defaults.baseURL).toBe('https://example.test/api')
  })

  it('sets a 5 second timeout', async () => {
    const { apiClient } = await import('./client')
    expect(apiClient.defaults.timeout).toBe(5000)
  })
})

/** Answers every request with `status`, the way axios' own adapters settle a response. */
function respondWith(status: number, seen: InternalAxiosRequestConfig[] = []): AxiosAdapter {
  return async (config) => {
    seen.push(config)
    const response = { data: {}, status, statusText: '', headers: {}, config }
    if (status < 400) return response
    throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response)
  }
}

describe('apiClient admin token', () => {
  const assign = vi.fn()

  function stubLocation(pathname: string, search = '') {
    assign.mockReset()
    vi.stubGlobal('location', { pathname, search, assign })
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the bearer header only when a token is stored', async () => {
    const { apiClient } = await import('./client')
    const seen: InternalAxiosRequestConfig[] = []

    await apiClient.get('/game-sessions', { adapter: respondWith(200, seen) })
    expect(AxiosHeaders.from(seen[0].headers).has('Authorization')).toBe(false)

    setAdminToken('tok')
    await apiClient.get('/game-sessions', { adapter: respondWith(200, seen) })
    expect(AxiosHeaders.from(seen[1].headers).get('Authorization')).toBe('Bearer tok')
  })

  it('on a 401 from an admin call, drops the token and sends the admin to log in, then back', async () => {
    const { apiClient } = await import('./client')
    setAdminToken('expired')
    stubLocation('/admin', '?x=1')

    await expect(apiClient.get('/game-sessions', { adapter: respondWith(401) })).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(getAdminToken()).toBeNull()
    expect(assign).toHaveBeenCalledWith('/login?next=%2Fadmin%3Fx%3D1')
  })

  it.each(['/watch/t', '/auth/login'])('leaves a 401 from the public call %s alone', async (url) => {
    const { apiClient } = await import('./client')
    setAdminToken('tok')
    stubLocation('/watch/t')

    await expect(apiClient.get(url, { adapter: respondWith(401) })).rejects.toBeInstanceOf(AxiosError)
    expect(getAdminToken()).toBe('tok')
    expect(assign).not.toHaveBeenCalled()
  })

  it('does not redirect again from the login page', async () => {
    const { apiClient } = await import('./client')
    setAdminToken('tok')
    stubLocation('/login', '?next=%2F')

    await expect(apiClient.get('/game-sessions', { adapter: respondWith(401) })).rejects.toBeInstanceOf(AxiosError)
    expect(assign).not.toHaveBeenCalled()
  })

  it('passes other failures through untouched', async () => {
    const { apiClient } = await import('./client')
    setAdminToken('tok')
    stubLocation('/admin')

    await expect(apiClient.get('/game-sessions', { adapter: respondWith(500) })).rejects.toMatchObject({
      response: { status: 500 },
    })
    await expect(
      apiClient.get('/game-sessions', {
        adapter: async () => {
          throw new Error('offline')
        },
      }),
    ).rejects.toThrow('offline')
    expect(getAdminToken()).toBe('tok')
    expect(assign).not.toHaveBeenCalled()
  })
})
