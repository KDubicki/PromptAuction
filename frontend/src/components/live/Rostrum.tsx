import { useEffect, useState } from 'react'
import { Box, Card, Stack, Typography } from '@mui/material'

import { sitOutReason, sitsOut } from '../../liveGame'
import { useCountUp } from '../../motion'
import { pluralize } from '../../plural'
import { lastRoundTally, priceStory } from '../../replay'
import { displayType, figureType, weights } from '../../theme'
import type { GameSession, Lot, SessionBid } from '../../types'

const SOLD_BANNER_MS = 5000

/** Ten segments, one per quality point. */
export function QualityMeter({ quality }: { quality: number }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
      <Stack
        direction="row"
        role="meter"
        aria-label="Quality"
        aria-valuenow={quality}
        aria-valuemin={1}
        aria-valuemax={10}
        sx={{ gap: '3px' }}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <Box
            key={i}
            sx={{
              width: { xs: 10, sm: 14 },
              height: 8,
              borderRadius: '2px',
              bgcolor: i < quality ? 'text.primary' : 'divider',
            }}
          />
        ))}
      </Stack>
      <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
        Quality {quality}
      </Typography>
    </Stack>
  )
}

/** Whether a lot counts: a tag for the glance, and what it means for the reader. */
export function LotTerms({ required }: { required: boolean }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      <Typography
        variant="overline"
        sx={{
          px: 0.75,
          borderRadius: 0.5,
          border: 1,
          borderStyle: required ? 'solid' : 'dashed',
          borderColor: required ? 'text.primary' : 'text.disabled',
          color: required ? 'text.primary' : 'text.secondary',
        }}
      >
        {required ? 'Required' : 'Not required'}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {required ? 'Counts toward winning' : 'Counts for nothing'}
      </Typography>
    </Stack>
  )
}

/**
 * The rounds as a track across the full width: spent rounds dim, the current
 * one lit, the final one in red so the room knows it is the last call.
 */
function RoundTrack({ current, max }: { current: number; max: number }) {
  const final = current === max
  const left = max - current
  return (
    <Stack spacing={1}>
      <Stack direction="row" aria-hidden sx={{ gap: { xs: '3px', sm: '4px' } }}>
        {Array.from({ length: max }, (_, i) => (
          <Box
            key={i}
            sx={{
              flex: 1,
              height: 6,
              borderRadius: '2px',
              bgcolor:
                i + 1 < current ? 'text.disabled' : i + 1 === current ? (final ? 'error.main' : 'secondary.main') : 'divider',
            }}
          />
        ))}
      </Stack>
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="overline" data-figure sx={{ color: final ? 'error.main' : 'text.secondary' }}>
          {final ? `Final round, ${current} of ${max}` : `Round ${current} of ${max}`}
        </Typography>
        <Typography variant="overline" data-figure sx={{ color: final ? 'error.main' : 'text.secondary' }}>
          {final ? 'Last call' : `${pluralize(left, 'round')} left`}
        </Typography>
      </Stack>
    </Stack>
  )
}

function SoldBanner({ lot }: { lot: Lot }) {
  const sold = lot.status === 'sold'
  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
        textAlign: 'center',
        px: 2,
        bgcolor: sold ? 'primary.main' : 'background.paper',
        color: sold ? 'primary.contrastText' : 'text.primary',
        animation: 'stamp 420ms cubic-bezier(0.2, 0.9, 0.3, 1.3)',
        '@keyframes stamp': {
          from: { opacity: 0, transform: 'scale(1.12)' },
          to: { opacity: 1, transform: 'scale(1)' },
        },
      }}
    >
      <Box sx={{ ...displayType, fontSize: { xs: '4.5rem', sm: '7rem', md: '9rem' } }}>{sold ? 'Sold' : 'Unsold'}</Box>
      <Typography sx={{ fontSize: { xs: '1.125rem', sm: '1.5rem' }, fontWeight: weights.thin }}>
        {sold ? `${lot.item} goes to ${lot.sold_to_name} for ${lot.price}` : `Nobody bid on ${lot.item}`}
      </Typography>
    </Box>
  )
}

/**
 * Watches the lot number and, when the auction moves on, holds the lot that
 * just closed long enough for the room to see how it went.
 */
function useClosedLot(session: GameSession, lotNumber: number): Lot | null {
  const [seen, setSeen] = useState(lotNumber)
  const [closed, setClosed] = useState<Lot | null>(null)

  if (lotNumber !== seen) {
    setSeen(lotNumber)
    const previous = session.lots.find((lot) => lot.number === seen)
    if (lotNumber > seen && previous && previous.status !== 'pending') setClosed(previous)
  }

  useEffect(() => {
    if (!closed) return
    const timer = setTimeout(() => setClosed(null), SOLD_BANNER_MS)
    return () => clearTimeout(timer)
  }, [closed])

  return closed
}

function LastResult({ lot }: { lot: Lot }) {
  return (
    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
      {lot.status === 'sold'
        ? `Lot ${lot.number}, ${lot.item}, went to ${lot.sold_to_name} for ${lot.price}.`
        : `Lot ${lot.number}, ${lot.item}, went unsold.`}
    </Typography>
  )
}

