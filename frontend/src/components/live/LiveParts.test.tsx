import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { AgentSeats } from './AgentSeats'
import { LotBoard } from './LotBoard'
import { RoomTranscript } from './RoomTranscript'
import { WinnerStage } from './WinnerStage'
import { latestCalls } from '../../liveGame'
import { bid, liveSession, lot } from '../../test/liveFixtures'

describe('AgentSeats', () => {
  it('seats every agent with budget, haul and last call, and marks the leader', async () => {
    const calls = latestCalls([
      bid({ round: 3, bid: 120, reason: 'Need this one.' }),
      bid({ round: 3, player_ref: 'p2', player_id: 'Kestrel', outcome: 'over_budget', bid: 5000, reason: null }),
    ])
    const session = liveSession()
    const onFollow = vi.fn()
    const onInspect = vi.fn()
    render(
      <AgentSeats roster={session.roster} startBudget={1000} calls={calls} leaderRef="p1" followedRef="p2" onFollow={onFollow} onInspect={onInspect} />,
    )

    const aurelia = screen.getByRole('listitem', { name: 'Aurelia, leading' })
    expect(within(aurelia).getByText('Leading')).toBeInTheDocument()
    expect(within(aurelia).getByText('900')).toBeInTheDocument()
    expect(within(aurelia).getByText('Golem Core 5')).toBeInTheDocument()
    expect(within(aurelia).getByText('Phoenix Feather 3')).toHaveAttribute('title', 'Phoenix Feather, quality 3, not required')
    expect(within(aurelia).getByText('Takes the lead')).toBeInTheDocument()
    expect(within(aurelia).getByText('Need this one.')).toBeInTheDocument()

    const kestrel = screen.getByRole('listitem', { name: 'Kestrel' })
    expect(within(kestrel).getByText('Prompt v1')).toBeInTheDocument()
    expect(within(kestrel).getByText('Nothing won yet')).toBeInTheDocument()
    expect(within(kestrel).getByText('Over budget')).toBeInTheDocument()
    expect(within(kestrel).getByRole('button', { name: 'Stop following Kestrel' })).toHaveTextContent('Following')

    await userEvent.click(within(aurelia).getByRole('button', { name: 'Follow Aurelia' }))
    expect(onFollow).toHaveBeenCalledWith('p1')
    await userEvent.click(within(aurelia).getByRole('button', { name: 'Why Aurelia answered this way' }))
    expect(onInspect).toHaveBeenCalledWith(expect.objectContaining({ player_ref: 'p1', bid: 120 }))
  })

  it('says the agents are thinking before the first call, or that nothing was said', () => {
    const { roster } = liveSession()
    const { rerender } = render(<AgentSeats roster={roster} startBudget={1000} calls={new Map()} leaderRef={null} waiting />)
    expect(screen.getAllByText('Thinking about the first call')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /Follow/ })).not.toBeInTheDocument()
    rerender(<AgentSeats roster={roster} startBudget={1000} calls={new Map()} leaderRef={null} />)
    expect(screen.getAllByText('No calls on this lot')).toHaveLength(2)
  })

  it('tags the agents the engine will not ask in the round being played', () => {
    const session = liveSession()
    session.roster.push(
      { ...session.roster[1], player_ref: 'p3', name: 'Morrow', budget: 120 },
      { ...session.roster[1], player_ref: 'p4', name: 'Wren', budget: 0 },
    )
    render(<AgentSeats roster={session.roster} startBudget={1000} calls={new Map()} leaderRef="p1" price={120} waiting />)

    const aurelia = screen.getByRole('listitem', { name: 'Aurelia, leading, not asked this round' })
    expect(within(aurelia).getByText('Sits out')).toHaveAttribute('title', 'Not asked this round: it holds the lead.')
    expect(within(aurelia).getByText('No calls on this lot')).toBeInTheDocument()

    const morrow = screen.getByRole('listitem', { name: 'Morrow, not asked this round' })
    expect(within(morrow).getByText('Sits out · can’t top 120')).toHaveAttribute(
      'title',
      'Not asked this round: its budget of 120 can’t top 120.',
    )
    const wren = screen.getByRole('listitem', { name: 'Wren, not asked this round' })
    expect(within(wren).getByText('Sits out · no points left')).toHaveAttribute('title', 'Not asked this round: it has no points left.')

    const kestrel = screen.getByRole('listitem', { name: 'Kestrel' })
    expect(within(kestrel).queryByText(/Sits out/)).not.toBeInTheDocument()
    expect(within(kestrel).getByText('Thinking about the first call')).toBeInTheDocument()
  })

  it('tags sit-outs in rows too, and leaves a closed lot untagged', async () => {
    window.localStorage.clear()
    const session = liveSession()
    const { rerender } = render(<AgentSeats roster={session.roster} startBudget={1000} calls={new Map()} leaderRef="p1" price={120} />)
    await userEvent.click(screen.getByRole('button', { name: 'Rows' }))
    expect(within(screen.getByRole('listitem', { name: 'Aurelia, leading, not asked this round' })).getByText('Sits out')).toBeInTheDocument()

    rerender(<AgentSeats roster={session.roster} startBudget={1000} calls={new Map()} leaderRef="p1" />)
    expect(screen.getByRole('listitem', { name: 'Aurelia, leading' })).not.toHaveTextContent('Sits out')
    window.localStorage.clear()
  })

  it('shows a call the agent sat out with its reason', () => {
    const session = liveSession()
    const calls = latestCalls([bid({ round: 3, outcome: 'skipped_leading', bid: null, reason: null, response_ms: null })])
    render(<AgentSeats roster={session.roster} startBudget={1000} calls={calls} leaderRef="p1" />)
    const aurelia = screen.getByRole('listitem', { name: 'Aurelia, leading' })
    expect(within(aurelia).getByText('Was leading')).toBeInTheDocument()
    expect(aurelia).toHaveTextContent('Sits out')
  })

  it('names the Why? button of a sit-out after the round sat out, not an answer', async () => {
    const session = liveSession()
    const onInspect = vi.fn()
    const calls = latestCalls([bid({ round: 3, outcome: 'skipped_leading', bid: null, reason: null, response_ms: null })])
    render(<AgentSeats roster={session.roster} startBudget={1000} calls={calls} leaderRef="p1" onInspect={onInspect} />)
    const aurelia = screen.getByRole('listitem', { name: 'Aurelia, leading' })
    expect(within(aurelia).queryByRole('button', { name: /answered/ })).not.toBeInTheDocument()
    await userEvent.click(within(aurelia).getByRole('button', { name: 'Why Aurelia sat round 3 out' }))
    expect(onInspect).toHaveBeenCalledWith(expect.objectContaining({ player_ref: 'p1', outcome: 'skipped_leading' }))
  })

  it('keeps that call true once the agent has been outbid since', () => {
    const session = liveSession()
    const calls = latestCalls([
      bid({ round: 2, outcome: 'skipped_leading', bid: null, reason: null, response_ms: null }),
      bid({ round: 2, player_id: 'Kestrel', player_ref: 'p2', outcome: 'leading', bid: 150 }),
    ])
    render(<AgentSeats roster={session.roster} startBudget={1000} calls={calls} leaderRef="p2" />)
    const aurelia = screen.getByRole('listitem', { name: 'Aurelia' })
    expect(within(aurelia).getByText('Was leading')).toBeInTheDocument()
    expect(aurelia).not.toHaveTextContent('Holds the lead')
  })

  it('falls back to the starting budget and matches calls by name', () => {
    const session = liveSession()
    session.roster[1] = { ...session.roster[1], budget: null, version: null }
    render(
      <AgentSeats
        roster={session.roster}
        startBudget={1000}
        leaderRef={null}
        calls={latestCalls([bid({ player_ref: null, player_id: 'Kestrel', outcome: 'pass', bid: 0 })])}
      />,
    )
    expect(screen.getByRole('listitem', { name: 'Kestrel' })).toHaveTextContent('Agent')
    const kestrel = screen.getByRole('listitem', { name: 'Kestrel' })
    expect(within(kestrel).getByText('1000')).toBeInTheDocument()
    expect(within(kestrel).getByText('Passes')).toBeInTheDocument()
  })
})

