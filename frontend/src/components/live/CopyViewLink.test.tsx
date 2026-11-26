import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CopyViewLink } from './CopyViewLink'

const writeText = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  writeText.mockReset()
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  window.history.replaceState(null, '', '/?lot=4&agent=p2')
})

afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

describe('CopyViewLink', () => {
  it('copies the current view with the session pinned, then resets', async () => {
    writeText.mockResolvedValue(undefined)
    render(<CopyViewLink sessionId="s1" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    })
    const copied = new URL(writeText.mock.calls[0][0] as string)
    expect(copied.pathname).toBe('/')
    expect(Object.fromEntries(copied.searchParams)).toEqual({ lot: '4', agent: 'p2', session: 's1' })
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
  })

  it('says when the browser refuses the copy', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    render(<CopyViewLink sessionId="s1" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    })
    expect(screen.getByRole('button', { name: 'Copy failed' })).toBeInTheDocument()
  })
})
