import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Wordmark } from './Wordmark'
import { renderWithProviders } from '../test/test-utils'

describe('Wordmark', () => {
  it('reads as the product name and links home', () => {
    renderWithProviders(<Wordmark />)
    expect(screen.getByRole('link', { name: 'PromptAuction' })).toHaveAttribute('href', '/')
  })

  it('links where it is told to', () => {
    renderWithProviders(<Wordmark to="/admin" />)
    expect(screen.getByRole('link', { name: 'PromptAuction' })).toHaveAttribute('href', '/admin')
  })

  it('is plain text when it should lead nowhere', () => {
    const { container } = renderWithProviders(<Wordmark to={null} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(container).toHaveTextContent('PromptAuction')
  })
})
