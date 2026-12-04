import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Card, Grid, Skeleton, Stack, Typography } from '@mui/material'

import { AgentDiary } from './AgentDiary'
import { AgentInspector } from './AgentInspector'
import { AgentSeats } from './AgentSeats'
import { LotBoard } from './LotBoard'
import { LotStrip } from './LotStrip'
import { ReplayStage } from './ReplayStage'
import { RoomTranscript } from './RoomTranscript'
import { Rostrum } from './Rostrum'
import { SessionStandings } from '../SessionStandings'
import { isVoidTry, latestCalls, voidTries } from '../../liveGame'
import { agentDiary, bidsOfLot, callsUpTo, rosterBefore, roundStates } from '../../replay'
import type { GameSession, SessionBid } from '../../types'

/** Where arrow keys and Space already mean something, the page leaves them alone. */
const OWNS_ARROWS = 'input, textarea, select, [contenteditable="true"], [role="slider"], [role="listbox"], [role="menu"], [role="radiogroup"], [role="tablist"], [role="dialog"]'
const OWNS_SPACE = 'button, a, [role="button"], [role="switch"], [role="checkbox"]'

/** How long each replayed round stays on screen, and how long a closed lot holds before the next. */
const ROUND_MS = 1300
const LOT_HOLD_MS = 2400

/** The shape of the room while the sessions load, so the page does not jump or claim there is nothing to watch. */
export function RoomSkeleton() {
  return (
    <Stack spacing={3} aria-busy="true" aria-label="Loading the auction">
      <Card sx={{ p: 2.5 }}>
        <Stack direction="row" sx={{ gap: '6px', overflow: 'hidden' }}>
          {Array.from({ length: 14 }, (_, i) => (
            <Skeleton key={i} variant="rounded" width={56} height={92} sx={{ flexShrink: 0 }} />
          ))}
        </Stack>
      </Card>
      <Card sx={{ px: { xs: 2, sm: 4 }, py: { xs: 2.5, sm: 3.5 } }}>
        <Skeleton width={140} />
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-end', mt: 3, gap: 4 }}>
          <Skeleton variant="text" sx={{ fontSize: '4rem', width: '55%' }} />
          <Skeleton variant="text" sx={{ fontSize: '4rem', width: 120 }} />
        </Stack>
      </Card>
    </Stack>
  )
}

const ADMIN_HINT = 'Check that the backend is running, then try again.'

export function RoomUnreachable({
  message,
  retrying,
  onRetry,
  hint = ADMIN_HINT,
}: {
  message: string
  retrying: boolean
  onRetry: () => void
  hint?: string
}) {
  return (
    <Card sx={{ px: { xs: 2, sm: 4 }, py: { xs: 4, sm: 6 } }}>
      <Stack spacing={2} sx={{ alignItems: 'flex-start', maxWidth: 560 }}>
        <Typography variant="h4" component="h2">
          Can't load the auction
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          {message} {hint}
        </Typography>
        <Button variant="outlined" onClick={onRetry} disabled={retrying}>
          {retrying ? 'Retrying…' : 'Try again'}
        </Button>
      </Stack>
    </Card>
  )
}

/** Over the last known state of the room when a refresh fails. */
export function LostContact() {
  return (
    <Alert severity="warning">
      Lost contact with the server, so this view may be out of date. It keeps retrying on its own.
    </Alert>
  )
}

interface ArenaProps {
  session: GameSession
  /** Every call of the game, tries that got no reply included. */
  bids: SessionBid[]
  lotParam: string | null
  agentParam: string | null
  setParam: (key: 'lot' | 'agent', value: string | null) => void
}

