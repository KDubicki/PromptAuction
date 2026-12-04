import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useThemePreference } from './themePreference'

describe('useThemePreference', () => {
  it('needs a ThemeRoot above it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useThemePreference())).toThrow('useThemePreference must be used inside ThemeRoot')
    vi.mocked(console.error).mockRestore()
  })
})
