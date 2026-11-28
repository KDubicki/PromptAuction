import { Link } from 'react-router-dom'
import { Box, Stack, Typography } from '@mui/material'

import { LiveDot } from '../components/LiveIndicator'
import { displayType, figureType } from '../theme'
import type { GameSession } from '../types'

interface Props {
  session: GameSession
  onNavigate?: () => void
}

/**
 * The lot on the block, kept in the sidebar so it is one click away from any
 * page: what it is, what it stands at, and who holds it.
 */
export function OnTheBlock({ session, onNavigate }: Props) {
  const auction = session.auction
  const lot = session.lots.find((l) => l.number === auction?.lot_number)
  if (!auction || !lot) return null

  const price = auction.highest_bid
  const holder = auction.leader_name
  const standing = price > 0 && holder ? `${price}, held by ${holder}` : 'no bids yet'

  return (
    <Box
      component={Link}
      to={`/?session=${encodeURIComponent(session.id)}`}
      onClick={onNavigate}
      aria-label={`On the block in ${session.name}: lot ${lot.number}, ${lot.item}, ${standing}`}
      sx={{
        display: 'block',
        p: 2,
        color: 'text.primary',
        textDecoration: 'none',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        transition: 'border-color 150ms ease',
        '&:hover': { borderColor: 'secondary.main' },
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
        <LiveDot live />
        <Typography variant="overline" sx={{ color: 'secondary.main' }}>
          On the block
        </Typography>
      </Stack>
      <Typography sx={{ ...displayType, fontSize: '1.625rem', mt: 1.25, overflowWrap: 'anywhere' }}>{lot.item}</Typography>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 1, mt: 1.5 }}>
        <Stack sx={{ minWidth: 0 }}>
          <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
            Lot {lot.number} of {session.lots.length}
          </Typography>
          <Typography variant="body2" noWrap sx={{ color: 'text.secondary' }}>
            {price > 0 && holder ? holder : 'No bids yet'}
          </Typography>
        </Stack>
        <Box
          data-figure
          sx={{ ...figureType(), fontSize: '2.5rem', color: price > 0 ? 'primary.main' : 'text.disabled', flexShrink: 0 }}
        >
          {price}
        </Box>
      </Stack>
    </Box>
  )
}
