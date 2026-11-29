import { useId, useState, type ReactNode } from 'react'
import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import ViewAgendaOutlinedIcon from '@mui/icons-material/ViewAgendaOutlined'
import ViewModuleOutlinedIcon from '@mui/icons-material/ViewModuleOutlined'

import {
  SIT_OUT_OUTLINE,
  TONE_COLOR,
  describeCall,
  orderSeats,
  sitOutReason,
  sitOutSentence,
  sitsOut,
  whyLabel,
  type SeatOrder,
  type SitOut,
} from '../../liveGame'
import { fadeUp, ripple } from '../../motion'
import { pluralize } from '../../plural'
import { initials } from '../../replay'
import { displayType, figureType, voiceType, weights } from '../../theme'
import type { OwnedItem, RosterEntry, SessionBid } from '../../types'
import { useStoredState } from '../../useStoredState'

function ItemTag({ item }: { item: OwnedItem }) {
  return (
    <Box
      component="li"
      title={item.required ? `${item.item}, quality ${item.quality}` : `${item.item}, quality ${item.quality}, not required`}
      sx={{
        typography: 'caption',
        px: 0.75,
        py: 0.25,
        borderRadius: 1,
        border: 1,
        borderStyle: item.required ? 'solid' : 'dashed',
        borderColor: 'divider',
        color: item.required ? 'text.primary' : 'text.disabled',
        textDecoration: item.required ? 'none' : 'line-through',
        whiteSpace: 'nowrap',
      }}
    >
      {item.item} {item.quality}
    </Box>
  )
}

export function Monogram({ name, active }: { name: string; active: boolean }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: 36,
        height: 36,
        flexShrink: 0,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        ...displayType,
        fontStretch: '100%',
        fontSize: '0.875rem',
        letterSpacing: '0.01em',
        lineHeight: 1,
        bgcolor: active ? 'primary.main' : 'action.selected',
        color: active ? 'primary.contrastText' : 'text.primary',
        transition: 'background-color 300ms ease',
        ...(active ? ripple('rgba(214, 162, 83, 0.55)') : {}),
      }}
    >
      {initials(name)}
    </Box>
  )
}

/** The seat number on the paddle: fixed for the session, whatever order the seats are shown in. */
function Paddle({ number, leading, size }: { number: number; leading: boolean; size: string }) {
  return (
    <Box
      aria-hidden
      data-figure
      sx={{ ...figureType(weights.hair), fontSize: size, color: leading ? 'primary.main' : 'text.secondary', flexShrink: 0 }}
    >
      {String(number).padStart(2, '0')}
    </Box>
  )
}

function Budget({ budget, startBudget, size }: { budget: number; startBudget: number; size: string }) {
  const spentPct = startBudget > 0 ? Math.min(100, ((startBudget - budget) / startBudget) * 100) : 0
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Typography data-figure sx={{ ...figureType(), fontSize: size }}>
        {budget}
        <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem', fontWeight: 400, letterSpacing: 0, ml: 0.75 }}>
          of {startBudget} pts left
        </Box>
      </Typography>
      <Box aria-hidden sx={{ height: 4, borderRadius: 2, bgcolor: 'divider', overflow: 'hidden' }}>
        <Box sx={{ width: `${100 - spentPct}%`, height: '100%', bgcolor: 'text.secondary', transition: 'width 600ms ease' }} />
      </Box>
    </Stack>
  )
}

function Haul({ items }: { items: OwnedItem[] }) {
  if (items.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Nothing won yet
      </Typography>
    )
  }
  return (
    <Stack component="ul" direction="row" aria-label="Items won" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.75, flexWrap: 'wrap' }}>
      {items.map((item) => (
        <ItemTag key={item.lot_number} item={item} />
      ))}
    </Stack>
  )
}

interface CallProps {
  name: string
  call: SessionBid | undefined
  /** Waiting on its answer: the round is being played and the agent was asked. */
  waiting: boolean
  /** How many lines of the reason to show before it is cut off. */
  lines: number
  onInspect?: (call: SessionBid) => void
}

