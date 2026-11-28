import { useMemo, useState, type ElementType } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import EditNoteIcon from '@mui/icons-material/EditNote'
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined'
import GavelIcon from '@mui/icons-material/Gavel'
import MenuIcon from '@mui/icons-material/Menu'
import TuneIcon from '@mui/icons-material/Tune'
import {
  AppBar,
  Box,
  CssBaseline,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  ThemeProvider,
  Toolbar,
  useMediaQuery,
} from '@mui/material'

import { OnTheBlock } from './OnTheBlock'
import { Wordmark } from './Wordmark'
import { useGameSessions, usePrompts } from '../api/hooks'
import { LiveIndicator } from '../components/LiveIndicator'
import { NotifyProvider } from '../components/Notifier'
import { ThemeSwitch } from '../components/ThemeSwitch'
import { pluralize } from '../plural'
import { buildTheme } from '../theme'
import { useColorMode } from '../theme/useColorMode'

interface NavItem {
  label: string
  path: string
  Icon: ElementType
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Live game', path: '/', Icon: GavelIcon },
  { label: 'Admin', path: '/admin', Icon: TuneIcon },
  { label: 'Leaderboard', path: '/leaderboard', Icon: EmojiEventsOutlinedIcon },
  { label: 'Submit prompt', path: '/submit', Icon: EditNoteIcon },
]

const DRAWER_WIDTH = 256

function isActive(pathname: string, path: string) {
  return path === '/' ? pathname === '/' : pathname.startsWith(path)
}

export function RootLayout() {
  const { mode, preference, setPreference } = useColorMode()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { data: sessions } = useGameSessions()
  const { data: pendingPrompts } = usePrompts('pending')
  const onBlock = sessions?.find((s) => s.status === 'running' && s.auction) ?? null
  const live = sessions?.some((s) => s.status === 'running') ?? false
  const toReview = pendingPrompts?.length ?? 0

  const theme = useMemo(() => buildTheme(mode), [mode])
  const permanent = useMediaQuery(theme.breakpoints.up('lg'))
  const close = () => setMobileOpen(false)

  const nav = (
    <List component="div" sx={{ px: 1.5, py: 1 }}>
      {NAV_ITEMS.map(({ label, path, Icon }) => {
        const active = isActive(location.pathname, path)
        const badge = path === '/admin' && toReview > 0 ? toReview : null
        return (
          <ListItemButton
            key={path}
            component={Link}
            to={path}
            selected={active}
            onClick={close}
            aria-label={badge ? `${label}, ${pluralize(badge, 'prompt')} to review` : undefined}
            sx={{
              borderRadius: 1,
              mb: 0.5,
              minHeight: 44,
              // The active rail is the only brass in the navigation; the fill
              // stays neutral so the sidebar never warms toward the accent.
              borderLeft: 2,
              borderColor: active ? 'primary.main' : 'transparent',
              '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'action.hover' },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: active ? 'text.primary' : 'text.secondary' }}>
              <Icon sx={{ fontSize: 20 }} />
            </ListItemIcon>
            <ListItemText
              primary={label}
              slotProps={{
                primary: {
                  sx: {
                    fontSize: '0.9375rem',
                    fontWeight: active ? 800 : 400,
                    color: active ? 'text.primary' : 'text.secondary',
                  },
                },
              }}
            />
            {badge && (
              <Box
                aria-hidden
                data-figure
                sx={{
                  typography: 'caption',
                  fontWeight: 700,
                  minWidth: 22,
                  px: 0.75,
                  py: 0.125,
                  textAlign: 'center',
                  borderRadius: 1,
                  color: 'secondary.main',
                  bgcolor: 'action.selected',
                }}
              >
                {badge}
              </Box>
            )}
          </ListItemButton>
        )
      })}
    </List>
  )

  const sidebar = (
    <Stack sx={{ height: '100%' }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 1, px: 3, pt: 3.5, pb: 2.5 }}
      >
        <Wordmark onClick={close} />
        {permanent && <LiveIndicator live={live} />}
      </Stack>
      {nav}
      {onBlock && (
        <Box sx={{ px: 2, pt: 1.5 }}>
          <OnTheBlock session={onBlock} onNavigate={close} />
        </Box>
      )}
      <Box sx={{ mt: 'auto', p: 2, borderTop: 1, borderColor: 'divider' }}>
        <ThemeSwitch preference={preference} onChange={setPreference} />
      </Box>
    </Stack>
  )

  return (
    <ThemeProvider theme={theme}>
      <NotifyProvider>
      <CssBaseline />
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          left: -9999,
          zIndex: 2000,
          p: 2,
          bgcolor: 'background.paper',
          '&:focus': { left: 8, top: 8 },
        }}
      >
        Skip to content
      </Box>

      <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
        {/* On a wide screen the sidebar carries the name and status, so each
            page's own title is the top of the page. Narrower, a slim bar does. */}
        {!permanent && (
          <AppBar
            position="fixed"
            elevation={0}
            sx={{ bgcolor: 'background.paper', color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}
          >
            <Toolbar sx={{ gap: 1.5 }}>
              <IconButton edge="start" onClick={() => setMobileOpen(true)} aria-label="Open navigation" color="inherit">
                <MenuIcon />
              </IconButton>
              <Wordmark size={1.25} />
              <Box sx={{ flexGrow: 1 }} />
              <LiveIndicator live={live} />
            </Toolbar>
          </AppBar>
        )}

        <Box component="nav" aria-label="Main" sx={{ width: { lg: DRAWER_WIDTH }, flexShrink: { lg: 0 } }}>
          <Drawer
            variant={permanent ? 'permanent' : 'temporary'}
            open={permanent || mobileOpen}
            onClose={close}
            ModalProps={{ keepMounted: true }}
            sx={{
              '& .MuiDrawer-paper': {
                width: DRAWER_WIDTH,
                boxSizing: 'border-box',
                borderRight: 1,
                borderColor: 'divider',
              },
            }}
          >
            {sidebar}
          </Drawer>
        </Box>

        <Box
          component="main"
          id="main"
          sx={{
            flex: 1,
            minWidth: 0,
            px: { xs: 2, sm: 3, lg: 5 },
            py: { xs: 3, sm: 4, lg: 6 },
            mt: { xs: 7, sm: 8, lg: 0 },
          }}
        >
          <Box sx={{ maxWidth: 1600, mx: 'auto' }}>
            <Outlet />
          </Box>
        </Box>
      </Box>
      </NotifyProvider>
    </ThemeProvider>
  )
}