describe('AgentSeats controls', () => {
  it('reorders the seats by budget left or haul, keeping paddle numbers', async () => {
    const user = userEvent.setup()
    const { roster } = liveSession()
    render(<AgentSeats roster={roster} startBudget={1000} calls={new Map()} leaderRef={null} note="Agents now." />)

    expect(screen.getByRole('heading', { name: 'In the room' })).toBeInTheDocument()
    expect(screen.getByText('2 agents')).toBeInTheDocument()
    expect(screen.getByText('Agents now.')).toBeInTheDocument()
    const order = () => within(screen.getByRole('list', { name: 'Agents' })).getAllByRole('heading').map((h) => h.textContent)
    expect(order()).toEqual(['Aurelia', 'Kestrel'])

    await user.click(screen.getByRole('button', { name: 'Budget left' }))
    expect(order()).toEqual(['Kestrel', 'Aurelia'])
    expect(screen.getByRole('listitem', { name: 'Kestrel' })).toHaveTextContent('02')

    await user.click(screen.getByRole('button', { name: 'Haul' }))
    expect(order()).toEqual(['Aurelia', 'Kestrel'])

    await user.click(screen.getByRole('button', { name: 'Haul' }))
    expect(screen.getByRole('button', { name: 'Haul' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('switches to one row per agent and remembers it', async () => {
    const user = userEvent.setup()
    const session = liveSession()
    const calls = latestCalls([bid({ round: 2, bid: 120, reason: 'Need this one.' })])
    const onFollow = vi.fn()
    const { unmount } = render(
      <AgentSeats roster={session.roster} startBudget={1000} calls={calls} leaderRef="p1" followedRef="p2" onFollow={onFollow} />,
    )

    await user.click(screen.getByRole('button', { name: 'Rows' }))
    expect(screen.getByRole('button', { name: 'Rows' })).toHaveAttribute('aria-pressed', 'true')
    const aurelia = screen.getByRole('listitem', { name: 'Aurelia, leading' })
    expect(aurelia).toHaveTextContent('Leading · 2 items')
    expect(within(aurelia).getByText('Need this one.')).toBeInTheDocument()
    await user.click(within(aurelia).getByRole('button', { name: 'Follow Aurelia' }))
    expect(onFollow).toHaveBeenCalledWith('p1')
    expect(screen.getByRole('listitem', { name: 'Kestrel' })).toHaveTextContent('Prompt v1 · 0 items')

    await user.click(screen.getByRole('button', { name: 'Rows' }))
    unmount()
    render(<AgentSeats roster={session.roster} startBudget={1000} calls={calls} leaderRef={null} />)
    expect(screen.getByRole('button', { name: 'Rows' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('listitem', { name: 'Kestrel' })).toHaveTextContent('No calls on this lot')
  })
})

describe('RoomTranscript', () => {
  it('lists rounds newest first with every call, reason and response time', () => {
    render(
      <RoomTranscript
        lotNumber={2}
        maxRounds={2}
        bids={[
          bid({ round: 1, outcome: 'outbid', response_ms: 2500 }),
          bid({ round: 2, won: true, bid: 50, reason: 'Mine.', response_ms: 900 }),
          bid({ round: 2, player_id: 'Kestrel', player_ref: 'p2', outcome: 'no_answer', bid: null, reason: null, response_ms: null }),
        ]}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Lot 2, round by round' })).toBeInTheDocument()
    expect(screen.getByText('3 calls')).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['Round 2, final', 'Round 1'])
    expect(screen.getByText('Wins the lot')).toBeInTheDocument()
    expect(screen.getByText('Mine.')).toBeInTheDocument()
    expect(screen.getByText('No answer')).toBeInTheDocument()
    expect(screen.getByText('2.5 s')).toBeInTheDocument()
  })

  it('notes the tries of a round that got no reply, asked again or still waiting', () => {
    render(
      <RoomTranscript
        lotNumber={2}
        maxRounds={5}
        bids={[bid({ round: 1, outcome: 'leading' })]}
        voidTries={
          new Map([
            [1, 1],
            [2, 3],
          ])
        }
      />,
    )
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['Round 2', 'Round 1'])
    expect(screen.getAllByTestId('void-note').map((n) => n.textContent)).toEqual([
      'No reply from anyone asked yet, after 3 tries.',
      'Asked again after a try with no reply.',
    ])
    expect(screen.getByText('1 call')).toBeInTheDocument()
  })

  it('highlights the followed agent, by ref or by name', () => {
    render(
      <RoomTranscript
        lotNumber={1}
        maxRounds={5}
        followedKey="p2"
        bids={[bid(), bid({ player_id: 'Kestrel', player_ref: 'p2', outcome: 'pass' }), bid({ player_id: 'p2', player_ref: null, round: 2 })]}
      />,
    )
    expect(document.querySelectorAll('[data-followed]')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /^Why/ })).not.toBeInTheDocument()
  })

  it('folds passes into one line per round, except the followed agent', async () => {
    render(
      <RoomTranscript
        lotNumber={1}
        maxRounds={5}
        followedKey="p3"
        bids={[
          bid({ round: 1, outcome: 'leading', bid: 30 }),
          bid({ round: 1, player_id: 'Kestrel', player_ref: 'p2', outcome: 'pass', bid: 0, reason: 'Too rich.' }),
          bid({ round: 1, player_id: 'Morrow', player_ref: 'p4', outcome: 'pass', bid: 0, reason: 'Not needed.' }),
          bid({ round: 1, player_id: 'Lynx', player_ref: 'p3', outcome: 'pass', bid: 0, reason: 'Waiting.' }),
          bid({ round: 2, player_id: 'Kestrel', player_ref: 'p2', outcome: 'pass', bid: 0, reason: 'Still no.' }),
        ]}
      />,
    )
    expect(screen.getByText('Too rich.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('switch', { name: 'Hide passes' }))
    expect(screen.queryByText('Too rich.')).not.toBeInTheDocument()
    expect(screen.queryByText('Still no.')).not.toBeInTheDocument()
    expect(screen.getByText('2 passed: Kestrel, Morrow')).toBeInTheDocument()
    expect(screen.getByText('1 passed: Kestrel')).toBeInTheDocument()
    expect(screen.getByText('Waiting.')).toBeInTheDocument()
    expect(screen.getByText('Bids 30')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('switch', { name: 'Hide passes' }))
    expect(screen.getByText('Too rich.')).toBeInTheDocument()
    expect(screen.queryByText(/passed:/)).not.toBeInTheDocument()
  })

  it('marks agents that were not asked, counts them apart and folds them away', async () => {
    render(
      <RoomTranscript
        lotNumber={2}
        maxRounds={5}
        bids={[
          bid({ round: 2, player_id: 'Kestrel', player_ref: 'p2', outcome: 'leading', bid: 140, response_ms: 800 }),
          bid({ round: 2, outcome: 'skipped_leading', bid: null, reason: null, response_ms: null }),
          bid({ round: 2, player_id: 'Morrow', player_ref: 'p3', outcome: 'skipped_budget', bid: null, reason: null, response_ms: null }),
        ]}
      />,
    )
    expect(screen.getByText('1 call · 2 sat out')).toBeInTheDocument()
    expect(screen.getAllByText('Sits out')).toHaveLength(2)
    expect(screen.getByText('Was leading')).toBeInTheDocument()
    expect(screen.getByText('Can’t top the price')).toBeInTheDocument()
    const names = within(screen.getByRole('heading', { name: 'Round 2' }).parentElement as HTMLElement)
      .getAllByRole('listitem')
      .map((li) => li.firstChild?.textContent)
    expect(names).toEqual(['Kestrel', 'Aurelia', 'Morrow'])

    await userEvent.click(screen.getByRole('switch', { name: 'Hide sit-outs' }))
    expect(screen.queryByText('Sits out')).not.toBeInTheDocument()
    expect(screen.getByText('2 sat out: Aurelia, Morrow')).toBeInTheDocument()
  })

  it('names the toggle after what it hides', () => {
    render(
      <RoomTranscript
        lotNumber={2}
        maxRounds={5}
        bids={[bid({ round: 2, outcome: 'skipped_leading', bid: null }), bid({ round: 2, player_ref: 'p2', player_id: 'Kestrel', outcome: 'pass', bid: 0 })]}
      />,
    )
    expect(screen.getByRole('switch', { name: 'Hide passes and sit-outs' })).toBeInTheDocument()
  })

  it('offers no pass toggle when nobody passed', () => {
    render(<RoomTranscript lotNumber={1} maxRounds={5} bids={[bid()]} />)
    expect(screen.queryByRole('switch', { name: 'Hide passes' })).not.toBeInTheDocument()
  })

  it('opens a call by click or keyboard', async () => {
    const onInspect = vi.fn()
    render(<RoomTranscript lotNumber={1} maxRounds={5} bids={[bid()]} onInspect={onInspect} />)
    const row = screen.getByRole('button', { name: 'Why Aurelia answered this way in round 1' })
    await userEvent.click(row)
    row.focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    await userEvent.keyboard('a')
    expect(onInspect).toHaveBeenCalledTimes(3)
  })

  it('names a sit-out row after the round sat out, not an answer', async () => {
    const onInspect = vi.fn()
    const satOut = bid({ round: 2, player_id: 'Morrow', player_ref: 'p3', outcome: 'skipped_budget', bid: null, reason: null, response_ms: null })
    render(<RoomTranscript lotNumber={2} maxRounds={5} bids={[bid({ round: 2, player_id: 'Kestrel', player_ref: 'p2' }), satOut]} onInspect={onInspect} />)
    expect(screen.getByRole('button', { name: 'Why Kestrel answered this way in round 2' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Morrow answered/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Why Morrow sat round 2 out' }))
    expect(onInspect).toHaveBeenCalledWith(satOut)
  })

  it('explains an empty lot', () => {
    render(<RoomTranscript lotNumber={1} maxRounds={5} bids={[]} />)
    expect(screen.getByText('No calls yet. Each round, every agent that can still raise answers at once.')).toBeInTheDocument()
  })
})

describe('LotBoard', () => {
  it('shows sold, unsold, current and upcoming lots', () => {
    render(
      <LotBoard
        currentNumber={3}
        lots={[
          lot({ number: 1, status: 'sold', sold_to_name: 'Kestrel', price: 40 }),
          lot({ number: 2, status: 'unsold', required: false }),
          lot({ number: 3 }),
          lot({ number: 4 }),
        ]}
      />,
    )
    expect(screen.getByText('2 of 4 settled')).toBeInTheDocument()
    expect(screen.getByText('Kestrel')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
    expect(screen.getByText('Unsold')).toBeInTheDocument()
    expect(screen.getByText('Quality 9, not required')).toBeInTheDocument()
    expect(screen.getByText('On the block').closest('li')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Upcoming')).toBeInTheDocument()
  })

  it('lets the viewer pick a closed or live lot by click or keyboard', async () => {
    const onSelect = vi.fn()
    render(
      <LotBoard
        currentNumber={2}
        selectedNumber={1}
        onSelect={onSelect}
        lots={[lot({ number: 1, status: 'sold', sold_to_name: 'Kestrel', price: 40 }), lot({ number: 2 }), lot({ number: 3 })]}
      />,
    )
    const rows = screen.getAllByRole('button')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(rows[0])
    expect(onSelect).toHaveBeenCalledWith(1)
    rows[1].focus()
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledWith(2)
    await userEvent.keyboard(' ')
    expect(onSelect).toHaveBeenCalledTimes(3)
  })
})

describe('LotBoard filters', () => {
  const many = Array.from({ length: 12 }, (_, i) =>
    lot({
      number: i + 1,
      item: `Item ${i + 1}`,
      required: i % 2 === 0,
      status: i < 4 ? 'sold' : i < 6 ? 'unsold' : 'pending',
      sold_to_name: i < 4 ? 'Kestrel' : null,
      price: i < 4 ? 10 : null,
    }),
  )

  it('narrows a long board to required, sold or unsold lots, with counts', async () => {
    render(<LotBoard currentNumber={7} lots={many} />)
    const filters = screen.getByRole('group', { name: 'Show lots' })
    const board = () => within(screen.getByRole('list', { name: 'Lots' })).queryAllByRole('listitem')
    expect(board()).toHaveLength(12)
    expect(within(filters).getByRole('button', { name: 'All, 12' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(within(filters).getByRole('button', { name: 'Sold, 4' }))
    expect(board()).toHaveLength(4)
    await userEvent.click(within(filters).getByRole('button', { name: 'Unsold, 2' }))
    expect(board().map((li) => li.textContent)).toEqual([expect.stringContaining('Item 5'), expect.stringContaining('Item 6')])
    await userEvent.click(within(filters).getByRole('button', { name: 'Required, 6' }))
    expect(board()).toHaveLength(6)

    // Pressing the active filter again keeps it rather than clearing the board.
    await userEvent.click(within(filters).getByRole('button', { name: 'Required, 6' }))
    expect(board()).toHaveLength(6)
  })

  it('says when a filter matches nothing', async () => {
    render(<LotBoard currentNumber={1} lots={many.map((l) => ({ ...l, status: 'pending' as const }))} />)
    await userEvent.click(screen.getByRole('button', { name: 'Sold, 0' }))
    expect(screen.getByText('No lots match this filter yet.')).toBeInTheDocument()
  })

  it('leaves a short board unfiltered', () => {
    render(<LotBoard currentNumber={1} lots={many.slice(0, 9)} />)
    expect(screen.queryByRole('group', { name: 'Show lots' })).not.toBeInTheDocument()
  })
})

describe('WinnerStage', () => {
  it('crowns the winner with their figures and puts the top places on a podium', () => {
    render(<WinnerStage session={liveSession({ status: 'completed', auction: null })} />)
    expect(screen.getByRole('heading', { name: 'Aurelia wins' })).toBeInTheDocument()
    expect(screen.getByText('Auction closed, 1 of 3 lots sold')).toBeInTheDocument()
    expect(screen.getByText('of 2')).toBeInTheDocument()

    const podium = within(screen.getByRole('list', { name: 'Podium' })).getAllByRole('listitem')
    expect(podium.map((place) => place.textContent)).toEqual(['Aurelia1 item · q 51', 'Kestrel0 items · q 02'])
    expect(screen.queryByRole('list', { name: 'Rest of the field' })).not.toBeInTheDocument()
  })

  it('sums up the session and lists everyone off the podium', () => {
    const session = liveSession({
      status: 'completed',
      auction: null,
      lots: [
        lot({ number: 1, status: 'sold', sold_to_name: 'Kestrel', price: 40 }),
        lot({ number: 2, item: 'Golem Core', status: 'sold', sold_to_name: 'Aurelia', price: 110 }),
        lot({ number: 3, status: 'unsold' }),
      ],
      standings: [
        { rank: 2, player_ref: 'p2', name: 'Kestrel', unique_required: 1, quality: 9, budget: 960 },
        { rank: 1, player_ref: 'p1', name: 'Aurelia', unique_required: 2, quality: 14, budget: 890 },
        { rank: 4, player_ref: 'p4', name: 'Orrin', unique_required: 0, quality: 0, budget: 1000 },
        { rank: 3, player_ref: 'p3', name: 'Magpie', unique_required: 0, quality: 0, budget: 1000 },
      ],
    })
    render(<WinnerStage session={session} />)

    const podium = within(screen.getByRole('list', { name: 'Podium' })).getAllByRole('listitem')
    expect(podium.map((place) => within(place).getByText(/^[A-Z][a-z]+$/).textContent)).toEqual(['Aurelia', 'Kestrel', 'Magpie'])
    const field = screen.getByRole('list', { name: 'Rest of the field' })
    expect(within(field).getByText('Orrin')).toBeInTheDocument()
    expect(within(field).getByText('04')).toBeInTheDocument()

    expect(screen.getByText('Lots sold')).toBeInTheDocument()
    expect(screen.getByText('150')).toBeInTheDocument()
    expect(screen.getByText('75')).toBeInTheDocument()
    expect(screen.getByText('Golem Core to Aurelia')).toBeInTheDocument()
  })

  it('shows blanks for the prices when nothing sold', () => {
    const session = liveSession({ status: 'completed', auction: null, lots: [lot({ number: 1, status: 'unsold' })] })
    render(<WinnerStage session={session} />)
    expect(screen.getAllByText('—')).toHaveLength(2)
  })

  it('shares the win on a tie and copes with no standings', () => {
    const tied = liveSession({
      status: 'completed',
      standings: [
        { rank: 1, player_ref: 'p1', name: 'Aurelia', unique_required: 1, quality: 5, budget: 900 },
        { rank: 1, player_ref: 'p2', name: 'Kestrel', unique_required: 1, quality: 5, budget: 900 },
        { rank: 1, player_ref: 'p3', name: 'Morrow', unique_required: 1, quality: 5, budget: 900 },
      ],
    })
    const { rerender } = render(<WinnerStage session={tied} />)
    expect(screen.getByRole('heading', { name: 'Aurelia, Kestrel and Morrow share the win' })).toBeInTheDocument()
    rerender(<WinnerStage session={liveSession({ status: 'completed', standings: [] })} />)
    expect(screen.getByRole('heading', { name: 'No winner' })).toBeInTheDocument()
  })
})