function LastCall({ name, call, waiting, lines, onInspect }: CallProps) {
  if (!call) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {waiting ? 'Thinking about the first call' : 'No calls on this lot'}
      </Typography>
    )
  }
  const summary = describeCall(call)
  return (
    <Stack key={`${call.lot_number}-${call.round}`} spacing={0.75} sx={{ ...fadeUp(0, 6), minWidth: 0 }}>
      <Typography sx={{ fontWeight: weights.bold, color: TONE_COLOR[summary.tone] }}>
        {summary.text}
        {summary.tag && (
          <Box
            component="span"
            sx={{ fontWeight: 400, ml: 1, typography: 'caption', ...(summary.tone === 'idle' ? SIT_OUT_OUTLINE : {}) }}
          >
            {summary.tag}
          </Box>
        )}
      </Typography>
      {call.reason && (
        <Typography
          component="q"
          variant="body2"
          sx={{
            ...voiceType,
            color: 'text.secondary',
            display: '-webkit-box',
            WebkitLineClamp: lines,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {call.reason}
        </Typography>
      )}
      {onInspect && (
        <Box>
          <Button size="small" onClick={() => onInspect(call)} aria-label={whyLabel(name, call)} sx={{ px: 0, minHeight: 28 }}>
            Why?
          </Button>
        </Box>
      )}
    </Stack>
  )
}

function FollowButton({ name, followed, onFollow }: { name: string; followed: boolean; onFollow: () => void }) {
  return (
    <Button
      size="small"
      variant={followed ? 'contained' : 'outlined'}
      color="secondary"
      onClick={onFollow}
      aria-pressed={followed}
      aria-label={followed ? `Stop following ${name}` : `Follow ${name}`}
      sx={{ flexShrink: 0 }}
    >
      {followed ? 'Following' : 'Follow'}
    </Button>
  )
}

function statusLabel(entry: RosterEntry, leading: boolean): string {
  if (leading) return 'Leading'
  return entry.version ? `Prompt v${entry.version}` : 'Agent'
}

/** A dashed tag on a seat the engine will not ask this round, and why. */
function SitOutTag({ reason, budget, price }: { reason: SitOut; budget: number; price: number }) {
  const why = sitOutReason(reason, budget, price)
  return (
    <Typography
      variant="overline"
      component="span"
      data-figure
      title={sitOutSentence(reason, budget, price)}
      sx={{ ...SIT_OUT_OUTLINE, color: 'text.secondary', lineHeight: 1.8 }}
    >
      {reason === 'leading' ? 'Sits out' : `Sits out · ${why}`}
    </Typography>
  )
}

function seatLabel(name: string, leading: boolean, sitOut: SitOut | null): string {
  return `${name}${leading ? ', leading' : ''}${sitOut ? ', not asked this round' : ''}`
}

interface SeatProps {
  entry: RosterEntry
  paddle: number
  startBudget: number
  leading: boolean
  followed: boolean
  call: SessionBid | undefined
  waiting: boolean
  /** Why the engine skips this agent in the round being played; null when it is asked or nothing is live. */
  sitOut: SitOut | null
  /** The price of the round being played. */
  price: number
  onFollow?: () => void
  onInspect?: (call: SessionBid) => void
}

function seatFrame(leading: boolean, followed: boolean, sitOut: SitOut | null) {
  return {
    border: followed ? 2 : 1,
    borderStyle: sitOut === 'budget' ? 'dashed' : 'solid',
    borderColor: followed ? 'secondary.main' : leading ? 'primary.main' : 'divider',
    bgcolor: 'background.paper',
    transition: 'border-color 300ms ease, box-shadow 300ms ease',
    minWidth: 0,
  }
}

/** A paddle card: seat number, name, what is left to spend, what it has won, and its last word. */
function SeatCard({ entry, paddle, startBudget, leading, followed, call, waiting, sitOut, price, onFollow, onInspect }: SeatProps) {
  const budget = entry.budget ?? startBudget
  return (
    <Stack
      component="li"
      aria-label={seatLabel(entry.name, leading, sitOut)}
      spacing={2}
      sx={{
        ...seatFrame(leading, followed, sitOut),
        p: { xs: 2, sm: 2.5 },
        borderRadius: 3,
        boxShadow: (t) => (leading ? `inset 0 3px 0 ${t.palette.primary.main}` : 'none'),
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
        <Paddle number={paddle} leading={leading} size="2.75rem" />
        {onFollow && <FollowButton name={entry.name} followed={followed} onFollow={onFollow} />}
      </Stack>

      <Stack spacing={0.75} sx={{ minWidth: 0 }}>
        <Typography variant="h5" component="h3" sx={{ ...displayType, fontSize: '1.875rem', overflowWrap: 'anywhere' }}>
          {entry.name}
        </Typography>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="overline" data-figure sx={{ color: leading ? 'primary.main' : 'text.secondary' }}>
            {statusLabel(entry, leading)}
          </Typography>
          {sitOut && <SitOutTag reason={sitOut} budget={budget} price={price} />}
        </Stack>
      </Stack>

      <Budget budget={budget} startBudget={startBudget} size="2.25rem" />
      <Haul items={entry.items} />

      <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1.75, mt: 'auto !important' }}>
        <LastCall name={entry.name} call={call} waiting={waiting && !sitOut} lines={3} onInspect={onInspect} />
      </Box>
    </Stack>
  )
}

/** The same seat on one line, for a big room where cards would scroll for ever. */
function SeatRow({ entry, paddle, startBudget, leading, followed, call, waiting, sitOut, price, onFollow, onInspect }: SeatProps) {
  const budget = entry.budget ?? startBudget
  return (
    <Box
      component="li"
      aria-label={seatLabel(entry.name, leading, sitOut)}
      sx={{
        ...seatFrame(leading, followed, sitOut),
        borderRadius: 2,
        borderLeft: 3,
        borderLeftColor: leading ? 'primary.main' : followed ? 'secondary.main' : 'divider',
        display: 'grid',
        gridTemplateColumns: { xs: 'auto 1fr auto', md: '48px minmax(140px, 1fr) minmax(170px, 0.8fr) minmax(200px, 1.6fr) auto' },
        alignItems: 'center',
        columnGap: 2,
        rowGap: 1.5,
        px: { xs: 2, sm: 2.5 },
        py: 1.5,
      }}
    >
      <Paddle number={paddle} leading={leading} size="2rem" />
      <Stack sx={{ minWidth: 0 }}>
        <Typography variant="h5" component="h3" sx={{ overflowWrap: 'anywhere' }}>
          {entry.name}
        </Typography>
        <Typography variant="overline" data-figure sx={{ color: leading ? 'primary.main' : 'text.secondary' }}>
          {statusLabel(entry, leading)}
          {` · ${pluralize(entry.items.length, 'item')}`}
        </Typography>
        {sitOut && (
          <Box>
            <SitOutTag reason={sitOut} budget={budget} price={price} />
          </Box>
        )}
      </Stack>
      <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, order: { xs: 3, md: 0 } }}>
        <Budget budget={budget} startBudget={startBudget} size="1.5rem" />
      </Box>
      <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, order: { xs: 4, md: 0 }, minWidth: 0 }}>
        <LastCall name={entry.name} call={call} waiting={waiting && !sitOut} lines={1} onInspect={onInspect} />
      </Box>
      <Box sx={{ justifySelf: 'end' }}>{onFollow && <FollowButton name={entry.name} followed={followed} onFollow={onFollow} />}</Box>
    </Box>
  )
}

