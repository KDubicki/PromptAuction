import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AdminPage } from './AdminPage'
import * as hooks from '../api/hooks'

vi.mock('../components/GoogleFormSourcePanel', () => ({ GoogleFormSourcePanel: () => null }))
vi.mock('../components/SessionsPanel', () => ({ SessionsPanel: () => null }))
vi.mock('../components/SessionRoster', () => ({ SessionRoster: () => null }))
vi.mock('../components/PlayersPanel', () => ({ PlayersPanel: () => null }))

vi.mock('../api/hooks', () => ({
  usePrompts: vi.fn(),
  useUpdatePromptStatus: vi.fn(),
  useGameSessions: vi.fn(() => ({ data: [] })),
  usePlayers: vi.fn(() => ({ data: [] })),
  useGoogleFormStatus: vi.fn(() => ({ data: undefined })),
}))

describe('AdminPage', () => {
  it('renders the AdminPanel', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.usePrompts).mockReturnValue({ data: [] } as any)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useUpdatePromptStatus).mockReturnValue({ mutate: vi.fn() } as any)

    render(<AdminPage />, { wrapper: MemoryRouter })
    expect(screen.getByRole('heading', { name: 'Admin' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Review queue' })).toBeInTheDocument()
  })
})
