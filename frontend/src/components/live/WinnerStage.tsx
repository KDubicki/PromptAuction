import { Box, Card, Stack, Typography } from '@mui/material'

import { Figure } from '../Figure'
import { summarizeLots } from '../../liveGame'
import { fadeUp, growUp, useCountUp } from '../../motion'
import { pluralize } from '../../plural'
import { displayType, figureType, weights } from '../../theme'
import type { GameSession, Lot, Standing } from '../../types'

function names(list: string[]): string {
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
}

/** Plinth heights by finishing place: the winner stands tallest, ties stand level. */
const PLINTH: Record<number, number> = { 1: 136, 2: 96 }
const LOW_PLINTH = 68
/** On screen the podium reads 2nd, 1st, 3rd; in the markup it stays in finishing order. */
const PODIUM_ORDER = [1, 0, 2]

function Podium({ places }: { places: Standing[] }) {
  return (
    <Box
      component="ol"
      aria-label="Podium"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gridTemplateColumns: `repeat(${places.length}, minmax(0, 1fr))`,
        alignItems: 'end',
        gap: { xs: 1, sm: 1.5 },
        width: '100%',
      }}
    >
      {places.map((place, index) => {
        const first = place.rank === 1
        return (
          <Box
            component="li"
            key={place.player_ref}
            sx={{
              order: places.length === 3 ? PODIUM_ORDER[index] : index,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              gap: 1,
              minWidth: 0,
              ...fadeUp(500 + index * 140),
            }}
          >
            <Stack spacing={0.25} sx={{ textAlign: 'center', minWidth: 0 }}>
              <Typography sx={{ ...displayType, fontSize: { xs: '1.25rem', sm: '1.5rem' }, overflowWrap: 'anywhere' }}>
                {place.name}
              </Typography>
              <Typography
                variant="caption"
                data-figure
                sx={{ color: 'text.secondary', whiteSpace: 'nowrap', fontSize: { xs: '0.6875rem', sm: '0.75rem' } }}
              >
                {pluralize(place.unique_required, 'item')} · q {place.quality}
              </Typography>
            </Stack>
            <Box
              aria-hidden
              sx={{
                height: PLINTH[place.rank] ?? LOW_PLINTH,
                display: 'flex',
                justifyContent: 'center',
                pt: 1,
                borderRadius: '10px 10px 0 0',
                bgcolor: first ? 'primary.main' : 'action.selected',
                color: first ? 'primary.contrastText' : 'text.secondary',
                ...growUp(400 + index * 140),
              }}
            >
              <Box data-figure sx={{ ...figureType(weights.hair), fontSize: first ? '4.5rem' : '3.25rem' }}>
                {place.rank}
              </Box>
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}

function topLot(lots: Lot[]): Lot | null {
  return lots.reduce<Lot | null>((best, lot) => (lot.status === 'sold' && (lot.price ?? 0) > (best?.price ?? -1) ? lot : best), null)
}

/** The session in four numbers: how much sold, what it cost, the going rate, and the priciest lot. */
function SessionNumbers({ session }: { session: GameSession }) {
  const run = summarizeLots(session.lots)
  const best = topLot(session.lots)
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
        gap: { xs: 3, sm: 4 },
        pt: { xs: 3, sm: 4 },
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Figure label="Lots sold" value={run.sold} suffix={`of ${session.lots.length}`} />
      <Figure label="Spent" value={run.spent} suffix="pts" />
      <Figure label="Average price" value={run.average ?? '—'} />
      <Stack spacing={0.75} sx={{ minWidth: 0 }}>
        <Figure label="Top lot" value={best?.price ?? '—'} emphasis={best !== null} />
        {best && (
          <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {best.item} to {best.sold_to_name}
          </Typography>
        )}
      </Stack>
    </Box>
  )
}

/** The hammer has fallen on the last lot: the winner takes the stage and the field lines up behind. */
export function WinnerStage({ session }: { session: GameSession }) {
  const standings = [...session.standings].sort((a, b) => a.rank - b.rank)
  const winners = standings.filter((s) => s.rank === 1)
  const top = winners[0]
  const sold = session.lots.filter((lot) => lot.status === 'sold').length
  const podium = standings.slice(0, 3)
  const field = standings.slice(3)
  const items = useCountUp(top?.unique_required ?? 0, { from: 0, durationMs: 900 })
  const quality = useCountUp(top?.quality ?? 0, { from: 0, durationMs: 900 })
  const budget = useCountUp(top?.budget ?? 0, { from: 0, durationMs: 1100 })

  return (
    <Card component="section" aria-labelledby="winner" sx={{ borderColor: 'primary.main' }}>
      <Stack spacing={{ xs: 4, sm: 5 }} sx={{ px: { xs: 2, sm: 4, lg: 5 }, py: { xs: 3, sm: 5 } }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{ gap: { xs: 5, md: 6 }, justifyContent: 'space-between', alignItems: { md: 'flex-end' } }}
        >
          <Stack spacing={{ xs: 3, sm: 4 }} sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
              Auction closed, {sold} of {session.lots.length} lots sold
            </Typography>
            <Typography
              id="winner"
              component="h2"
              sx={{
                ...displayType,
                fontSize: { xs: '3.25rem', sm: '5rem', md: '6rem', xl: '7.5rem' },
                color: 'primary.main',
                overflowWrap: 'anywhere',
                animation: 'curtain 900ms cubic-bezier(0.7, 0, 0.2, 1) both',
                '@keyframes curtain': {
                  from: { clipPath: 'inset(0 100% 0 0)', transform: 'translateX(-12px)' },
                  to: { clipPath: 'inset(0 0 0 0)', transform: 'none' },
                },
              }}
            >
              {top ? `${names(winners.map((w) => w.name))} ${winners.length > 1 ? 'share the win' : 'wins'}` : 'No winner'}
            </Typography>
            {top && (
              <Stack direction="row" sx={{ gap: { xs: 3, sm: 6 }, flexWrap: 'wrap' }}>
                <Figure label="Required items" value={items} suffix={`of ${session.required_items.length}`} emphasis />
                <Figure label="Quality" value={quality} />
                <Figure label="Budget left" value={budget} suffix="pts" />
              </Stack>
            )}
          </Stack>

          {podium.length > 0 && (
            <Box sx={{ width: { xs: '100%', md: 380 }, flexShrink: 0 }}>
              <Podium places={podium} />
            </Box>
          )}
        </Stack>

        <SessionNumbers session={session} />

        {field.length > 0 && (
          <Box
            component="ol"
            aria-label="Rest of the field"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
              columnGap: 4,
            }}
          >
            {field.map((s, index) => (
              <Box
                component="li"
                key={s.player_ref}
                sx={{
                  ...fadeUp(900 + index * 80),
                  display: 'grid',
                  gridTemplateColumns: '36px 1fr auto',
                  gap: 1.5,
                  alignItems: 'baseline',
                  py: 1.25,
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Typography variant="caption" data-figure sx={{ color: 'text.secondary' }}>
                  {String(s.rank).padStart(2, '0')}
                </Typography>
                <Typography sx={{ fontWeight: weights.bold }}>{s.name}</Typography>
                <Typography variant="caption" data-figure sx={{ color: 'text.secondary' }}>
                  {pluralize(s.unique_required, 'item')}, q {s.quality}, {s.budget} left
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </Stack>
    </Card>
  )
}
