import { render, screen, within } from '@testing-library/react'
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

  it('has no submission lookup and never asks for prompts', async () => {
    mockPrompts([{ id: '1', player_id: 'p1', prompt_text: 'Secret strategy.', status: 'accepted' }])
    const { SubmitPromptPage } = await import('./SubmitPromptPage')
    render(<SubmitPromptPage />)
    expect(screen.queryByRole('heading', { name: 'Check your submission' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Your player ID')).not.toBeInTheDocument()
    expect(screen.queryByText('Secret strategy.')).not.toBeInTheDocument()
    expect(hooks.usePrompts).not.toHaveBeenCalled()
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
