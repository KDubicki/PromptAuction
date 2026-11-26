import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NotifyProvider } from './Notifier'
import { PlayersPanel } from './PlayersPanel'
import * as hooks from '../api/hooks'
import type { Player } from '../types'

/** Every finished action reports back through a notice. */
const withNotice = expect.objectContaining({ onSuccess: expect.any(Function) })

vi.mock('../api/hooks', () => ({
  apiErrorMessage: vi.fn(() => 'boom'),
  usePlayers: vi.fn(),
  useDeletePlayer: vi.fn(),
}))
vi.mock('./PlayerDialog', () => ({
  PlayerDialog: ({ open, player }: { open: boolean; player: Player | null }) =>
    open ? <div>dialog:{player ? player.name : 'new'}</div> : null,
}))
vi.mock('./PlayerHistoryDialog', () => ({
  PlayerHistoryDialog: ({ playerId }: { playerId: string | null }) =>
    playerId ? <div>history:{playerId}</div> : null,
}))

const withPrompt: Player = {
  id: 'p1', name: 'ada', email: null, pending_versions: 0, latest_version: 3, created_at: null,
  current_version: {
    id: 'v', version: 3, prompt_text: 'bid low', status: 'accepted', source: 'admin',
    player_name: 'ada', identity_warning: null, email: null, created_at: null,
  },
}
const bare: Player = { ...withPrompt, id: 'p2', name: 'bob', current_version: null }

const mutate = vi.fn()
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockPlayers = (r: Record<string, unknown>) => vi.mocked(hooks.usePlayers).mockReturnValue(r as any)

beforeEach(() => {
  vi.clearAllMocks()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(hooks.useDeletePlayer).mockReturnValue({ mutate, isError: false } as any)
})
afterEach(() => vi.restoreAllMocks())

describe('PlayersPanel', () => {
  it('shows the empty state', () => {
    mockPlayers({ data: [] })
    render(<PlayersPanel />)
    expect(screen.getByText('No players yet. Add one, or connect the entry form.')).toBeInTheDocument()
    expect(screen.getByText('0 players')).toBeInTheDocument()
  })

  it('shows nothing while loading', () => {
    mockPlayers({ isLoading: true })
    render(<PlayersPanel />)
    expect(screen.queryByText(/No players yet/)).not.toBeInTheDocument()
  })

  it('shows a load error', () => {
    mockPlayers({ isError: true, error: new Error('x') })
    render(<PlayersPanel />)
    expect(screen.getByText('boom')).toBeInTheDocument()
  })

  it('lists players with prompt or placeholder', () => {
    mockPlayers({ data: [withPrompt, bare] })
    render(<PlayersPanel />)
    expect(screen.getByText('2 players')).toBeInTheDocument()
    expect(screen.getByText('v3')).toBeInTheDocument()
    expect(screen.getByText('bid low')).toBeInTheDocument()
    expect(screen.getByText('No accepted prompt yet')).toBeInTheDocument()
  })

  it('expands a long prompt in place and folds it back', async () => {
    const text = `You are Vex, a patient collector.\n${'Buy at fair prices early, spend hard late. '.repeat(5)}`
    const long: Player = { ...withPrompt, current_version: { ...withPrompt.current_version!, prompt_text: text } }
    mockPlayers({ data: [long, { ...withPrompt, id: 'p3', name: 'cy' }] })
    render(<PlayersPanel />)

    const toggles = screen.getAllByRole('button', { name: 'Show full prompt' })
    expect(toggles).toHaveLength(1)
    expect(toggles[0]).toHaveAttribute('aria-expanded', 'false')
    expect(toggles[0]).toHaveAttribute('aria-controls', 'prompt-p1')

    await userEvent.click(toggles[0])
    const less = screen.getByRole('button', { name: 'Show less' })
    expect(less).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('prompt-p1')).toHaveStyle({ whiteSpace: 'pre-wrap' })

    await userEvent.click(less)
    expect(screen.getByRole('button', { name: 'Show full prompt' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens add, edit and history', async () => {
    mockPlayers({ data: [withPrompt] })
    render(<PlayersPanel />)
    await userEvent.click(screen.getByRole('button', { name: 'Add player' }))
    expect(screen.getByText('dialog:new')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Edit ada' }))
    expect(screen.getByText('dialog:ada')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'History ada' }))
    expect(screen.getByText('history:p1')).toBeInTheDocument()
  })

  it('deletes only after confirming in a dialog', async () => {
    mockPlayers({ data: [withPrompt] })
    render(<PlayersPanel />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete ada' }))
    let dialog = screen.getByRole('dialog', { name: 'Delete ada?' })
    expect(dialog).toHaveTextContent('every prompt version (3 versions)')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mutate).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Delete ada' }))
    dialog = screen.getByRole('dialog', { name: 'Delete ada?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete player' }))
    expect(mutate).toHaveBeenCalledWith('p1', withNotice)
  })

  it('leaves out the version count for a player without versions', async () => {
    mockPlayers({ data: [{ ...bare, latest_version: 0 }] })
    render(<PlayersPanel />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete bob' }))
    expect(screen.getByRole('dialog', { name: 'Delete bob?' })).toHaveTextContent("every prompt version. It can't be undone.")
  })

  it('disables Delete while a delete is pending', () => {
    mockPlayers({ data: [withPrompt] })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useDeletePlayer).mockReturnValue({ mutate, isError: false, isPending: true } as any)
    render(<PlayersPanel />)
    expect(screen.getByRole('button', { name: 'Delete ada' })).toBeDisabled()
  })

  it('uses the singular for one player', () => {
    mockPlayers({ data: [withPrompt] })
    render(<PlayersPanel />)
    expect(screen.getByText('1 player')).toBeInTheDocument()
  })

  it('shows a delete error', () => {
    mockPlayers({ data: [] })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(hooks.useDeletePlayer).mockReturnValue({ mutate, isError: true, error: new Error('x') } as any)
    render(<PlayersPanel />)
    expect(screen.getByText('boom')).toBeInTheDocument()
  })
})

type Opts = { onSuccess?: () => void }
const succeed = (_: unknown, opts?: Opts) => opts?.onSuccess?.()

describe('PlayersPanel notices', () => {
  it('confirms a delete', async () => {
    mutate.mockImplementation(succeed)
    mockPlayers({ data: [withPrompt] })
    render(<NotifyProvider><PlayersPanel /></NotifyProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Delete ada' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete player' }))
    expect(screen.getByRole('status')).toHaveTextContent('Deleted ada')
  })
})
