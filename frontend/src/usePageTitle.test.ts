import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { usePageTitle } from './usePageTitle'

describe('usePageTitle', () => {
  it('names the tab after the page and follows changes', () => {
    const { rerender } = renderHook(({ title }) => usePageTitle(title), { initialProps: { title: 'Admin' as string | null } })
    expect(document.title).toBe('Admin · PromptAuction')
    rerender({ title: 'Live: lot 4, Ghost Ship Bell' })
    expect(document.title).toBe('Live: lot 4, Ghost Ship Bell · PromptAuction')
    rerender({ title: null })
    expect(document.title).toBe('PromptAuction')
  })
})
