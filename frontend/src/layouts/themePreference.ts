import { createContext, useContext } from 'react'

import type { ColorMode } from '../theme'
import type { ThemePreference } from '../theme/useColorMode'

export interface ThemePreferenceValue {
  mode: ColorMode
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
}

export const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null)

/** The colour mode in use and the operator's choice, from the `ThemeRoot` above. */
export function useThemePreference(): ThemePreferenceValue {
  const value = useContext(ThemePreferenceContext)
  if (!value) throw new Error('useThemePreference must be used inside ThemeRoot')
  return value
}
