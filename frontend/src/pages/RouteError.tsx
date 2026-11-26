import { useMemo } from 'react'
import { Link, useRouteError } from 'react-router-dom'
import { Box, Button, CssBaseline, Stack, ThemeProvider, Typography } from '@mui/material'

import { buildTheme } from '../theme'
import { useColorMode } from '../theme/useColorMode'

function describe(error: unknown): string {
  if (error instanceof Error) return error.message || error.name
  if (typeof error === 'string') return error
  return 'Unknown error'
}

/**
 * What a page shows when it crashes. It keeps the console's voice, says the
 * data is safe, and offers the two ways out: reload, or go back to the floor.
 */
export function RouteError() {
  const error = useRouteError()
  return (
    <Stack spacing={2.5} role="alert" sx={{ alignItems: 'flex-start', maxWidth: '56ch', py: { xs: 6, sm: 10 } }}>
      <Typography variant="h2" component="h1">
        This page stopped working
      </Typography>
      <Typography sx={{ color: 'text.secondary' }}>
        Something in the interface broke. Games, players and prompts live on the server and are not affected.
        Reloading usually fixes it.
      </Typography>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={() => window.location.reload()}>
          Reload page
        </Button>
        <Button component={Link} to="/" variant="outlined">
          Go to the live game
        </Button>
      </Stack>
      <Box component="details" sx={{ color: 'text.secondary', typography: 'body2', '& summary': { cursor: 'pointer' } }}>
        <summary>Technical details</summary>
        <Box component="pre" sx={{ mt: 1, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', typography: 'caption' }}>
          {describe(error)}
        </Box>
      </Box>
    </Stack>
  )
}

/** The same screen for a crash in the app shell itself, which takes the theme down with it. */
export function ShellError() {
  const { mode } = useColorMode()
  const theme = useMemo(() => buildTheme(mode), [mode])
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', px: { xs: 2, sm: 4 } }}>
        <RouteError />
      </Box>
    </ThemeProvider>
  )
}
