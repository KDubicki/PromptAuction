import { useCallback, useState, type ReactNode } from 'react'
import { Box, IconButton, Paper, Portal, Snackbar, Stack, Typography } from '@mui/material'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import CloseIcon from '@mui/icons-material/Close'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined'

import { NotifyContext, type Notify, type NoticeTone } from './notify'

interface Notice {
  key: number
  message: string
  tone: NoticeTone
}

const SHOW_MS = 4000

/**
 * One notice at a time, bottom left, gone after four seconds; a newer one
 * replaces it. Done uses the live blue, not brass, because brass means won.
 */
export function NotifyProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  const [open, setOpen] = useState(false)

  const notify = useCallback<Notify>((message, tone = 'done') => {
    setNotice({ key: Date.now(), message, tone })
    setOpen(true)
  }, [])

  const close = (_?: unknown, reason?: string) => {
    if (reason !== 'clickaway') setOpen(false)
  }

  return (
    <NotifyContext.Provider value={notify}>
      {children}
      {/* At body level, so a dialog closing over the app can't hide the notice from screen readers. */}
      <Portal>
      <Snackbar
        key={notice?.key}
        open={open}
        autoHideDuration={SHOW_MS}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Paper
          role="status"
          aria-live="polite"
          variant="outlined"
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 2, pr: 1, py: 1, minWidth: { sm: 320 }, maxWidth: 480, boxShadow: 6 }}
        >
          <Box
            sx={{ display: 'flex', color: notice?.tone === 'failed' ? 'error.main' : 'secondary.main' }}
            aria-hidden
          >
            {notice?.tone === 'failed' ? <ErrorOutlineIcon fontSize="small" /> : <CheckCircleOutlineIcon fontSize="small" />}
          </Box>
          <Stack sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {notice?.message}
            </Typography>
          </Stack>
          <IconButton size="small" aria-label="Dismiss" onClick={() => close()}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Paper>
      </Snackbar>
      </Portal>
    </NotifyContext.Provider>
  )
}
