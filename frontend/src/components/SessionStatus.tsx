import { Box, Stack, Typography } from '@mui/material'

import type { GameStatus } from '../types'

const STATUS_LABELS: Record<GameStatus, string> = {
  pending: 'Waiting to start',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
}

/**
 * A session's state as a dot and a word. Only a running session pulses, in
 * the live colour; a paused one is amber because it needs the admin.
 */
export function SessionStatus({ status }: { status: GameStatus }) {
  const dot = {
    running: { bgcolor: 'secondary.main', borderColor: 'secondary.main' },
    paused: { bgcolor: 'warning.main', borderColor: 'warning.main' },
    completed: { bgcolor: 'text.secondary', borderColor: 'text.secondary' },
    pending: { bgcolor: 'transparent', borderColor: 'text.secondary' },
  }[status]

  return (
    <Stack direction="row" data-status={status} sx={{ alignItems: 'center', gap: 0.75 }}>
      <Box
        aria-hidden
        sx={{
          width: 8,
          height: 8,
          flexShrink: 0,
          borderRadius: '50%',
          border: 1.5,
          ...dot,
          animation: status === 'running' ? 'statusPulse 2s ease-in-out infinite' : 'none',
          '@keyframes statusPulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
        }}
      />
      <Typography
        variant="body2"
        sx={{ color: status === 'running' || status === 'paused' ? 'text.primary' : 'text.secondary' }}
      >
        {STATUS_LABELS[status]}
      </Typography>
    </Stack>
  )
}
