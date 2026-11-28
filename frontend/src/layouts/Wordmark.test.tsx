import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Wordmark } from './Wordmark'
import { renderWithProviders } from '../test/test-utils'

describe('Wordmark', () => {
  it('reads as the product name and links home', () => {
    renderWithProviders(<Wordmark />)
    expect(screen.getByRole('link', { name: 'PromptAuction' })).toHaveAttribute('href', '/')
  })
})
