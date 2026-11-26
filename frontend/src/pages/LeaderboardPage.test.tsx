import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LeaderboardPage } from './LeaderboardPage'
import * as hooks from '../api/hooks'
import { liveSession } from '../test/liveFixtures'
import { renderWithProviders } from '../test/test-utils'
import type { GameSession, Standing } from '../types'

vi.mock('../api/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/hooks')>()),
  useGameSessions: vi.fn(),
}))

function standing(rank: number, player_ref: string, name: string): Standing {
  return { rank, player_ref, name, unique_required: 0, quality: 0, budget: 0 }
}

function setup(result: { data?: GameSession[]; isLoading?: boolean; isError?: boolean; error?: unknown }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(hooks.useGameSessions).mockReturnValue({ isLoading: false, isError: false, error: null, ...result } as any)
}

const games = [
  liveSession({ id: 'g1', name: 'Monday', status: 'completed', started_at: '2026-11-01', standings: [standing(1, 'k', 'Kamil'), standing(2, 't', 'Tomasz')] }),
  liveSession({ id: 'g2', name: 'Tuesday', status: 'completed', started_at: '2026-11-02', standings: [standing(1, 't', 'Tomasz'), standing(2, 'k', 'Kamil'), standing(3, 'j', 'Jan')] }),
  liveSession({ id: 'g3', name: 'Wednesday', status: 'completed', started_at: '2026-11-03', standings: [standing(1, 'k', 'Kamil'), standing(2, 'j', 'Jan')] }),
]

beforeEach(() => {
  vi.clearAllMocks()
})

describe('LeaderboardPage', () => {
  it('ranks agents across finished games and links each finish to its replay', () => {
    setup({ data: games })
    renderWithProviders(<LeaderboardPage />)
    expect(screen.getByRole('heading', { name: 'Leaderboard' })).toBeInTheDocument()
    expect(screen.getByText('3 finished games')).toBeInTheDocument()

    const rows = screen.getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[1].textContent)).toEqual(['Kamil', 'Tomasz', 'Jan'])
    expect(within(rows[0]).getByText('01')).toBeInTheDocument()
    expect(within(rows[0]).getByText('67%')).toBeInTheDocument()
    expect(within(rows[0]).getByText('1.3')).toBeInTheDocument()

    const finish = screen.getByRole('link', { name: 'Tuesday: Kamil finished 2 of 3' })
    expect(finish).toHaveAttribute('href', '/?session=g2&agent=k')
  })

  it('sorts by a column, flipping on a second click', async () => {
    setup({ data: games })
    renderWithProviders(<LeaderboardPage />)
    const names = () => screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[1].textContent)

    await userEvent.click(screen.getByRole('button', { name: 'Agent' }))
    expect(names()).toEqual(['Jan', 'Kamil', 'Tomasz'])
    expect(screen.getByRole('columnheader', { name: 'Agent' })).toHaveAttribute('aria-sort', 'ascending')

    await userEvent.click(screen.getByRole('button', { name: 'Agent' }))
    expect(names()).toEqual(['Tomasz', 'Kamil', 'Jan'])
    expect(screen.getByRole('columnheader', { name: 'Agent' })).toHaveAttribute('aria-sort', 'descending')

    await userEvent.click(screen.getByRole('button', { name: 'Games' }))
    expect(names()[2]).toBe('Jan')
    await userEvent.click(screen.getByRole('button', { name: 'Avg finish' }))
    expect(names()).toEqual(['Kamil', 'Tomasz', 'Jan'])
  })

  it('says so when no game has finished, while loading, and on error', () => {
    setup({ data: [liveSession()] })
    const { unmount } = renderWithProviders(<LeaderboardPage />)
    expect(screen.getByText('No finished games yet. Standings appear once a session completes.')).toBeInTheDocument()
    expect(screen.getByText('0 finished games')).toBeInTheDocument()
    unmount()

    setup({ data: undefined, isLoading: true })
    const second = renderWithProviders(<LeaderboardPage />)
    expect(screen.getByText('Loading games…')).toBeInTheDocument()
    second.unmount()

    setup({ data: undefined, isError: true, error: new Error('Network down') })
    renderWithProviders(<LeaderboardPage />)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  })
})
