import { useCallback, useEffect, useState } from 'react'

import type { ColorMode } from './tokens'

/** What the operator asked for: a fixed mode, or whatever the OS is on. */
export type ThemePreference = ColorMode | 'system'

const STORAGE_KEY = 'promptauction:color-mode'
const LIGHT_QUERY = '(prefers-color-scheme: light)'

function readStored(): ColorMode | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : null
  } catch {
    return null
  }
}

function persist(mode: ColorMode | null) {
  try {
    if (mode) window.localStorage.setItem(STORAGE_KEY, mode)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Private browsing — the session still works, it just won't persist.
  }
}

function systemMode(): ColorMode {
  return window.matchMedia?.(LIGHT_QUERY)?.matches ? 'light' : 'dark'
}

/**
 * Colour mode that follows the OS until the operator overrides it, and goes
 * back to following it when they pick System.
 *
 * Only an explicit choice is persisted — storing the OS-derived value would
 * pin the app to whatever the system happened to be on the first visit.
 */
export function useColorMode() {
  const [override, setOverride] = useState<ColorMode | null>(readStored)
  const [system, setSystem] = useState<ColorMode>(systemMode)

  useEffect(() => {
    const query = window.matchMedia?.(LIGHT_QUERY)
    if (!query?.addEventListener) return

    const onChange = (event: MediaQueryListEvent) => setSystem(event.matches ? 'light' : 'dark')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const mode = override ?? system
  const preference: ThemePreference = override ?? 'system'

  const setPreference = useCallback((next: ThemePreference) => {
    const chosen = next === 'system' ? null : next
    setOverride(chosen)
    persist(chosen)
  }, [])

  const toggle = useCallback(() => setPreference(mode === 'dark' ? 'light' : 'dark'), [mode, setPreference])

  return { mode, preference, setPreference, toggle }
}
