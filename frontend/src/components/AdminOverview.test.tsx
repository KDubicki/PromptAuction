import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminJumpBar, AdminOverview } from './AdminOverview'
import * as hooks from '../api/hooks'
import { liveSession } from '../test/liveFixtures'
import type { GoogleFormStatus, Player } from '../types'

vi.mock('../api/hooks', () => ({
  useGameSessions: vi.fn(),
  usePlayers: vi.fn(),
  usePrompts: vi.fn(),
  useGoogleFormStatus: vi.fn(),
}))

/* eslint-disable @typescript-eslint/no-explicit-any */
function setup({
  sessions = [],
  players = [],
  pending = [],
  form,
}: { sessions?: unknown[]; players?: Partial<Player>[]; pending?: unknown[]; form?: Partial<GoogleFormStatus> } = {}) {
  vi.mocked(hooks.useGameSessions).mockReturnValue({ data: sessions } as any)
  vi.mocked(hooks.usePlayers).mockReturnValue({ data: players } as any)
  vi.mocked(hooks.usePrompts).mockReturnValue({ data: pending } as any)
  vi.mocked(hooks.useGoogleFormStatus).mockReturnValue({ data: form } as any)
  render(<AdminOverview />, { wrapper: MemoryRouter })
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const tile = (label: string) => screen.getByText(label).closest('a') as HTMLElement

const connected = {
  form: {
    form_id: 'f',
    title: 'Entry',
    edit_url: 'https://e',
    responder_url: null,
    connected_at: null,
    last_synced_at: null,
    last_error: null,
    imported_count: 14,
    skipped_count: 0,
    mapping: { player_id: null, prompt_text: null, email: null },
  },
}

describe('AdminOverview', () => {
  beforeEach(() => vi.clearAllMocks())

  it('leads with the live game and links straight to it', () => {
    setup({
      sessions: [liveSession(), liveSession({ id: 's2', status: 'completed' }), liveSession({ id: 's3', status: 'pending' })],
      players: [{ pending_versions: 1 }, { pending_versions: 0 }],
      pending: [{ id: 'a' }, { id: 'b' }],
      form: connected,
    })

    const live = tile('Live now')
    expect(live).toHaveAttribute('href', '/?session=s1')
    expect(live).toHaveTextContent('Evening match')
    expect(live).toHaveTextContent('Lot 2 of 3, Golem Core')

    expect(tile('Sessions')).toHaveTextContent('1 running · 1 waiting · 1 finished')
    expect(tile('Sessions')).toHaveAttribute('href', '#sessions')
    expect(tile('Players')).toHaveTextContent('1 player with a new prompt waiting')
    expect(within(tile('Review queue')).getByText('2')).toBeInTheDocument()
    expect(tile('Review queue')).toHaveTextContent('2 prompts waiting for a decision')
    expect(tile('Entry form')).toHaveTextContent('Connected14 imported, synced never')
  })

  it('says so when nothing runs, a game is paused, or the form failed', () => {
    setup({
      sessions: [liveSession({ status: 'paused' })],
      form: { form: { ...connected.form, last_error: 'boom', last_synced_at: '2026-11-28T10:00:00Z' } },
    })

    expect(tile('Live now')).toHaveTextContent('PausedEvening match waits for you to resume it')
    expect(tile('Live now')).toHaveAttribute('href', '#sessions')
    expect(tile('Players')).toHaveTextContent('Every prompt reviewed')
    expect(tile('Review queue')).toHaveTextContent('The queue is clear')
    expect(tile('Entry form')).toHaveTextContent('The last sync failed')
  })

  it('reads as a fresh start with no data at all', () => {
    setup({ sessions: [liveSession({ status: 'running', auction: null })] })
    expect(tile('Live now')).toHaveTextContent('Starting up')
    expect(tile('Entry form')).toHaveTextContent('Not connectedConnect a Google Form for entries')
  })

  it('shows the empty case for sessions and a missing form status', () => {
    setup()
    expect(tile('Live now')).toHaveTextContent('NothingStart a session to open the floor')
    expect(tile('Sessions')).toHaveTextContent('None yet')
  })
})

describe('AdminJumpBar', () => {
  it('links every section, with counts where given', () => {
    render(<AdminJumpBar counts={{ sessions: 4, review: 2 }} />)
    const nav = screen.getByRole('navigation', { name: 'Admin sections' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Sessions4', '#sessions'],
      ['Players', '#players'],
      ['Review queue2', '#review'],
      ['Entry form', '#entry-form'],
    ])
  })
})
