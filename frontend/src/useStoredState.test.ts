import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useStoredState } from './useStoredState'

const OPTIONS = ['cards', 'rows'] as const

describe('useStoredState', () => {
  it('starts from the fallback, then remembers a choice', () => {
    const { result, unmount } = renderHook(() => useStoredState('test:view', 'cards', OPTIONS))
    expect(result.current[0]).toBe('cards')

    act(() => result.current[1]('rows'))
    expect(result.current[0]).toBe('rows')
    unmount()

    const again = renderHook(() => useStoredState('test:view', 'cards', OPTIONS))
    expect(again.result.current[0]).toBe('rows')
  })

  it('ignores a stored value that is not an option', () => {
    window.localStorage.setItem('test:view', 'tiles')
    const { result } = renderHook(() => useStoredState('test:view', 'cards', OPTIONS))
    expect(result.current[0]).toBe('cards')
  })

  it('still works when storage is blocked', () => {
    const original = window.localStorage
    const denied = () => {
      throw new Error('denied')
    }
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: { ...original, getItem: denied, setItem: denied, clear: () => {} },
    })
    try {
      const { result } = renderHook(() => useStoredState('test:view', 'cards', OPTIONS))
      expect(result.current[0]).toBe('cards')
      act(() => result.current[1]('rows'))
      expect(result.current[0]).toBe('rows')
    } finally {
      Object.defineProperty(window, 'localStorage', { configurable: true, value: original })
    }
  })
})
