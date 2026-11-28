import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { OnTheBlock } from './OnTheBlock'
import { liveSession } from '../test/liveFixtures'
import { renderWithProviders } from '../test/test-utils'

describe('OnTheBlock', () => {
  it('names the lot, its price and holder, and links to the game', () => {
    renderWithProviders(<OnTheBlock session={liveSession()} />)

    const card = screen.getByRole('link', { name: 'On the block in Evening match: lot 2, Golem Core, 120, held by Aurelia' })
    expect(card).toHaveAttribute('href', '/?session=s1')
    expect(screen.getByText('Golem Core')).toBeInTheDocument()
    expect(screen.getByText('Lot 2 of 3')).toBeInTheDocument()
    expect(screen.getByText('120')).toBeInTheDocument()
    expect(screen.getByText('Aurelia')).toBeInTheDocument()
  })

  it('says so before the first bid', () => {
    const session = liveSession({ auction: { lot_number: 2, current_round: 1, highest_bid: 0, leader_ref: null, leader_name: null, void_rounds: 0 } })
    renderWithProviders(<OnTheBlock session={session} />)

    expect(screen.getByRole('link', { name: 'On the block in Evening match: lot 2, Golem Core, no bids yet' })).toBeInTheDocument()
    expect(screen.getByText('No bids yet')).toBeInTheDocument()
  })

  it('renders nothing without a lot on the block', () => {
    const { container } = renderWithProviders(<OnTheBlock session={liveSession({ auction: null })} />)
    expect(container).toBeEmptyDOMElement()
  })
})
