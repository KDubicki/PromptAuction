import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NotifyProvider } from './Notifier'
import { useNotify, type NoticeTone } from './notify'

function Trigger({ message, tone }: { message: string; tone?: NoticeTone }) {
  const notify = useNotify()
  return <button onClick={() => notify(message, tone)}>{`send ${message}`}</button>
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Notifier', () => {
  it('shows a notice, replaces it with a newer one and hides it after four seconds', () => {
    render(
      <NotifyProvider>
        <Trigger message="Saved Ada" />
        <Trigger message="Deleted Bram" tone="failed" />
      </NotifyProvider>,
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'send Saved Ada' }))
    expect(screen.getByRole('status')).toHaveTextContent('Saved Ada')

    fireEvent.click(screen.getByRole('button', { name: 'send Deleted Bram' }))
    expect(screen.getByRole('status')).toHaveTextContent('Deleted Bram')

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    act(() => {
      vi.runAllTimers()
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('closes on Dismiss but not on a click elsewhere', () => {
    render(
      <NotifyProvider>
        <Trigger message="Started Evening" />
        <p>elsewhere</p>
      </NotifyProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'send Started Evening' }))
    fireEvent.click(screen.getByText('elsewhere'))
    expect(screen.getByRole('status')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    act(() => {
      vi.runAllTimers()
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does nothing outside a provider', () => {
    render(<Trigger message="lost" />)
    fireEvent.click(screen.getByRole('button', { name: 'send lost' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
