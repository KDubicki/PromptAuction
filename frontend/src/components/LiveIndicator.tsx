import { Box, Stack, Typography } from '@mui/material'

/**
 * The engine's heartbeat: a dot that pulses in the live colour while a game
 * runs. Stops under `prefers-reduced-motion`.
 */
export function LiveDot({ live, size = 7 }: { live: boolean; size?: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        bgcolor: live ? 'secondary.main' : 'text.disabled',
        animation: live ? 'pulse 2s ease-in-out infinite' : 'none',
        '@keyframes pulse': {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0.35 },
        },
      }}
    />
  )
}

interface Props {
  live: boolean
}

export function LiveIndicator({ live }: Props) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
      <LiveDot live={live} />
      <Typography variant="overline" sx={{ color: live ? 'text.primary' : 'text.disabled' }}>
        {live ? 'Live' : 'Idle'}
      </Typography>
    </Stack>
  )
}
