import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Rostrum } from './Rostrum'
import { bid, lot, liveSession } from '../../test/liveFixtures'

describe('Rostrum', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the lot, its quality, the round and who holds the price', () => {
    const session = liveSession()
    render(<Rostrum session={session} lot={session.lots[1]} />)
    expect(screen.getByRole('heading', { name: 'Golem Core' })).toBeInTheDocument()
    expect(screen.getByText('Lot 2 of 3')).toBeInTheDocument()
    expect(screen.getByText('Required')).toBeInTheDocument()
    expect(screen.getByText('Counts toward winning')).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Quality' })).toHaveAttribute('aria-valuenow', '5')
    expect(screen.getByText('Round 3 of 5')).toBeInTheDocument()
    expect(screen.getByLabelText('Highest bid 120')).toHaveTextContent('120')
    expect(screen.getByText('Aurelia')).toBeInTheDocument()
    expect(screen.getByText('Lot 1, Unicorn Horn, went to Kestrel for 40.')).toBeInTheDocument()
  })

  it('marks the final round and a lot nobody has bid on', () => {
    const session = liveSession({
      auction: { lot_number: 3, current_round: 5, highest_bid: 0, leader_ref: null, leader_name: null, void_rounds: 0 },
      lots: [
        lot({ number: 1, status: 'sold', sold_to_name: 'Kestrel', price: 40 }),
        lot({ number: 2, item: 'Golem Core', status: 'unsold' }),
        lot({ number: 3, item: 'Phoenix Feather', required: false }),
      ],
    })
    render(<Rostrum session={session} lot={session.lots[2]} />)
    expect(screen.getByText('Final round, 5 of 5')).toBeInTheDocument()
    expect(screen.getByText('No bids yet')).toBeInTheDocument()
    expect(screen.getByText('Not required')).toBeInTheDocument()
    expect(screen.getByText('Counts for nothing')).toBeInTheDocument()
    expect(screen.getByText('Last call')).toBeInTheDocument()
    expect(screen.getByText('Lot 2, Golem Core, went unsold.')).toBeInTheDocument()
  })

  it('stamps the closed lot when the auction moves on, then clears it', () => {
    vi.useFakeTimers()
    const before = liveSession({
      lots: [lot({ number: 1 }), lot({ number: 2, item: 'Golem Core' }), lot({ number: 3 })],
      auction: { lot_number: 1, current_round: 2, highest_bid: 40, leader_ref: 'p2', leader_name: 'Kestrel', void_rounds: 0 },
    })
    const { rerender } = render(<Rostrum session={before} lot={before.lots[0]} />)
    expect(screen.queryByText('Sold')).not.toBeInTheDocument()

    const after = liveSession({
      lots: [
        lot({ number: 1, status: 'sold', sold_to_name: 'Kestrel', price: 40 }),
        lot({ number: 2, item: 'Golem Core' }),
        lot({ number: 3 }),
      ],
      auction: { lot_number: 2, current_round: 1, highest_bid: 0, leader_ref: null, leader_name: null, void_rounds: 0 },
    })
    rerender(<Rostrum session={after} lot={after.lots[1]} />)
    expect(screen.getByText('Sold')).toBeInTheDocument()
    expect(screen.getByText('Unicorn Horn goes to Kestrel for 40')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.queryByText('Sold')).not.toBeInTheDocument()
  })

  it('announces an unsold lot too', () => {
    const before = liveSession({ auction: { lot_number: 1, current_round: 1, highest_bid: 0, leader_ref: null, leader_name: null, void_rounds: 0 }, lots: [lot({ number: 1 }), lot({ number: 2 })] })
    const { rerender } = render(<Rostrum session={before} lot={before.lots[0]} />)
    const after = liveSession({ lots: [lot({ number: 1, status: 'unsold' }), lot({ number: 2 })] })
    rerender(<Rostrum session={after} lot={after.lots[1]} />)
    expect(screen.getByText('Unsold')).toBeInTheDocument()
    expect(screen.getByText('Nobody bid on Unicorn Horn')).toBeInTheDocument()
  })

  it('works without an auction state', () => {
    const session = liveSession({ auction: null })
    render(<Rostrum session={session} lot={session.lots[2]} />)
    expect(screen.queryByText(/Round/)).not.toBeInTheDocument()
    expect(screen.getByText('No bids yet')).toBeInTheDocument()
  })

  it('tells how the price moved, how the last round went and how many rounds are left', () => {
    const session = liveSession()
    const bids = [
      bid({ lot_number: 2, round: 1, outcome: 'leading', bid: 100 }),
      bid({ lot_number: 2, round: 2, outcome: 'leading', bid: 120 }),
      bid({ lot_number: 2, round: 2, player_ref: 'p2', player_id: 'Kestrel', outcome: 'pass', bid: null }),
    ]
    render(<Rostrum session={session} lot={session.lots[1]} bids={bids} />)

    expect(screen.getByText('Up 20 in round 2')).toBeInTheDocument()
    expect(screen.getByText('Round 2: 1 bid · 1 pass')).toBeInTheDocument()
    expect(screen.getByText('2 rounds left')).toBeInTheDocument()
  })

  it('names silent agents in the round tally', () => {
    const session = liveSession()
    const bids = [
      bid({ lot_number: 2, round: 1, outcome: 'pass', bid: null }),
      bid({ lot_number: 2, round: 1, player_ref: 'p2', outcome: 'pass', bid: null }),
      bid({ lot_number: 2, round: 1, player_ref: 'p3', outcome: null, bid: null }),
    ]
    render(<Rostrum session={session} lot={session.lots[1]} bids={bids} />)

    expect(screen.getByText('Round 1: 0 bids · 2 passes · 1 no answer')).toBeInTheDocument()
  })

  it('says who the engine asks this round and who sits it out', () => {
    const session = liveSession()
    session.roster.push({ ...session.roster[1], player_ref: 'p3', name: 'Morrow', budget: 100 })
    const { rerender } = render(<Rostrum session={session} lot={session.lots[1]} />)
    expect(screen.getByTestId('asking-line')).toHaveTextContent(
      'Round 3: asking 1 of 3 agents. Sitting out: Aurelia (holds the lead), Morrow (can’t top 120)',
    )

    rerender(<Rostrum session={{ ...session, status: 'paused' }} lot={session.lots[1]} />)
    expect(screen.queryByTestId('asking-line')).not.toBeInTheDocument()

    const open = liveSession({
      auction: { lot_number: 2, current_round: 1, highest_bid: 0, leader_ref: null, leader_name: null, void_rounds: 0 },
    })
    rerender(<Rostrum session={open} lot={open.lots[1]} />)
    expect(screen.queryByTestId('asking-line')).not.toBeInTheDocument()
  })

  it('counts agents that sat the last round out', () => {
    const session = liveSession()
    render(
      <Rostrum
        session={session}
        lot={session.lots[1]}
        bids={[
          bid({ lot_number: 2, round: 2, outcome: 'leading', bid: 120 }),
          bid({ lot_number: 2, round: 2, player_ref: 'p2', outcome: 'skipped_budget', bid: null }),
        ]}
      />,
    )
    expect(screen.getByText('Round 2: 1 bid · 0 passes · 1 sat out')).toBeInTheDocument()
  })

  it('sets the lot number as a watermark', () => {
    const session = liveSession()
    const { container } = render(<Rostrum session={session} lot={session.lots[1]} />)
    expect(container.querySelector('[aria-hidden="true"][data-figure]')).toHaveTextContent('02')
  })
})
