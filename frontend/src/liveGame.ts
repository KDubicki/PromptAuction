import type { GameSession, GameStatus, Lot, RosterEntry, SessionBid } from './types'

const WATCH_ORDER: Record<GameStatus, number> = { running: 0, paused: 1, completed: 2, pending: 3 }

/** Sessions that have an auction to show: started at least once, with lots. */
export function watchableSessions(sessions: GameSession[]): GameSession[] {
  return sessions
    .filter((s) => s.lots.length > 0)
    .sort((a, b) => {
      const byStatus = WATCH_ORDER[a.status] - WATCH_ORDER[b.status]
      if (byStatus !== 0) return byStatus
      return (b.started_at ?? '').localeCompare(a.started_at ?? '')
    })
}

/** The session the page shows: the one asked for, else a running one, else the latest. */
export function pickSession(sessions: GameSession[], preferredId: string | null): GameSession | null {
  const watchable = watchableSessions(sessions)
  return watchable.find((s) => s.id === preferredId) ?? watchable[0] ?? null
}

/** The lot on the block, or the last lot once the auction is over. */
export function currentLot(session: GameSession): Lot | null {
  const number = session.auction?.lot_number ?? session.lots.length
  return session.lots.find((lot) => lot.number === number) ?? null
}

export interface RoundCalls {
  round: number
  calls: SessionBid[]
  /** Tries of the round that got no reply from anyone asked, so it was asked again. */
  voidTries: number
}

/**
 * Newest round first; within a round, calls in the order the answers arrived.
 * A round known only from tries with no reply still gets its place.
 */
export function groupRounds(bids: SessionBid[], tries: ReadonlyMap<number, number> = new Map()): RoundCalls[] {
  const byRound = new Map<number, SessionBid[]>([...tries.keys()].map((round) => [round, []]))
  for (const bid of bids) {
    const calls = byRound.get(bid.round) ?? []
    calls.push(bid)
    byRound.set(bid.round, calls)
  }
  return [...byRound.entries()]
    .sort(([a], [b]) => b - a)
    .map(([round, calls]) => ({
      round,
      calls: [...calls].sort((a, b) => (a.response_ms ?? Infinity) - (b.response_ms ?? Infinity)),
      voidTries: tries.get(round) ?? 0,
    }))
}

export function playerKey(bid: Pick<SessionBid, 'player_ref' | 'player_id'>): string {
  return bid.player_ref ?? bid.player_id
}

/**
 * A call from a try that got no reply from anyone asked. Such a try settles
 * nothing and the round is asked again, so it is not the agent's call for the
 * round.
 */
export function isVoidTry(bid: Pick<SessionBid, 'void'>): boolean {
  return bid.void === true
}

/** For each round, how many tries got no reply from anyone asked. */
export function voidTries(bids: SessionBid[]): Map<number, number> {
  const perAgent = new Map<number, Map<string, number>>()
  for (const bid of bids) {
    if (!isVoidTry(bid)) continue
    const agents = perAgent.get(bid.round) ?? new Map<string, number>()
    const key = playerKey(bid)
    agents.set(key, (agents.get(key) ?? 0) + 1)
    perAgent.set(bid.round, agents)
  }
  return new Map([...perAgent].map(([round, agents]) => [round, Math.max(...agents.values())]))
}

/** The transcript's note on a round that got no reply: asked again since, or still waiting. */
export function voidNote(tries: number, playedAgain: boolean): string {
  if (playedAgain) return `Asked again after ${tries === 1 ? 'a try' : `${tries} tries`} with no reply.`
  return `No reply from anyone asked yet, after ${tries === 1 ? 'one try' : `${tries} tries`}.`
}

/** Each agent's most recent call on the lot. */
export function latestCalls(bids: SessionBid[]): Map<string, SessionBid> {
  const latest = new Map<string, SessionBid>()
  for (const bid of bids) {
    const key = playerKey(bid)
    const seen = latest.get(key)
    if (!seen || bid.round >= seen.round) latest.set(key, bid)
  }
  return latest
}

export type CallTone = 'won' | 'lead' | 'plain' | 'muted' | 'rejected' | 'idle'

export const TONE_COLOR: Record<CallTone, string> = {
  won: 'primary.main',
  lead: 'primary.main',
  plain: 'text.primary',
  muted: 'text.secondary',
  rejected: 'error.main',
  idle: 'text.secondary',
}

/** Why the engine did not ask an agent: it held the lead, or its budget could not top the price. */
export type SitOut = 'leading' | 'budget'

const SKIPPED = new Map<string, SitOut>([
  ['skipped_leading', 'leading'],
  ['skipped_budget', 'budget'],
])

/** Why an agent was not asked in the round of this call, or null when it was asked. */
export function sitOutOf(bid: Pick<SessionBid, 'outcome'>): SitOut | null {
  return SKIPPED.get(bid.outcome ?? '') ?? null
}

/** Whether the agent of this call sat its round out instead of being asked. */
export function isSitOut(bid: Pick<SessionBid, 'outcome'>): boolean {
  return sitOutOf(bid) !== null
}

/**
 * Whether the engine skips an agent in the round being played, by its own rule:
 * the leader is never asked to outbid itself, and a budget no higher than the
 * price cannot make a bid that counts.
 */
export function sitsOut(
  entry: Pick<RosterEntry, 'player_ref' | 'budget'>,
  leaderRef: string | null,
  price: number,
  startBudget: number,
): SitOut | null {
  if (leaderRef !== null && entry.player_ref === leaderRef) return 'leading'
  if ((entry.budget ?? startBudget) <= price) return 'budget'
  return null
}

