import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import { CssBaseline, ThemeProvider } from '@mui/material'

import { ThemePreferenceContext } from './themePreference'
import { NotifyProvider } from '../components/Notifier'
import { buildTheme } from '../theme'
import { useColorMode } from '../theme/useColorMode'

/** The theme and notices every screen shares, public or admin, so the colour choice holds across them. */
export function ThemeRoot() {
  const { mode, preference, setPreference } = useColorMode()
  const theme = useMemo(() => buildTheme(mode), [mode])
  const value = useMemo(() => ({ mode, preference, setPreference }), [mode, preference, setPreference])

  return (
    <ThemePreferenceContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <NotifyProvider>
          <CssBaseline />
          <Outlet />
        </NotifyProvider>
      </ThemeProvider>
    </ThemePreferenceContext.Provider>
  )
}