export function Arena({ session, bids: allBids, lotParam, agentParam, setParam, showPrompts }: ArenaProps & { showPrompts: boolean }) {
  // Tries that got no reply settle nothing; only the transcript notes them.
  const bids = allBids.filter((b) => !isVoidTry(b))
  const stageRef = useRef<HTMLDivElement | null>(null)
  const liveNumber = session.status !== 'completed' ? (session.auction?.lot_number ?? null) : null
  const reachable = (n: number) =>
    session.lots.some((lot) => lot.number === n && (lot.status !== 'pending' || n === liveNumber))

  const requested = Number(lotParam)
  const viewNumber = reachable(requested) ? requested : (liveNumber ?? 1)
  const lot = session.lots.find((l) => l.number === viewNumber) ?? session.lots[0]
  const isLiveView = liveNumber !== null && viewNumber === liveNumber

  const lotBids = bidsOfLot(bids, viewNumber)
  const lotTries = voidTries(bidsOfLot(allBids, viewNumber))
  const states = roundStates(lotBids)
  const key = `${session.id}:${viewNumber}`
  const [scrub, setScrub] = useState<{ key: string; round: number } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [inspected, setInspected] = useState<SessionBid | null>(null)
  const round = scrub?.key === key ? Math.min(scrub.round, states.length) : states.length

  const followed = session.roster.find((entry) => entry.player_ref === agentParam) ?? null
  const toggleFollow = (ref: string) => setParam('agent', ref === followed?.player_ref ? null : ref)

  const nextClosedLot = (n: number) =>
    session.lots.find((l) => l.number > n && l.status !== 'pending' && l.number !== liveNumber)?.number ?? null

  useEffect(() => {
    if (!playing || isLiveView) return
    const atEnd = round >= states.length
    const timer = setTimeout(
      () => {
        if (!atEnd) {
          setScrub({ key, round: round + 1 })
          return
        }
        const next = nextClosedLot(viewNumber)
        if (next === null) {
          setPlaying(false)
          return
        }
        setScrub({ key: `${session.id}:${next}`, round: 1 })
        setParam('lot', String(next))
      },
      atEnd ? LOT_HOLD_MS : ROUND_MS,
    )
    return () => clearTimeout(timer)
  })

  const selectLot = (n: number) => {
    setPlaying(false)
    setParam('lot', String(n))
  }

  const watchLot = (n: number) => {
    selectLot(n)
    stageRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const inspect = (call: SessionBid) => {
    setPlaying(false)
    setInspected(call)
  }

  const navigateInspector = (call: SessionBid) => {
    setInspected(call)
    if (call.lot_number !== viewNumber) setParam('lot', String(call.lot_number))
  }

  const togglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (round >= states.length) setScrub({ key, round: 1 })
    setPlaying(true)
  }

  const lastReachable = Math.max(...session.lots.filter((l) => reachable(l.number)).map((l) => l.number), 1)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (inspected !== null) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest(OWNS_ARROWS)) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const next = Math.min(lastReachable, Math.max(1, viewNumber + (event.key === 'ArrowRight' ? 1 : -1)))
        event.preventDefault()
        if (next !== viewNumber) selectLot(next)
      } else if (event.key === ' ' && !isLiveView && states.length > 0 && !target?.closest(OWNS_SPACE)) {
        event.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const replayLeader = states[round - 1]?.leaderRef ?? null
  const seats = isLiveView
    ? { roster: session.roster, calls: latestCalls(lotBids), leaderRef: session.auction?.leader_ref ?? null }
    : { roster: rosterBefore(session, viewNumber), calls: callsUpTo(lotBids, round), leaderRef: replayLeader }
  const transcriptBids = isLiveView ? lotBids : lotBids.filter((b) => b.round <= round)
  // Only a running game is asking anyone; a paused one has no round under way to sit out.
  const asking = isLiveView && session.status === 'running'
  const transcriptTries = isLiveView ? lotTries : new Map([...lotTries].filter(([r]) => r <= round))

  return (
    <>
      <Card sx={{ px: { xs: 2, sm: 2.5 }, pt: 2, pb: 1 }}>
        <LotStrip
          lots={session.lots}
          selected={viewNumber}
          liveNumber={liveNumber}
          livePrice={session.auction?.highest_bid ?? 0}
          followedRef={followed?.player_ref ?? null}
          onSelect={selectLot}
          onLive={liveNumber !== null ? () => selectLot(liveNumber) : undefined}
          keyHint={isLiveView ? '← → to change lots' : '← → to change lots, Space to play'}
        />
      </Card>

      <Box ref={stageRef} sx={{ scrollMarginTop: 80 }}>
        {isLiveView ? (
          <Rostrum session={session} lot={lot} bids={lotBids} />
        ) : (
          <ReplayStage
            lot={lot}
            lotsCount={session.lots.length}
            states={states}
            round={round}
            playing={playing}
            onRound={(r) => {
              setPlaying(false)
              setScrub({ key, round: r })
            }}
            onTogglePlay={togglePlay}
          />
        )}
      </Box>

      <AgentSeats
        note={
          isLiveView
            ? 'Agents now. Follow one to see everything it answered, or tap Why? to see what it was looking at.'
            : `Agents as they stood when lot ${viewNumber} came up. Follow one to see everything it answered, or tap Why? to see what it was looking at.`
        }
        roster={seats.roster}
        startBudget={session.settings.budget}
        calls={seats.calls}
        leaderRef={seats.leaderRef}
        price={asking && session.auction ? session.auction.highest_bid : null}
        followedRef={followed?.player_ref ?? null}
        waiting={asking}
        onFollow={toggleFollow}
        onInspect={inspect}
      />

      {followed && (
        <AgentDiary
          name={followed.name}
          entries={agentDiary(session, bids, followed)}
          selectedLot={viewNumber}
          onWatch={watchLot}
          onInspect={inspect}
        />
      )}

      <Grid container spacing={{ xs: 2, sm: 3 }} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <RoomTranscript
            lotNumber={viewNumber}
            bids={transcriptBids}
            voidTries={transcriptTries}
            maxRounds={session.settings.max_rounds}
            followedKey={followed?.player_ref ?? null}
            onInspect={inspect}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={{ xs: 2, sm: 3 }}>
            <SessionStandings
              session={session}
              followedRef={followed?.player_ref ?? null}
              onFollow={toggleFollow}
            />
            <LotBoard lots={session.lots} currentNumber={liveNumber} selectedNumber={viewNumber} onSelect={selectLot} />
          </Stack>
        </Grid>
      </Grid>

      <AgentInspector
        session={session}
        bids={bids}
        call={inspected}
        onClose={() => setInspected(null)}
        onNavigate={navigateInspector}
        showPrompt={showPrompts}
      />
    </>
  )
}
