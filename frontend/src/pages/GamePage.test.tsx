import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GamePage } from './GamePage'
import * as hooks from '../api/hooks'
import { renderWithProviders } from '../test/test-utils'
import { bid, liveSession, lot } from '../test/liveFixtures'
import type { GameSession, SessionBid } from '../types'

vi.mock('../api/hooks', async (importOriginal) => ({
  apiErrorMessage: (await importOriginal<typeof import('../api/hooks')>()).apiErrorMessage,
  useGameSessions: vi.fn(),
  useSessionBids: vi.fn(),
}))

function setup(sessions: GameSession[] | undefined, bids: SessionBid[] | undefined = []) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(hooks.useGameSessions).mockReturnValue({ data: sessions } as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(hooks.useSessionBids).mockReturnValue({ data: bids } as any)
}

const liveBids = [
  bid({ lot_number: 1, round: 1, bid: 40, player_id: 'Kestrel', player_ref: 'p2', outcome: 'leading', won: true }),
  bid({ lot_number: 2, round: 3, bid: 120, reason: 'Need it.' }),
]

/** A finished game: lot 1 sold over two rounds, lot 2 sold in one, lot 3 unsold. */
const finished = liveSession({
  id: 'done',
  name: 'Last week',
  status: 'completed',
  auction: null,
  lots: [
    lot({ number: 1, status: 'sold', sold_to: 'p2', sold_to_name: 'Kestrel', price: 40, sold_in_round: 2 }),
    lot({ number: 2, item: 'Golem Core', status: 'sold', sold_to: 'p1', sold_to_name: 'Aurelia', price: 100, sold_in_round: 1 }),
    lot({ number: 3, item: 'Phoenix Feather', status: 'unsold' }),
  ],
})
const finishedBids = [
  bid({ lot_number: 1, round: 1, bid: 10, outcome: 'leading', reason: 'Opening.' }),
  bid({ lot_number: 1, round: 1, player_id: 'Kestrel', player_ref: 'p2', bid: 5, outcome: 'outbid' }),
  bid({ lot_number: 1, round: 2, player_id: 'Kestrel', player_ref: 'p2', bid: 40, outcome: 'leading', won: true, reason: 'Mine.' }),
  bid({ lot_number: 1, round: 2, bid: 0, outcome: 'pass', reason: 'Too rich.' }),
  bid({ lot_number: 2, round: 1, bid: 100, outcome: 'leading', won: true, reason: 'Golem!' }),
]

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GamePage', () => {
  it('invites the admin to start a session when there is nothing to watch', () => {
    setup(undefined, undefined)
    renderWithProviders(<GamePage />)
    expect(screen.getByRole('heading', { name: 'Live game' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'No auction to watch yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open Admin' })).toHaveAttribute('href', '/admin')
    expect(screen.queryByRole('button', { name: 'Copy player link' })).not.toBeInTheDocument()
  })

  it('shows the shape of the room while sessions load, not an empty room', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useGameSessions).mockReturnValue({ data: undefined, isLoading: true } as any)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useSessionBids).mockReturnValue({ data: [] } as any)
    renderWithProviders(<GamePage />)
    expect(screen.getByLabelText('Loading the auction')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('heading', { name: 'No auction to watch yet' })).not.toBeInTheDocument()
  })

  it('says the server cannot be reached and retries on request', async () => {
    const refetch = vi.fn()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useGameSessions).mockReturnValue({ data: undefined, isError: true, error: new Error('x'), isFetching: false, refetch } as any)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useSessionBids).mockReturnValue({ data: [] } as any)
    const { rerender } = renderWithProviders(<GamePage />)
    expect(screen.getByRole('heading', { name: "Can't load the auction" })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No auction to watch yet' })).not.toBeInTheDocument()
    expect(screen.getByText(/Check that the backend is running/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalled()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useGameSessions).mockReturnValue({ data: undefined, isError: true, error: new Error('x'), isFetching: true, refetch } as any)
    rerender(<GamePage />)
    expect(screen.getByRole('button', { name: 'Retrying…' })).toBeDisabled()
  })

  it('keeps showing the last known auction when a refresh fails', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useGameSessions).mockReturnValue({ data: [liveSession()], isError: true, error: new Error('x') } as any)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useSessionBids).mockReturnValue({ data: liveBids } as any)
    renderWithProviders(<GamePage />)
    expect(screen.getByRole('alert')).toHaveTextContent('Lost contact with the server')
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
  })

  it('points to a game that went live while another one is on screen', async () => {
    setup([finished, liveSession()], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?session=done' })
    expect(screen.getByRole('alert')).toHaveTextContent('Evening match is live now.')
    expect(document.title).toBe('Replay: Last week · PromptAuction')

    await userEvent.click(screen.getByRole('button', { name: 'Watch live' }))
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    expect(screen.queryByText('Evening match is live now.')).not.toBeInTheDocument()
    expect(document.title).toBe('Live: lot 2, Golem Core · PromptAuction')
  })

  it('names the tab after a paused game, or the page when there is none', () => {
    setup([liveSession({ status: 'paused' })], liveBids)
    const { unmount } = renderWithProviders(<GamePage />)
    expect(document.title).toBe('Paused: Evening match · PromptAuction')
    unmount()

    setup([], [])
    renderWithProviders(<GamePage />)
    expect(document.title).toBe('Live game · PromptAuction')
  })

  it('titles a live lot it cannot find by number alone', () => {
    setup([liveSession({ auction: { lot_number: 9, current_round: 1, highest_bid: 0, leader_ref: null, leader_name: null, void_rounds: 0 } })], liveBids)
    renderWithProviders(<GamePage />)
    expect(document.title).toBe('Live: lot 9 · PromptAuction')
  })

  it('follows the running auction and polls the session bids', () => {
    setup([liveSession()], liveBids)
    renderWithProviders(<GamePage />)
    expect(screen.getByText('Evening match · Live')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    expect(screen.getByLabelText('Highest bid 120')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Aurelia, leading, not asked this round' })).toHaveTextContent('Need it.')
    expect(screen.getByText(/^Agents now\./)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Lot 2, round by round' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Standings' })).toBeInTheDocument()
    expect(hooks.useSessionBids).toHaveBeenCalledWith('s1', undefined, true)
    expect(screen.queryByRole('combobox', { name: 'Session' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy player link' })).not.toBeInTheDocument()
  })

  it('offers the player link once the session has a share token', () => {
    setup([liveSession({ share_token: 'tok' })], liveBids)
    renderWithProviders(<GamePage />)
    expect(screen.getByRole('button', { name: 'Copy player link' })).toBeInTheDocument()
  })

  it('takes a round asked again after no reply by its answers, and notes the try in the transcript', () => {
    setup([liveSession()], [
      ...liveBids,
      bid({ lot_number: 2, round: 2, player_id: 'Kestrel', player_ref: 'p2', bid: null, reason: null, outcome: 'no_answer', response_ms: 30000, failure: 'no_reply', void: true }),
      bid({ lot_number: 2, round: 2, player_id: 'Kestrel', player_ref: 'p2', bid: 0, reason: 'Too rich.', outcome: 'pass', response_ms: 500 }),
    ])
    renderWithProviders(<GamePage />)
    expect(screen.getByRole('listitem', { name: /^Kestrel/ })).toHaveTextContent('Passes')
    expect(screen.queryByText('No answer')).not.toBeInTheDocument()
    expect(screen.getByTestId('void-note')).toHaveTextContent('Asked again after a try with no reply.')
    expect(screen.getByText('2 calls')).toBeInTheDocument()
  })

  it('looks back at a closed lot during a live game, then returns to live', async () => {
    setup([liveSession()], liveBids)
    renderWithProviders(<GamePage />)
    await userEvent.click(screen.getByRole('button', { name: /^Lot 1,/ }))
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
    expect(screen.getByText(/^Agents as they stood when lot 1 came up\./)).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Kestrel, leading' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Back to live' }))
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    expect(screen.queryByText(/Replay, lot/)).not.toBeInTheDocument()
  })

  it('marks nobody as sitting out while the game is paused', () => {
    setup([liveSession({ status: 'paused' })], liveBids)
    renderWithProviders(<GamePage />)
    const aurelia = screen.getByRole('listitem', { name: 'Aurelia, leading' })
    expect(aurelia).not.toHaveTextContent('Sits out')
    expect(screen.queryByRole('listitem', { name: /not asked this round/ })).not.toBeInTheDocument()
  })

  it('explains a pause', () => {
    setup([liveSession({ status: 'paused', pause_reason: 'No answers for 3 rounds.' })])
    renderWithProviders(<GamePage />)
    expect(screen.getByRole('alert')).toHaveTextContent('No answers for 3 rounds. Resume it in Admin to continue.')
    expect(hooks.useSessionBids).toHaveBeenCalledWith('s1', undefined, false)
  })

  it('falls back to a generic pause message', () => {
    setup([liveSession({ status: 'paused' })])
    renderWithProviders(<GamePage />)
    expect(screen.getByRole('alert')).toHaveTextContent('The admin paused this auction.')
  })

  it('crowns the winner, replays from the first lot and lets the viewer switch sessions', async () => {
    setup([finished, liveSession()], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?session=done' })
    expect(screen.getByRole('heading', { name: 'Aurelia wins' })).toBeInTheDocument()
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Sold to Kestrel for 40 in round 2')

    await userEvent.click(screen.getByRole('combobox', { name: 'Session' }))
    await userEvent.click(within(screen.getByRole('listbox')).getByText('Evening match (live)'))
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
  })

  it('scrubs rounds and follows an agent through the whole game', async () => {
    setup([finished], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?lot=1' })

    await userEvent.click(screen.getByRole('button', { name: 'Round 1: 10, Aurelia leads' }))
    expect(screen.getByText('Round 1 of 2')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Aurelia, leading' })).toHaveTextContent('Opening.')
    expect(screen.queryByText('Mine.')).not.toBeInTheDocument()

    await userEvent.click(within(screen.getByRole('list', { name: 'Agents' })).getByRole('button', { name: 'Follow Aurelia' }))
    const diary = screen.getByRole('heading', { name: 'Aurelia, lot by lot' }).closest('.MuiCard-root') as HTMLElement
    expect(within(diary).getByText('Bought for 100')).toBeInTheDocument()
    expect(within(diary).getByText('Lost to Kestrel at 40')).toBeInTheDocument()

    await userEvent.click(within(diary).getByRole('button', { name: 'Lot 2, Golem Core: Bought for 100' }))
    await userEvent.click(within(diary).getByRole('button', { name: 'Watch lot 2' }))
    expect(screen.getByText('Replay, lot 2 of 3')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Aurelia, leading' })).toHaveTextContent('Golem!')

    await userEvent.click(within(screen.getByRole('list', { name: 'Agents' })).getByRole('button', { name: 'Stop following Aurelia' }))
    expect(screen.queryByRole('heading', { name: 'Aurelia, lot by lot' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^Lot 3,/ }))
    expect(screen.getByRole('status')).toHaveTextContent('Unsold, nobody bid')
  })

  it('follows an agent from its name in the standings', async () => {
    setup([finished], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?lot=1' })
    const standings = screen.getByRole('heading', { name: 'Standings' }).closest('.MuiCard-root') as HTMLElement

    await userEvent.click(within(standings).getByRole('button', { name: 'Follow Kestrel' }))
    expect(screen.getByRole('heading', { name: 'Kestrel, lot by lot' })).toBeInTheDocument()
    expect(within(standings).getByRole('row', { name: /Kestrel/ })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(within(standings).getByRole('button', { name: 'Stop following Kestrel' }))
    expect(screen.queryByRole('heading', { name: 'Kestrel, lot by lot' })).not.toBeInTheDocument()
  })

  it("opens the agent's view of a call and steps through its calls", async () => {
    setup([finished], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?lot=1' })

    await userEvent.click(screen.getByRole('button', { name: 'Why Aurelia answered this way' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Lot 1, round 2, prompt v2')).toBeInTheDocument()
    expect(within(drawer).getByText('Passed while already leading at 10.')).toBeInTheDocument()

    await userEvent.click(within(drawer).getByRole('button', { name: 'Later call' }))
    expect(within(drawer).getByText('Lot 2, round 1, prompt v2')).toBeInTheDocument()
    expect(screen.getByText('Replay, lot 2 of 3')).toBeInTheDocument()

    await userEvent.click(within(drawer).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Why Aurelia answered this way in round 1' }))
    expect(within(await screen.findByRole('dialog')).getByText('Lot 2, round 1, prompt v2')).toBeInTheDocument()
  })

  it('plays the game back round by round and lot by lot, then stops', () => {
    vi.useFakeTimers()
    setup([finished], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?lot=1' })

    fireEvent.click(screen.getByRole('button', { name: 'Play replay' }))
    expect(screen.getByText('Round 1 of 2')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1300)
    })
    expect(screen.getByText('Round 2 of 2')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2400)
    })
    expect(screen.getByText('Replay, lot 2 of 3')).toBeInTheDocument()
    expect(screen.getByText('Round 1 of 1')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2400)
    })
    expect(screen.getByText('Replay, lot 3 of 3')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2400)
    })
    expect(screen.queryByRole('button', { name: 'Pause replay' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Lot 1,/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Play replay' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pause replay' }))
    expect(screen.getByRole('button', { name: 'Play replay' })).toBeInTheDocument()
  })

  it('moves between lots with the arrow keys and plays a replay with Space', () => {
    vi.useFakeTimers()
    setup([finished], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?lot=1' })
    expect(screen.getByText('← → to change lots, Space to play')).toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(screen.getByText('Replay, lot 2 of 3')).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(screen.getByText('Replay, lot 3 of 3')).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(screen.getByText('Replay, lot 2 of 3')).toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: 'ArrowLeft', metaKey: true })
    fireEvent.keyDown(document.body, { key: 'x' })
    expect(screen.getByText('Replay, lot 2 of 3')).toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: ' ' })
    expect(screen.getByRole('button', { name: 'Pause replay' })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('button', { name: 'Pause replay' }), { key: ' ' })
    expect(screen.getByRole('button', { name: 'Pause replay' })).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: ' ' })
    expect(screen.getByRole('button', { name: 'Play replay' })).toBeInTheDocument()
  })

  it('leaves the keys alone while a field or the call inspector has focus', async () => {
    setup([finished], finishedBids)
    renderWithProviders(<GamePage />, { route: '/?lot=1' })

    await userEvent.click(screen.getByRole('button', { name: 'Why Aurelia answered this way' }))
    const drawer = await screen.findByRole('dialog')
    fireEvent.keyDown(document.body, { key: ' ' })
    expect(screen.queryByRole('button', { name: 'Pause replay', hidden: true })).not.toBeInTheDocument()
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close' }))

    const input = document.createElement('input')
    document.body.appendChild(input)
    fireEvent.keyDown(input, { key: 'ArrowRight' })
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
    input.remove()
  })

  it('stops the arrow keys at the live lot and ignores Space while live', () => {
    setup([liveSession()], liveBids)
    renderWithProviders(<GamePage />)
    expect(screen.getByText('← → to change lots')).toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: ' ' })
    expect(screen.queryByRole('button', { name: 'Play replay' })).not.toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(screen.getByText('Replay, lot 1 of 3')).toBeInTheDocument()
  })
})
