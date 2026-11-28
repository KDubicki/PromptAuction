import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { CommandPalette } from './CommandPalette'
import { liveSession } from '../test/liveFixtures'

function Where() {
  const location = useLocation()
  return <div data-testid="where">{`${location.pathname}${location.search}${location.hash}`}</div>
}

function setup(open = true) {
  const onClose = vi.fn()
  const onTheme = vi.fn()
  render(
    <MemoryRouter initialEntries={['/leaderboard']}>
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
      <CommandPalette open={open} onClose={onClose} sessions={[liveSession()]} preference="dark" onTheme={onTheme} />
    </MemoryRouter>,
  )
  return { onClose, onTheme, user: userEvent.setup() }
}

const where = () => screen.getByTestId('where').textContent

describe('CommandPalette', () => {
  it('renders nothing while closed', () => {
    setup(false)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('browses commands by group, with the first one active', () => {
    setup()
    expect(screen.getByRole('combobox', { name: 'Search commands' })).toHaveFocus()
    const listbox = screen.getByRole('listbox', { name: 'Commands' })
    expect(within(listbox).getByRole('group', { name: 'Pages' })).toBeInTheDocument()
    expect(within(listbox).queryByRole('group', { name: 'Lots' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('option', { name: /Dark theme/ })).toHaveTextContent('Current')
  })

  it('filters as you type and opens the match on Enter', async () => {
    const { user, onClose } = setup()
    await user.type(screen.getByRole('combobox'), 'golem')

    expect(screen.getAllByRole('option')).toHaveLength(1)
    await user.keyboard('{Enter}')
    expect(where()).toBe('/?session=s1&lot=2')
    expect(onClose).toHaveBeenCalled()
  })

  it('moves with the arrow keys, wrapping at both ends', async () => {
    const { user } = setup()
    const combobox = screen.getByRole('combobox')
    await user.type(combobox, 'kestrel')
    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(2)

    await user.keyboard('{ArrowDown}')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(combobox).toHaveAttribute('aria-activedescendant', options[1].id)
    await user.keyboard('{ArrowDown}')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowUp}{Enter}')
    expect(where()).toBe('/?session=s1&lot=1')
  })

  it('says so when nothing matches, and ignores keys with nothing to pick', async () => {
    const { user, onClose } = setup()
    await user.type(screen.getByRole('combobox'), 'zzz')
    expect(screen.getByText('Nothing matches “zzz”.')).toBeInTheDocument()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(onClose).not.toHaveBeenCalled()
    expect(where()).toBe('/leaderboard')
  })

  it('runs a theme command, and opens a page on click', async () => {
    const { user, onTheme } = setup()
    await user.click(screen.getByRole('option', { name: /Light theme/ }))
    expect(onTheme).toHaveBeenCalledWith('light')

    await user.hover(screen.getByRole('option', { name: 'Admin' }))
    expect(screen.getByRole('option', { name: 'Admin' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('option', { name: 'Review queue' }))
    expect(where()).toBe('/admin#review')
  })

  it('closes on Escape', async () => {
    const { user, onClose } = setup()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})
