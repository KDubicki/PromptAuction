import { Outlet } from 'react-router-dom'
import { Box, Stack } from '@mui/material'

import { useThemePreference } from './themePreference'
import { Wordmark } from './Wordmark'
import { ThemeSwitch } from '../components/ThemeSwitch'

/**
 * The frame of a page anyone with the link may open: the name and the theme
 * choice, nothing to navigate to and nothing loaded behind the page's back.
 */
export function PublicLayout() {
  const { preference, setPreference } = useThemePreference()

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="header" sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Stack
          direction="row"
          sx={{
            maxWidth: 1600,
            mx: 'auto',
            px: { xs: 2, sm: 3, lg: 5 },
            py: 1.5,
            gap: 2,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Wordmark to={null} size={1.25} />
          <Box sx={{ width: 216, flexShrink: 0 }}>
            <ThemeSwitch preference={preference} onChange={setPreference} />
          </Box>
        </Stack>
      </Box>
      <Box component="main" id="main" sx={{ px: { xs: 2, sm: 3, lg: 5 }, py: { xs: 3, sm: 4, lg: 6 } }}>
        <Box sx={{ maxWidth: 1600, mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
