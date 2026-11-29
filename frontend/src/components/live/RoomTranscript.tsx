import { useState } from 'react'
import type React from 'react'
import { Box, FormControlLabel, Stack, Switch, Typography } from '@mui/material'

import { Panel } from '../Panel'
import {
  SIT_OUT_OUTLINE,
  TONE_COLOR,
  describeCall,
  formatSeconds,
  groupRounds,
  playerKey,
  sitOutOf,
  voidNote,
} from '../../liveGame'
import { fadeUp } from '../../motion'
import { pluralize } from '../../plural'
import type { SessionBid } from '../../types'
import { voiceType } from '../../theme/type'

interface Props {
  lotNumber: number
  bids: SessionBid[]
  maxRounds: number
  /** Agent whose calls stand out; matched by player ref or name. */
  followedKey?: string | null
  onInspect?: (bid: SessionBid) => void
  /** For each round, how many tries got no reply from anyone asked. */
  voidTries?: ReadonlyMap<number, number>
}

const NO_TRIES: ReadonlyMap<number, number> = new Map()

function Call({ bid, followed, order, onInspect }: { bid: SessionBid; followed: boolean; order: number; onInspect?: (bid: SessionBid) => void }) {
  const summary = describeCall(bid)
  const highlighted = summary.tone === 'lead' || summary.tone === 'won'
  return (
    <Box
      component="li"
      data-followed={followed || undefined}
      role={onInspect ? 'button' : undefined}
      tabIndex={onInspect ? 0 : undefined}
      aria-label={onInspect ? `Why ${bid.player_id} answered this way in round ${bid.round}` : undefined}
      onClick={onInspect ? () => onInspect(bid) : undefined}
      onKeyDown={
        onInspect
          ? (e: React.KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onInspect(bid)
              }
            }
          : undefined
      }
      sx={{
        ...fadeUp(order * 70),
        cursor: onInspect ? 'pointer' : 'default',
        '&:hover': onInspect ? { bgcolor: 'action.selected' } : undefined,
        bgcolor: followed ? 'action.hover' : 'transparent',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr auto', sm: 'minmax(90px, 140px) minmax(120px, 190px) 1fr auto' },
        columnGap: 2,
        rowGap: 0.25,
        alignItems: 'baseline',
        px: { xs: 2, sm: 2.5 },
        py: 1.25,
        borderLeft: 3,
        borderColor: highlighted ? 'primary.main' : followed ? 'secondary.main' : 'transparent',
      }}
    >
      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{bid.player_id}</Typography>
      <Typography sx={{ color: TONE_COLOR[summary.tone], fontWeight: highlighted ? 600 : 400, order: { xs: 3, sm: 0 } }}>
        {summary.text}
        {summary.tag && (
          <Box component="span" sx={{ typography: 'caption', ml: 1, ...(summary.tone === 'idle' ? SIT_OUT_OUTLINE : {}) }}>
            {summary.tag}
          </Box>
        )}
      </Typography>
      <Typography
        variant="body2"
        sx={{ ...voiceType, color: 'text.secondary', gridColumn: { xs: '1 / -1', sm: 'auto' }, order: { xs: 4, sm: 0 } }}
      >
        {bid.reason ?? ''}
      </Typography>
      <Typography variant="caption" data-figure sx={{ color: 'text.disabled', textAlign: 'right', order: { xs: 2, sm: 0 } }}>
        {formatSeconds(bid.response_ms)}
      </Typography>
    </Box>
  )
}

/** One quiet line standing in for the calls a round folded away. */
function Folded({ verb, calls }: { verb: string; calls: SessionBid[] }) {
  return (
    <Typography
      component="li"
      variant="body2"
      sx={{ px: { xs: 2, sm: 2.5 }, py: 1, color: 'text.secondary', borderLeft: 3, borderColor: 'transparent' }}
    >
      {`${calls.length} ${verb}: ${calls.map((c) => c.player_id).join(', ')}`}
    </Typography>
  )
}

/**
 * Everything said on this lot, newest round on top, with the agents that were
 * not asked marked as sitting out. Passes and sit-outs can fold away so the
 * bids stand out.
 */
export function RoomTranscript({ lotNumber, bids, maxRounds, followedKey = null, onInspect, voidTries = NO_TRIES }: Props) {
  const [hidePasses, setHidePasses] = useState(false)
  const rounds = groupRounds(bids, voidTries)
  const isFollowed = (bid: SessionBid) =>
    followedKey !== null && (bid.player_ref === followedKey || bid.player_id === followedKey)
  const quiet = (bid: SessionBid) => bid.outcome === 'pass' || sitOutOf(bid) !== null
  const folds = (bid: SessionBid) => hidePasses && quiet(bid) && !isFollowed(bid)
  const satOut = bids.filter((b) => sitOutOf(b) !== null).length
  const anyPass = bids.some((b) => b.outcome === 'pass')
  const slug = [pluralize(bids.length - satOut, 'call'), satOut > 0 ? `${satOut} sat out` : null].filter(Boolean).join(' · ')

  return (
    <Panel
      title={`Lot ${lotNumber}, round by round`}
      slug={slug}
      action={
        anyPass || satOut > 0 ? (
          <FormControlLabel
            control={<Switch size="small" color="secondary" checked={hidePasses} onChange={(e) => setHidePasses(e.target.checked)} />}
            label={satOut > 0 ? (anyPass ? 'Hide passes and sit-outs' : 'Hide sit-outs') : 'Hide passes'}
            slotProps={{ typography: { variant: 'body2', sx: { color: 'text.secondary' } } }}
            sx={{ mr: 0 }}
          />
        ) : undefined
      }
      flush
    >
      {rounds.length === 0 ? (
        <Typography sx={{ color: 'text.secondary', p: 2.5 }}>
          No calls yet. Each round, every agent that can still raise answers at once.
        </Typography>
      ) : (
        <Stack component="ol" reversed sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {rounds.map(({ round, calls, voidTries: tries }) => (
            <Box component="li" key={round} sx={{ borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
              <Typography
                variant="overline"
                component="h3"
                data-figure
                sx={{ display: 'block', px: { xs: 2, sm: 2.5 }, pt: 1.5, color: round === maxRounds ? 'error.main' : 'text.secondary' }}
              >
                {round === maxRounds ? `Round ${round}, final` : `Round ${round}`}
              </Typography>
              {tries > 0 && (
                <Typography
                  variant="body2"
                  data-testid="void-note"
                  sx={{ px: { xs: 2, sm: 2.5 }, pt: 0.5, pb: calls.length > 0 ? 0 : 1.5, color: 'text.secondary' }}
                >
                  {voidNote(tries, calls.length > 0)}
                </Typography>
              )}
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, pb: 0.5 }}>
                {calls
                  .filter((bid) => !folds(bid))
                  .map((bid, order) => (
                    <Call
                      key={`${playerKey(bid)}-${bid.round}`}
                      bid={bid}
                      order={order}
                      onInspect={onInspect}
                      followed={isFollowed(bid)}
                    />
                  ))}
                {calls.some((c) => folds(c) && c.outcome === 'pass') && (
                  <Folded verb="passed" calls={calls.filter((c) => folds(c) && c.outcome === 'pass')} />
                )}
                {calls.some((c) => folds(c) && sitOutOf(c)) && (
                  <Folded verb="sat out" calls={calls.filter((c) => folds(c) && sitOutOf(c))} />
                )}
              </Box>
            </Box>
          ))}
        </Stack>
      )}
    </Panel>
  )
}
