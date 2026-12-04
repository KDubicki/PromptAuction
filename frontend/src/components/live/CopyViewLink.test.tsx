import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CopyViewLink, playerLink } from './CopyViewLink'

const writeText = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  writeText.mockReset()
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  window.history.replaceState(null, '', '/?lot=3&agent=p1&session=s9')
})

afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

describe('playerLink', () => {
  it('points at the watch page and carries only the params that are set', () => {
    expect(playerLink('tok', { lot: '3', agent: 'p1' })).toBe(`${window.location.origin}/watch/tok?lot=3&agent=p1`)
    expect(playerLink('tok', { lot: '3' })).toBe(`${window.location.origin}/watch/tok?lot=3`)
    expect(playerLink('tok', { lot: null, agent: null })).toBe(`${window.location.origin}/watch/tok`)
    expect(playerLink('tok')).toBe(`${window.location.origin}/watch/tok`)
  })

  it('encodes the token', () => {
    expect(playerLink('a/b c')).toBe(`${window.location.origin}/watch/a%2Fb%20c`)
  })
})

describe('CopyViewLink', () => {
  it('copies the player link for the lot and agent on screen, then resets', async () => {
    writeText.mockResolvedValue(undefined)
    render(<CopyViewLink shareToken="tok" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy player link' }))
    })
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/watch/tok?lot=3&agent=p1`)
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByRole('button', { name: 'Copy player link' })).toBeInTheDocument()
  })

  it('copies a bare link when no lot or agent is chosen', async () => {
    window.history.replaceState(null, '', '/')
    writeText.mockResolvedValue(undefined)
    render(<CopyViewLink shareToken="tok" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy player link' }))
    })
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/watch/tok`)
  })

  it('says when the browser refuses the copy', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    render(<CopyViewLink shareToken="tok" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy player link' }))
    })
    expect(screen.getByRole('button', { name: 'Copy failed' })).toBeInTheDocument()
  })
})
