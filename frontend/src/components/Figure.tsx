import { Box, Stack, Typography } from '@mui/material'

import { figureType } from '../theme/type'

interface Props {
  label: string
  value: string | number
  /** Trailing unit or denominator, set quieter than the value. */
  suffix?: string
  /** Brass — reserved for the hammer price and winning bids. */
  emphasis?: boolean
}

/**
 * A single labelled figure: a small spaced label over a large hairline
 * number. Mono and tabular, so a row of these stays aligned as values change.
 */
export function Figure({ label, value, suffix, emphasis = false }: Props) {
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      <Box
        data-figure
        sx={{
          ...figureType(),
          fontSize: { xs: '2rem', sm: '2.5rem' },
          color: emphasis ? 'primary.main' : 'text.primary',
        }}
      >
        {value}
        {suffix && (
          <Box
            component="span"
            sx={{ color: 'text.secondary', fontSize: '0.75rem', fontWeight: 400, letterSpacing: 0, ml: 0.75 }}
          >
            {suffix}
          </Box>
        )}
      </Box>
    </Stack>
  )
}
