import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { PublicLayout } from './PublicLayout'
import { ThemeRoot } from './ThemeRoot'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ThemeRoot />}>
          <Route element={<PublicLayout />}>
            <Route path="/watch/:token" element={<div>Watch content</div>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('PublicLayout', () => {
  it('frames a public page with the name and the theme switch, and nowhere to navigate', () => {
    renderAt('/watch/abc')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
    expect(screen.getByRole('main')).toHaveTextContent('Watch content')
    expect(screen.getByText('Prompt')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Search and jump' })).not.toBeInTheDocument()
  })

  it('switches the colour mode', async () => {
    renderAt('/watch/abc')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
  })
})
