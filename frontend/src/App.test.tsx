import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import App from './App'
import { setAdminToken } from './auth'
import { router } from './router'

vi.mock('./api/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api/hooks')>()),
  useAdminCheck: () => ({ isSuccess: true, isPending: false, isError: false, data: { status: 'ok' } }),
}))

describe('App', () => {
  it('renders the router with the GamePage at the default route', () => {
    setAdminToken('tok')
    render(<App />)
    expect(screen.getByRole('link', { name: 'PromptAuction' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Live game' })).toBeInTheDocument()
  })

  it('without a token, / shows the login page', async () => {
    render(<App />)
    await act(async () => {
      await router.navigate('/')
    })
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
