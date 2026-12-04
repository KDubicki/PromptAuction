import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { WatchPage } from './WatchPage'
import * as hooks from '../api/hooks'
import { bid, liveSession, lot } from '../test/liveFixtures'
import { renderWithProviders } from '../test/test-utils'
import type { GameSession, SessionBid } from '../types'

vi.mock('../api/hooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/hooks')>()
  return {
    apiErrorMessage: actual.apiErrorMessage,
    isNotFound: actual.isNotFound,
    useWatchSession: vi.fn(),
    useWatchBids: vi.fn(),
  }
})

/** What the public API sends: the roster without anyone's prompt. */
function publicSession(overrides: Partial<GameSession> = {}): GameSession {
  const session = liveSession(overrides)
  return {
    ...session,
    roster: session.roster.map((entry) => {
      const copy = { ...entry }
      delete copy.prompt_text
      return copy
    }),
  }
}

const liveBids: SessionBid[] = [
  bid({ lot_number: 1, round: 1, bid: 40, player_id: 'Kestrel', player_ref: 'p2', outcome: 'leading', won: true }),
  bid({ lot_number: 2, round: 3, bid: 120, reason: 'Need it.', raw_response: '{"bid": 120, "reason": "Need it."}', failure: null }),
]

/* eslint-disable @typescript-eslint/no-explicit-any */
function setup(query: Record<string, unknown>, bids: SessionBid[] = liveBids) {
  vi.mocked(hooks.useWatchSession).mockReturnValue(query as any)
  vi.mocked(hooks.useWatchBids).mockReturnValue({ data: bids } as any)
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** A fresh element each time, so a rerender renders the page again with what the hooks return now. */
function page() {
  return (
    <Routes>
      <Route path="/watch/:token" element={<WatchPage />} />
    </Routes>
  )
}

function renderWatch(route = '/watch/abc') {
  return renderWithProviders(page(), { route })
}

function notFound() {
  return new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404,
    statusText: 'Not Found',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { detail: 'Game not found' },
  })
}

function expectNoAdminLinks() {
  const hrefs = screen.queryAllByRole('link').map((a) => a.getAttribute('href'))
  for (const href of hrefs) expect(href).not.toMatch(/^\/(admin|leaderboard)?(\?|#|$)/)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('WatchPage', () => {
  it('shows the running game: the lot on the block and every agent seat', () => {
    setup({ data: publicSession() })
    renderWatch()
    expect(hooks.useWatchSession).toHaveBeenCalledWith('abc')
    expect(hooks.useWatchBids).toHaveBeenCalledWith('abc', true)
    expect(screen.getByRole('heading', { level: 1, name: 'Evening match' })).toBeInTheDocument()
    expect(screen.getByText('Live', { selector: 'header p' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: /^Aurelia/ })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: /^Kestrel/ })).toBeInTheDocument()
    expect(document.title).toBe('Live: lot 2, Golem Core · PromptAuction')
    expectNoAdminLinks()
  })

  it('opens a call with its reason and raw reply, and never the agent’s instructions', async () => {
    setup({ data: publicSession() })
    renderWatch()
    await userEvent.click(screen.getByRole('button', { name: 'Why Aurelia answered this way' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getAllByText('Need it.').length).toBeGreaterThan(0)
    await userEvent.click(within(drawer).getByRole('button', { name: 'Its raw reply' }))
    expect(within(drawer).getByText('{"bid": 120, "reason": "Need it."}')).toBeInTheDocument()
    expect(screen.queryByText('Its instructions')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Exact message it received' })).toBeNull()
    expect(screen.queryByText(/instructions:/)).toBeNull()
  })

  it('follows the lot and agent named in the link', () => {
    setup({ data: publicSession() })
    renderWatch('/watch/abc?lot=1&agent=p2')
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Kestrel, lot by lot' })).toBeInTheDocument()
  })

  it('changes lots and follows agents in place, keeping the token', async () => {
    setup({ data: publicSession() })
    renderWatch()
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Follow Kestrel' })[0])
    expect(screen.getByRole('heading', { name: 'Kestrel, lot by lot' })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Stop following Kestrel' })[0])
    expect(screen.queryByRole('heading', { name: 'Kestrel, lot by lot' })).toBeNull()
    expect(hooks.useWatchSession).toHaveBeenLastCalledWith('abc')
  })

  it('says the link leads nowhere on a 404, without pointing to the admin side', () => {
    setup({ data: undefined, isError: true, error: notFound() })
    renderWatch('/watch/nope')
    expect(screen.getByRole('heading', { name: "This link doesn't lead to a game" })).toBeInTheDocument()
    expect(screen.getByText('Ask the organiser for a new link.')).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('heading', { name: "Can't load the auction" })).toBeNull()
  })

  it('waits for a pending game and turns into the live room once it starts', () => {
    setup({ data: publicSession({ status: 'pending', auction: null, lots: [] }) }, [])
    const { rerender } = renderWatch()
    expect(screen.getByRole('heading', { name: "The game hasn't started yet" })).toBeInTheDocument()
    expect(screen.getByText('This page updates on its own once it starts.')).toBeInTheDocument()
    expect(hooks.useWatchBids).toHaveBeenLastCalledWith('abc', false)

    setup({ data: publicSession() })
    rerender(page())
    expect(screen.queryByRole('heading', { name: "The game hasn't started yet" })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    expect(hooks.useWatchBids).toHaveBeenLastCalledWith('abc', true)
  })

  it('shows the shape of the room while the game loads', () => {
    setup({ data: undefined, isLoading: true })
    renderWatch()
    expect(screen.getByLabelText('Loading the auction')).toHaveAttribute('aria-busy', 'true')
  })

  it('offers a retry when the server cannot be reached', async () => {
    const refetch = vi.fn()
    setup({ data: undefined, isError: true, error: new Error('x'), isFetching: false, refetch })
    renderWatch()
    expect(screen.getByRole('heading', { name: "Can't load the auction" })).toBeInTheDocument()
    expect(screen.getByText(/It keeps trying on its own; try again in a moment\./)).toBeInTheDocument()
    expect(screen.queryByText(/backend/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalled()
  })

  it('keeps the last known game on screen when a refresh fails', () => {
    setup({ data: publicSession(), isError: true, error: new Error('x') })
    renderWatch()
    expect(screen.getByRole('alert')).toHaveTextContent('Lost contact with the server')
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
  })

  it('says a paused game is paused, without admin wording', () => {
    setup({ data: publicSession({ status: 'paused', pause_reason: 'The admin paused this auction.' }) })
    renderWatch()
    expect(screen.getByRole('alert')).toHaveTextContent(/^The auction is paused\.$/)
    expect(screen.queryByText(/admin/i)).toBeNull()
  })

  it('crowns the winner of a finished game', () => {
    const finished = publicSession({
      status: 'completed',
      auction: null,
      lots: [
        lot({ number: 1, status: 'sold', sold_to: 'p2', sold_to_name: 'Kestrel', price: 40 }),
        lot({ number: 2, item: 'Golem Core', status: 'sold', sold_to: 'p1', sold_to_name: 'Aurelia', price: 100 }),
        lot({ number: 3, item: 'Phoenix Feather', status: 'unsold' }),
      ],
    })
    setup({ data: finished })
    renderWatch()
    expect(hooks.useWatchBids).toHaveBeenCalledWith('abc', false)
    expect(screen.getByText('Finished', { selector: 'header p' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Aurelia wins' })).toBeInTheDocument()
    expect(document.title).toBe('Replay: Evening match · PromptAuction')
    expectNoAdminLinks()
  })
})