/** One line on how hot the room was in the last settled round. */
function tallyLine(lotBids: SessionBid[]): string | null {
  const tally = lastRoundTally(lotBids)
  if (!tally) return null
  const parts = [pluralize(tally.bids, 'bid'), `${tally.passes} ${tally.passes === 1 ? 'pass' : 'passes'}`]
  if (tally.silent > 0) parts.push(`${tally.silent} no answer`)
  if (tally.satOut > 0) parts.push(`${tally.satOut} sat out`)
  return `Round ${tally.round}: ${parts.join(' · ')}`
}

/**
 * Who the engine asks in the round being played, and who sits it out: the
 * leader, and every agent whose budget cannot top the price.
 */
function askingLine(session: GameSession): string | null {
  const auction = session.auction
  if (!auction || session.status !== 'running') return null
  const startBudget = session.settings.budget
  const out = session.roster.flatMap((entry) => {
    const reason = sitsOut(entry, auction.leader_ref ?? null, auction.highest_bid, startBudget)
    return reason ? [`${entry.name} (${sitOutReason(reason, entry.budget ?? startBudget, auction.highest_bid)})`] : []
  })
  if (out.length === 0) return null
  const asked = session.roster.length - out.length
  return `Round ${auction.current_round}: asking ${asked} of ${pluralize(session.roster.length, 'agent')}. Sitting out: ${out.join(', ')}`
}

interface Props {
  session: GameSession
  lot: Lot
  /** Calls made on this lot so far; they tell how the price moved. */
  bids?: SessionBid[]
}

/** The lot on the block and the price it stands at: what everyone in the room watches. */
export function Rostrum({ session, lot, bids = [] }: Props) {
  const auction = session.auction
  const closed = useClosedLot(session, lot.number)
  const previous = session.lots.find((l) => l.number === lot.number - 1 && l.status !== 'pending') ?? null
  const price = auction?.highest_bid ?? 0
  const shownPrice = useCountUp(price)
  const leader = auction?.leader_name ?? null
  const story = price > 0 ? priceStory(bids) : null
  const tally = tallyLine(bids)
  const asking = askingLine(session)

  return (
    <Card
      component="section"
      aria-labelledby="lot-on-the-block"
      sx={{ position: 'relative', overflow: 'hidden', borderColor: leader ? 'primary.main' : undefined }}
    >
      <Box role="status" aria-live="polite">
        {closed && <SoldBanner lot={closed} />}
      </Box>

      {/* The lot number as a watermark: position in the run, set big enough to read across a room. */}
      <Box
        aria-hidden
        data-figure
        sx={{
          ...figureType(weights.hair),
          position: 'absolute',
          // Behind the heavy lot name on wide screens, clear of the price; top right on a phone, where the price sits below.
          top: { xs: -12, md: -40 },
          right: { xs: -8, md: 'auto' },
          left: { md: -16 },
          fontSize: { xs: '10rem', md: '18rem', lg: '22rem' },
          color: 'text.primary',
          opacity: 0.05,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        {String(lot.number).padStart(2, '0')}
      </Box>

      <Stack spacing={{ xs: 3, sm: 4 }} sx={{ position: 'relative', px: { xs: 2, sm: 4, lg: 5 }, py: { xs: 2.5, sm: 4 } }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: { xs: 1.5, sm: 2.5 }, flexWrap: 'wrap' }}>
          <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
            Lot {lot.number} of {session.lots.length}
          </Typography>
          <LotTerms required={lot.required} />
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{ justifyContent: 'space-between', alignItems: { md: 'flex-end' }, gap: { xs: 3, md: 6 } }}
        >
          <Stack spacing={{ xs: 2, sm: 3 }} sx={{ minWidth: 0 }}>
            <Typography
              id="lot-on-the-block"
              component="h2"
              sx={{ ...displayType, fontSize: { xs: '3rem', sm: '4.5rem', lg: '6rem', xl: '7.5rem' }, overflowWrap: 'anywhere' }}
            >
              {lot.item}
            </Typography>
            <QualityMeter quality={lot.quality} />
          </Stack>

          <Stack spacing={1.25} sx={{ alignItems: { md: 'flex-end' }, flexShrink: 0, textAlign: { md: 'right' } }}>
            <Typography variant="overline" sx={{ color: 'text.secondary' }}>
              Highest bid
            </Typography>
            <Box
              data-figure
              aria-label={`Highest bid ${price}`}
              sx={{
                ...figureType(),
                fontSize: { xs: '5rem', sm: '7rem', lg: '9rem', xl: '10rem' },
                color: price > 0 ? 'primary.main' : 'text.disabled',
                transition: 'color 300ms ease',
              }}
            >
              {shownPrice}
            </Box>
            <Typography
              sx={{ fontSize: { xs: '1.125rem', sm: '1.375rem' }, color: leader ? 'text.primary' : 'text.secondary' }}
            >
              {leader ? (
                <>
                  held by{' '}
                  <Box component="strong" sx={{ color: 'primary.main', fontWeight: weights.heavy }}>
                    {leader}
                  </Box>
                </>
              ) : (
                'No bids yet'
              )}
            </Typography>
            {story && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {story}
              </Typography>
            )}
          </Stack>
        </Stack>

        {auction && (
          <Stack spacing={1}>
            <RoundTrack current={auction.current_round} max={session.settings.max_rounds} />
            {tally && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {tally}
              </Typography>
            )}
            {asking && (
              <Typography variant="caption" data-testid="asking-line" sx={{ color: 'text.secondary' }}>
                {asking}
              </Typography>
            )}
          </Stack>
        )}

        {previous && (
          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
            <LastResult lot={previous} />
          </Box>
        )}
      </Stack>
    </Card>
  )
}
