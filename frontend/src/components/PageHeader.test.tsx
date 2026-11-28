import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'

import { PageHeader } from './PageHeader'

describe('PageHeader', () => {
  it('names the page as its only h1, with the eyebrow, lead and actions around it', () => {
    render(<PageHeader title="Leaderboard" eyebrow="All finished games" lead="Every game counts." actions={<button>Copy</button>} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Leaderboard' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.getByText('All finished games')).toBeInTheDocument()
    expect(screen.getByText('Every game counts.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
  })

  it('renders only the title when nothing else is given', () => {
    const { container } = render(<PageHeader title="Admin" />)

    expect(screen.getByRole('heading', { level: 1, name: 'Admin' })).toBeInTheDocument()
    expect(container.querySelectorAll('p')).toHaveLength(0)
  })
})
