import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import * as hooks from '../api/hooks'
import type { PromptSubmission } from '../types'

vi.mock('../api/hooks', () => ({
  usePrompts: vi.fn(),
  useEntryForm: vi.fn(() => ({ data: null })),
}))

function mockPrompts(data: PromptSubmission[], overrides: Record<string, unknown> = {}) {
  vi.mocked(hooks.usePrompts).mockReturnValue({
    data,
    refetch: vi.fn(),
    isFetching: false,
    ...overrides,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any)
}

describe('SubmitPromptPage', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('explains that the prompt is the agent', async () => {
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(
      screen.getByText('Your prompt is your agent: give it a persona and tell it what to look at and how to bid.'),
    ).toBeInTheDocument()
  })

  it('says what the agent can see', async () => {
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(
      screen.getByText(
        "Your prompt drives an agent that bids against every other agent. It sees the lot, the current highest bid, the leader, and every player's budget and items — but never another player's prompt.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/bids blind/)).not.toBeInTheDocument()
  })

  it('shows a placeholder message when VITE_GOOGLE_FORM_URL is not configured', async () => {
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(screen.getByText('No entry form is configured yet.')).toBeInTheDocument()
  })

  it('embeds the entry form when VITE_GOOGLE_FORM_URL is set', async () => {
    vi.stubEnv('VITE_GOOGLE_FORM_URL', 'https://docs.google.com/forms/d/e/abc/viewform?embedded=true')
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(screen.getByTitle('Submit prompt form')).toHaveAttribute(
      'src',
      'https://docs.google.com/forms/d/e/abc/viewform?embedded=true',
    )
  })

  it('embeds the form the admin connected when no env URL is set', async () => {
    vi.mocked(hooks.useEntryForm).mockReturnValueOnce({
      data: { title: 'Entries', responder_url: 'https://docs.google.com/forms/d/e/xyz/viewform?usp=sf_link' },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(screen.getByTitle('Submit prompt form')).toHaveAttribute(
      'src',
      'https://docs.google.com/forms/d/e/xyz/viewform?usp=sf_link&embedded=true',
    )
  })

  it('disables the Check button until a player id is entered', async () => {
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled()
  })

  it('shows a loading label and disables the button while fetching', async () => {
    mockPrompts([], { isFetching: true })
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled()
  })

  it('shows a no-results message when searching finds nothing', async () => {
    mockPrompts([])
    const user = userEvent.setup()
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)

    await user.type(screen.getByLabelText('Your player ID'), 'ghost')
    await user.click(screen.getByRole('button', { name: 'Check' }))

    expect(await screen.findByText(/Nothing found for/)).toHaveTextContent('ghost')
  })

  it('filters and displays matching submissions with status chips', async () => {
    mockPrompts([
      { id: '1', player_id: 'p1', prompt_text: 'Bid low.', status: 'accepted' },
      { id: '2', player_id: 'p1', prompt_text: 'Bid high.', status: 'rejected' },
      { id: '3', player_id: 'p2', prompt_text: 'Other.', status: 'pending' },
    ])
    const user = userEvent.setup()
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)

    await user.type(screen.getByLabelText('Your player ID'), 'p1')
    await user.click(screen.getByRole('button', { name: 'Check' }))

    expect(await screen.findByText('Bid low.')).toBeInTheDocument()
    expect(screen.getByText('Bid high.')).toBeInTheDocument()
    expect(screen.queryByText('Other.')).not.toBeInTheDocument()
    expect(screen.getByText('Accepted')).toBeInTheDocument()
    expect(screen.getByText('In play from the next session that starts.')).toBeInTheDocument()
    expect(screen.getByText('Not accepted')).toBeInTheDocument()
    expect(screen.getByText('Send a new version through the form.')).toBeInTheDocument()
  })

  it('re-runs the search when Enter is pressed in the input', async () => {
    mockPrompts([{ id: '1', player_id: 'p9', prompt_text: 'Only bid on shiny things.', status: 'pending' }])
    const user = userEvent.setup()
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)

    await user.type(screen.getByLabelText('Your player ID'), 'p9{Enter}')

    expect(await screen.findByText('Only bid on shiny things.')).toBeInTheDocument()
    expect(screen.getByText('Waiting for review')).toBeInTheDocument()
  })

  it('lists every version newest first, with where it came from', async () => {
    mockPrompts([
      { id: '1', player_id: 'Wren', prompt_text: 'First go.', status: 'rejected', version: 1, source: 'google_forms' },
      { id: '2', player_id: 'wren', prompt_text: 'Second go.', status: 'accepted', version: 2, source: 'admin' },
      { id: '3', player_id: 'Wren', prompt_text: 'Unnumbered.', status: 'pending' },
    ])
    const user = userEvent.setup()
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)

    expect(screen.getByText(/Enter the nick you used in the form/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Your player ID'), 'WREN{Enter}')

    const list = screen.getByRole('list', { name: 'Your submissions, newest first' })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => within(item).getByText(/go\.|Unnumbered/).textContent)).toEqual(['Second go.', 'First go.', 'Unnumbered.'])
    expect(within(items[0]).getByText('Version 2 · added by an admin')).toBeInTheDocument()
    expect(within(items[1]).getByText('Version 1 · from the form')).toBeInTheDocument()
    expect(screen.getByText('3 found')).toBeInTheDocument()
    expect(screen.queryByText(/Enter the nick you used in the form/)).not.toBeInTheDocument()
  })

  it('walks through how a prompt gets to play and what makes a strong one', async () => {
    mockPrompts([])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)

    const steps = within(screen.getByRole('list', { name: 'How it works' })).getAllByRole('heading')
    expect(steps.map((h) => h.textContent)).toEqual(['Write your agent', 'An admin reviews it', 'It bids for you'])
    expect(screen.getByRole('heading', { name: 'What makes a strong agent' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Collect, don’t hoard' })).toBeInTheDocument()
    expect(screen.getByText(/You are Magpie, a patient collector/)).toBeInTheDocument()
  })
})
