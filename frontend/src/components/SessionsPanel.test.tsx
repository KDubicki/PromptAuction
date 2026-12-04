import { render as rtlRender, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { NotifyProvider } from './Notifier'
import { SessionsPanel } from './SessionsPanel'
import * as hooks from '../api/hooks'
import type { GameSession, GameStatus } from '../types'

vi.mock('../api/hooks', () => ({
  apiErrorMessage: vi.fn((e: unknown) => `msg:${(e as Error).message}`),
  useGameSessions: vi.fn(),
  useCreateGameSession: vi.fn(),
}))

const make = (id: string, status: GameStatus, n = 0): GameSession => ({
  id,
  name: `Session ${id}`,
  status,
  roster: Array.from({ length: n }, (_, i) => ({
    player_ref: `p${i}`, name: `P${i}`, current_version: 1, version_id: null, version: null, prompt_text: null, budget: null, items: [],
  })),
  start_blockers: [],
  settings: { budget: 100, lots_count: 5, max_rounds: 10 },
  required_items: [],
  lots: [],
  auction: null,
  standings: [],
  pause_reason: null,
  current_round: 0,
  current_iteration: 0,
  started_at: null,
})

const mutateAsync = vi.fn()
const onSelect = vi.fn()

function setup(sessions: GameSession[], createState = {}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(hooks.useGameSessions).mockReturnValue({ data: sessions, isLoading: false, isError: false } as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(hooks.useCreateGameSession).mockReturnValue({ mutateAsync, isPending: false, isError: false, ...createState } as any)
}

const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter })

beforeEach(() => {
  vi.clearAllMocks()
  mutateAsync.mockResolvedValue(make('new', 'pending'))
})

