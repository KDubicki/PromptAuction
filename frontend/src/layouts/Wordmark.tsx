import { Box } from '@mui/material'
import { Link } from 'react-router-dom'

import { displayType, weights } from '../theme'

interface Props {
  /** Rem size of the lockup: large in the sidebar, compact in the phone bar. */
  size?: number
  onClick?: () => void
  /** Where it leads; `null` makes it plain text, for pages with nowhere to go. */
  to?: string | null
}

/**
 * The name set as a type lockup, no logo needed: "Prompt" heavy and
 * condensed, "Auction" hairline, the same two extremes the whole interface
 * is built on.
 */
export function Wordmark({ size = 1.75, onClick, to = '/' }: Props) {
  const link = to === null ? {} : { component: Link, to, onClick }
  return (
    <Box
      {...link}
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
