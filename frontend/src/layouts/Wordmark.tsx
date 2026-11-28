import { Box } from '@mui/material'
import { Link } from 'react-router-dom'

import { displayType, weights } from '../theme'

interface Props {
  /** Rem size of the lockup: large in the sidebar, compact in the phone bar. */
  size?: number
  onClick?: () => void
}

/**
 * The name set as a type lockup, no logo needed: "Prompt" heavy and
 * condensed, "Auction" hairline, the same two extremes the whole interface
 * is built on.
 */
export function Wordmark({ size = 1.75, onClick }: Props) {
  return (
    <Box
      component={Link}
      to="/"
      onClick={onClick}
      sx={{
        display: 'inline-flex',
        alignItems: 'baseline',
        color: 'text.primary',
        textDecoration: 'none',
        fontSize: `${size}rem`,
        lineHeight: 1,
        borderRadius: 0.5,
      }}
    >
      <Box component="span" sx={{ ...displayType, lineHeight: 1 }}>
        Prompt
      </Box>
      <Box component="span" sx={{ fontWeight: weights.thin, letterSpacing: '-0.03em' }}>
        Auction
      </Box>
    </Box>
  )
}