type SeatView = 'cards' | 'rows'

const ORDERS: { value: SeatOrder; label: string }[] = [
  { value: 'seat', label: 'Seat' },
  { value: 'budget', label: 'Budget left' },
  { value: 'haul', label: 'Haul' },
]

const VIEWS = ['cards', 'rows'] as const

interface Props {
  roster: RosterEntry[]
  startBudget: number
  calls: Map<string, SessionBid>
  leaderRef: string | null
  /**
   * The price of the round being played, when one is: seats the engine will not
   * ask in it get a tag saying so. Leave it out for a closed lot or a paused game.
   */
  price?: number | null
  followedRef?: string | null
  waiting?: boolean
  /** A line under the heading on what the seats show and what can be done with them. */
  note?: ReactNode
  onFollow?: (playerRef: string) => void
  onInspect?: (call: SessionBid) => void
}

/** The bidders in the room, each with their budget, their haul and their last word. */
export function AgentSeats({
  roster,
  startBudget,
  calls,
  leaderRef,
  price = null,
  followedRef = null,
  waiting = false,
  note,
  onFollow,
  onInspect,
}: Props) {
  const headingId = useId()
  const [order, setOrder] = useState<SeatOrder>('seat')
  const [view, setView] = useStoredState<SeatView>('promptauction:seat-view', 'cards', VIEWS)
  const Seat = view === 'cards' ? SeatCard : SeatRow

  return (
    <Stack component="section" aria-labelledby={headingId} spacing={2}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { md: 'flex-end' }, gap: 2 }}
      >
        <Stack spacing={1} sx={{ minWidth: 0 }}>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1.5, flexWrap: 'wrap' }}>
            <Typography id={headingId} variant="h3" component="h2">
              In the room
            </Typography>
            <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
              {pluralize(roster.length, 'agent')}
            </Typography>
          </Stack>
          {note && (
            <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: '72ch' }}>
              {note}
            </Typography>
          )}
        </Stack>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', flexShrink: 0 }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={order}
            onChange={(_, next: SeatOrder | null) => next && setOrder(next)}
            aria-label="Order agents by"
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none', px: 1.5 } }}
          >
            {ORDERS.map((o) => (
              <ToggleButton key={o.value} value={o.value}>
                {o.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={view}
            onChange={(_, next: SeatView | null) => next && setView(next)}
            aria-label="Show agents as"
          >
            <ToggleButton value="cards" aria-label="Cards">
              <ViewModuleOutlinedIcon fontSize="small" />
            </ToggleButton>
            <ToggleButton value="rows" aria-label="Rows">
              <ViewAgendaOutlinedIcon fontSize="small" />
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Stack>

      <Box
        component="ul"
        aria-label="Agents"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'grid',
          gap: view === 'cards' ? { xs: 2, sm: 2.5 } : 1,
          gridTemplateColumns: view === 'cards' ? 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))' : '1fr',
        }}
      >
        {orderSeats(roster, order, startBudget).map(({ entry, paddle }) => (
          <Seat
            key={entry.player_ref}
            entry={entry}
            paddle={paddle}
            startBudget={startBudget}
            leading={entry.player_ref === leaderRef}
            followed={entry.player_ref === followedRef}
            call={calls.get(entry.player_ref) ?? calls.get(entry.name)}
            waiting={waiting}
            sitOut={price === null ? null : sitsOut(entry, leaderRef, price, startBudget)}
            price={price ?? 0}
            onFollow={onFollow ? () => onFollow(entry.player_ref) : undefined}
            onInspect={onInspect}
          />
        ))}
      </Box>
    </Stack>
  )
}