/** A dashed outline marks a call that was never made: the agent sat the round out. */
export const SIT_OUT_OUTLINE = {
  px: 0.75,
  border: 1,
  borderStyle: 'dashed',
  borderColor: 'text.disabled',
  borderRadius: 1,
  whiteSpace: 'nowrap',
} as const

/** The outline a call's tag wears: the sit-out outline for an idle call, none otherwise. */
export function tagOutline(tone: CallTone): Partial<typeof SIT_OUT_OUTLINE> {
  return tone === 'idle' ? SIT_OUT_OUTLINE : {}
}

/** The short reason an agent sits a round out, as a seat or a status line says it. */
export function sitOutReason(reason: SitOut, budget: number, price: number): string {
  if (reason === 'leading') return 'holds the lead'
  return budget === 0 ? 'no points left' : `can’t top ${price}`
}

/** The same reason as a sentence, for a tooltip. */
export function sitOutSentence(reason: SitOut, budget: number, price: number): string {
  if (reason === 'leading') return 'Not asked this round: it holds the lead.'
  if (budget === 0) return 'Not asked this round: it has no points left.'
  return `Not asked this round: its budget of ${budget} can’t top ${price}.`
}

/**
 * The spoken name of a control that opens a call. A sit-out sent nothing to the
 * model, so it names the round sat out instead of an answer. `inRound` names the
 * round of an answer too, for a list that holds several rounds.
 */
export function whyLabel(name: string, bid: Pick<SessionBid, 'outcome' | 'round'>, inRound = false): string {
  if (isSitOut(bid)) return `Why ${name} sat round ${bid.round} out`
  return inRound ? `Why ${name} answered this way in round ${bid.round}` : `Why ${name} answered this way`
}

export interface CallSummary {
  text: string
  tag: string | null
  tone: CallTone
}

/** What an agent did in one round, in the room's words. */
export function describeCall(bid: SessionBid): CallSummary {
  const amount = `Bids ${bid.bid ?? 0}`
  if (bid.won) return { text: amount, tag: 'Wins the lot', tone: 'won' }
  switch (bid.outcome) {
    case 'leading':
      return { text: amount, tag: 'Takes the lead', tone: 'lead' }
    case 'outbid':
      return { text: amount, tag: 'Outbid', tone: 'plain' }
    case 'pass':
      return { text: 'Passes', tag: null, tone: 'muted' }
    case 'not_higher':
      return { text: amount, tag: 'Too low', tone: 'rejected' }
    case 'over_budget':
      return { text: amount, tag: 'Over budget', tone: 'rejected' }
    case 'skipped_leading':
      return { text: 'Sits out', tag: 'Was leading', tone: 'idle' }
    case 'skipped_budget':
      return { text: 'Sits out', tag: 'Can’t top the price', tone: 'idle' }
    default:
      return { text: 'No answer', tag: null, tone: 'muted' }
  }
}

export function formatSeconds(ms: number | null): string | null {
  return ms === null ? null : `${(ms / 1000).toFixed(1)} s`
}

export type SeatOrder = 'seat' | 'budget' | 'haul'

export interface Seated {
  entry: RosterEntry
  paddle: number
}

/** Seats in the order asked for. Ties keep seat order, so the room never shuffles for nothing. */
export function orderSeats(roster: RosterEntry[], order: SeatOrder, startBudget: number): Seated[] {
  const seats = roster.map((entry, index) => ({ entry, paddle: index + 1 }))
  if (order === 'seat') return seats
  const budget = (s: Seated) => s.entry.budget ?? startBudget
  const required = (s: Seated) => s.entry.items.filter((item) => item.required).length
  const quality = (s: Seated) => s.entry.items.reduce((sum, item) => sum + (item.required ? item.quality : 0), 0)
  return [...seats].sort((a, b) =>
    order === 'budget'
      ? budget(b) - budget(a) || a.paddle - b.paddle
      : required(b) - required(a) || quality(b) - quality(a) || a.paddle - b.paddle,
  )
}


export interface LotRun {
  sold: number
  unsold: number
  /** Lots not yet settled, the one on the block included. */
  toGo: number
  spent: number
  /** Average hammer price of the sold lots, rounded; null before the first sale. */
  average: number | null
}

/** The session's run of lots in a few numbers: how many went which way, and what they cost. */
export function summarizeLots(lots: Lot[]): LotRun {
  const sold = lots.filter((lot) => lot.status === 'sold')
  const spent = sold.reduce((sum, lot) => sum + (lot.price ?? 0), 0)
  return {
    sold: sold.length,
    unsold: lots.filter((lot) => lot.status === 'unsold').length,
    toGo: lots.filter((lot) => lot.status === 'pending').length,
    spent,
    average: sold.length > 0 ? Math.round(spent / sold.length) : null,
  }
}

export const STATUS_LABEL: Record<GameStatus, string> = {
  running: 'Live',
  paused: 'Paused',
  completed: 'Finished',
  pending: 'Not started',
}

/** What the browser tab says: the lot on the block while live, else which game is on screen. */
export function tabTitle(session: GameSession | null): string {
  if (!session) return 'Live game'
  if (session.status === 'running' && session.auction) {
    const lot = session.lots.find((l) => l.number === session.auction?.lot_number)
    return `Live: lot ${session.auction.lot_number}${lot ? `, ${lot.item}` : ''}`
  }
  if (session.status === 'completed') return `Replay: ${session.name}`
  return `${STATUS_LABEL[session.status]}: ${session.name}`
}