describe('SessionsPanel', () => {
  it('marks each status with a dot and links started sessions to the live view', () => {
    const started = { ...make('2', 'running', 1), lots: [{ number: 1, item: 'Orb', quality: 1, required: true, status: 'pending' as const, sold_to: null, sold_to_name: null, price: null, sold_in_round: null }] }
    const finished = { ...started, id: '4', name: 'Session 4', status: 'completed' as const }
    setup([make('1', 'pending', 2), started, make('3', 'paused'), finished])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)

    expect(document.querySelectorAll('[data-status]')).toHaveLength(4)
    expect(document.querySelector('[data-status="running"]')).toHaveTextContent('Running')
    expect(screen.getByRole('link', { name: 'Watch Session 2' })).toHaveAttribute('href', '/?session=2')
    expect(screen.getByRole('link', { name: 'Replay Session 4' })).toHaveAttribute('href', '/?session=4')
    expect(screen.queryByRole('link', { name: /Session 1/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Session 3/ })).not.toBeInTheDocument()
  })

  it('copies the player link of a session and confirms it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    setup([{ ...make('1', 'pending'), name: 'Spring cup', share_token: 'spring-tok' }, make('2', 'pending')])
    render(
      <NotifyProvider>
        <SessionsPanel selectedId={null} onSelect={onSelect} />
      </NotifyProvider>,
    )
    expect(screen.getAllByRole('button', { name: /Copy player link for/ })).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Copy player link for Spring cup' }))
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/watch/spring-tok`)
    expect(await screen.findByText('Player link for Spring cup copied.')).toBeInTheDocument()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('says when the player link could not be copied', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, configurable: true })
    setup([{ ...make('1', 'pending'), share_token: 'tok' }])
    render(
      <NotifyProvider>
        <SessionsPanel selectedId={null} onSelect={onSelect} />
      </NotifyProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Copy player link for Session 1' }))
    expect(await screen.findByText("Couldn't copy the player link.")).toBeInTheDocument()
  })

  it('shows status labels and player counts', () => {
    setup([make('1', 'pending', 2), make('2', 'running', 1), make('3', 'paused'), make('4', 'completed')])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    expect(screen.getByText('Waiting to start')).toBeInTheDocument()
    expect(screen.getByText('Running')).toBeInTheDocument()
    expect(screen.getByText('Paused')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('2 players')).toBeInTheDocument()
    expect(screen.getByText('4 sessions')).toBeInTheDocument()
  })

  it('uses the singular for one player and one session', () => {
    setup([make('1', 'pending', 1)])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    expect(screen.getByText('1 player')).toBeInTheDocument()
    expect(screen.getByText('1 session')).toBeInTheDocument()
  })

  it('gives the session name field an accessible name', () => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    expect(screen.getByRole('textbox', { name: 'Session name' })).toBeInTheDocument()
  })

  it('selects a session on click', async () => {
    setup([make('1', 'pending')])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    await userEvent.click(screen.getByRole('button', { name: /Session 1/ }))
    expect(onSelect).toHaveBeenCalledWith('1')
  })

  it('marks the selected row', () => {
    setup([make('1', 'pending')])
    render(<SessionsPanel selectedId="1" onSelect={onSelect} />)
    expect(screen.getByRole('button', { name: /Session 1/ })).toHaveAttribute('aria-current', 'true')
  })

  it('creates a session with a trimmed name and selects it', async () => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    const create = screen.getByRole('button', { name: 'New session' })
    expect(create).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Session name'), '  Friday  ')
    await userEvent.click(create)
    expect(mutateAsync).toHaveBeenCalledWith({ name: 'Friday', settings: { budget: 1000, lots_count: 12, max_rounds: 10 } })
    expect(onSelect).toHaveBeenCalledWith('new')
    expect(screen.getByLabelText('Session name')).toHaveValue('')
  })

  it('keeps the button disabled for blank or over-long names', async () => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    await userEvent.type(screen.getByLabelText('Session name'), '   ')
    expect(screen.getByRole('button', { name: 'New session' })).toBeDisabled()
    await userEvent.clear(screen.getByLabelText('Session name'))
    await userEvent.click(screen.getByLabelText('Session name'))
    await userEvent.paste('x'.repeat(201))
    expect(screen.getByRole('button', { name: 'New session' })).toBeDisabled()
  })

  it('shows the default settings and sends edited ones', async () => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    expect(screen.getByLabelText('Budget')).toHaveValue(1000)
    expect(screen.getByLabelText('Items')).toHaveValue(12)
    expect(screen.getByLabelText('Rounds per item')).toHaveValue(10)
    await userEvent.type(screen.getByLabelText('Session name'), 'Tuned')
    await userEvent.clear(screen.getByLabelText('Budget'))
    await userEvent.type(screen.getByLabelText('Budget'), '500')
    await userEvent.clear(screen.getByLabelText('Items'))
    await userEvent.type(screen.getByLabelText('Items'), '3')
    await userEvent.clear(screen.getByLabelText('Rounds per item'))
    await userEvent.type(screen.getByLabelText('Rounds per item'), '4')
    await userEvent.click(screen.getByRole('button', { name: 'New session' }))
    expect(mutateAsync).toHaveBeenCalledWith({ name: 'Tuned', settings: { budget: 500, lots_count: 3, max_rounds: 4 } })
  })

  it.each([
    ['Budget', '0'],
    ['Budget', '1000001'],
    ['Items', '501'],
    ['Items', '1.5'],
    ['Rounds per item', '101'],
    ['Rounds per item', ''],
  ])('disables New session when %s is %j', async (label, value) => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    await userEvent.type(screen.getByLabelText('Session name'), 'Ok')
    expect(screen.getByRole('button', { name: 'New session' })).toBeEnabled()
    await userEvent.clear(screen.getByLabelText(label))
    if (value) await userEvent.type(screen.getByLabelText(label), value)
    expect(screen.getByRole('button', { name: 'New session' })).toBeDisabled()
  })

  it('creates on Enter', async () => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    await userEvent.type(screen.getByLabelText('Session name'), 'Quick{Enter}')
    expect(mutateAsync).toHaveBeenCalledWith({ name: 'Quick', settings: { budget: 1000, lots_count: 12, max_rounds: 10 } })
  })

  it('shows the create error and does not select', async () => {
    setup([])
    mutateAsync.mockRejectedValue(new Error('boom'))
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    await userEvent.type(screen.getByLabelText('Session name'), 'A')
    await userEvent.click(screen.getByRole('button', { name: 'New session' }))
    expect(await screen.findByText('msg:boom')).toBeInTheDocument()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('shows an empty state', () => {
    setup([])
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    expect(screen.getByText(/No sessions yet/)).toBeInTheDocument()
  })

  it('shows a load error', () => {
    setup([])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useGameSessions).mockReturnValue({ data: undefined, isLoading: false, isError: true, error: new Error('down') } as any)
    render(<SessionsPanel selectedId={null} onSelect={onSelect} />)
    expect(screen.getByText('msg:down')).toBeInTheDocument()
  })
})

describe('SessionsPanel notices', () => {
  it('confirms a new session and says what to do next', async () => {
    setup([])
    render(<NotifyProvider><SessionsPanel selectedId={null} onSelect={onSelect} /></NotifyProvider>)
    await userEvent.type(screen.getByRole('textbox', { name: 'Session name' }), 'Friday')
    await userEvent.click(screen.getByRole('button', { name: 'New session' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Created Session new. Add players, then start it.')
  })
})
