import { describe, expect, it } from 'vitest'

import {
  currentLot,
  describeCall,
  formatSeconds,
  groupRounds,
  isVoidTry,
  latestCalls,
  pickSession,
  watchableSessions,
  orderSeats,
  sitOutOf,
  sitOutReason,
  sitOutSentence,
  sitsOut,
  summarizeLots,
  voidNote,
  voidTries,
  whyLabel,
} from './liveGame'
import { bid, liveSession, lot } from './test/liveFixtures'

describe('watchableSessions / pickSession', () => {
  const running = liveSession({ id: 'run' })
  const paused = liveSession({ id: 'pause', status: 'paused' })
  const oldDone = liveSession({ id: 'old', status: 'completed', started_at: '2026-11-01T10:00:00' })
  const newDone = liveSession({ id: 'new', status: 'completed', started_at: '2026-11-19T10:00:00' })
  const pending = liveSession({ id: 'pend', status: 'pending', lots: [] })

  it('drops sessions without lots and puts running first, then the latest finished', () => {
    expect(watchableSessions([pending, oldDone, newDone, paused, running]).map((s) => s.id)).toEqual([
      'run',
      'pause',
      'new',
      'old',
    ])
  })

  it('treats a missing start time as oldest', () => {
    const undated = liveSession({ id: 'undated', status: 'completed', started_at: null })
    expect(watchableSessions([undated, newDone]).map((s) => s.id)).toEqual(['new', 'undated'])
  })

  it('honours the requested session and falls back to the best one', () => {
    expect(pickSession([running, newDone], 'new')?.id).toBe('new')
    expect(pickSession([running, newDone], 'missing')?.id).toBe('run')
    expect(pickSession([pending], null)).toBeNull()
  })
})

describe('currentLot', () => {
  it('is the lot under the hammer, or the last lot once the auction ends', () => {
    expect(currentLot(liveSession())?.number).toBe(2)
    expect(currentLot(liveSession({ auction: null }))?.number).toBe(3)
    expect(currentLot(liveSession({ auction: null, lots: [] }))).toBeNull()
  })
})

describe('groupRounds / latestCalls', () => {
  const bids = [
    bid({ round: 1, player_id: 'Aurelia', response_ms: 900 }),
    bid({ round: 1, player_id: 'Kestrel', player_ref: 'p2', response_ms: 300 }),
    bid({ round: 2, player_id: 'Kestrel', player_ref: 'p2', response_ms: null, outcome: 'no_answer', bid: null }),
    bid({ round: 2, player_id: 'Aurelia', response_ms: 500 }),
  ]

  it('lists the newest round first, answers in arrival order', () => {
    const rounds = groupRounds(bids)
    expect(rounds.map((r) => r.round)).toEqual([2, 1])
    expect(rounds[0].calls.map((c) => c.player_id)).toEqual(['Aurelia', 'Kestrel'])
    expect(rounds[1].calls.map((c) => c.player_id)).toEqual(['Kestrel', 'Aurelia'])
  })

  it('gives a round known only from tries with no reply its place, and counts the tries', () => {
    const rounds = groupRounds(bids, new Map([[3, 2], [2, 1]]))
    expect(rounds.map((r) => [r.round, r.calls.length, r.voidTries])).toEqual([
      [3, 0, 2],
      [2, 2, 1],
      [1, 2, 0],
    ])
  })

  it("keeps each agent's latest call, keyed by player ref or name", () => {
    const latest = latestCalls([...bids, bid({ round: 1, player_ref: null, player_id: 'Ghost' })])
    expect(latest.get('p1')?.round).toBe(2)
    expect(latest.get('p2')?.outcome).toBe('no_answer')
    expect(latest.get('Ghost')?.round).toBe(1)
  })
})

describe('void tries', () => {
  it('tells a try with no reply from a call that counted', () => {
    expect(isVoidTry(bid({ void: true }))).toBe(true)
    expect(isVoidTry(bid({ void: false }))).toBe(false)
    expect(isVoidTry(bid())).toBe(false)
  })

  it('counts the tries of each round, one call per agent per try', () => {
    const tries = voidTries([
      bid({ round: 2, player_ref: 'p1', void: true }),
      bid({ round: 2, player_ref: 'p2', void: true }),
      bid({ round: 2, player_ref: 'p2', void: true }),
      bid({ round: 2, player_ref: 'p2', outcome: 'pass' }),
      bid({ round: 3, player_ref: null, player_id: 'Ghost', void: true }),
    ])
    expect([...tries]).toEqual([
      [2, 2],
      [3, 1],
    ])
    expect(voidTries([bid()]).size).toBe(0)
  })

  it('says whether the round was asked again', () => {
    expect(voidNote(1, true)).toBe('Asked again after a try with no reply.')
    expect(voidNote(2, true)).toBe('Asked again after 2 tries with no reply.')
    expect(voidNote(1, false)).toBe('No reply from anyone asked yet, after one try.')
    expect(voidNote(3, false)).toBe('No reply from anyone asked yet, after 3 tries.')
  })
})

describe('describeCall', () => {
  it.each([
    [{ won: true }, 'Bids 10', 'Wins the lot', 'won'],
    [{ outcome: 'leading' }, 'Bids 10', 'Takes the lead', 'lead'],
    [{ outcome: 'outbid' }, 'Bids 10', 'Outbid', 'plain'],
    [{ outcome: 'pass', bid: 0 }, 'Passes', null, 'muted'],
    [{ outcome: 'not_higher' }, 'Bids 10', 'Too low', 'rejected'],
    [{ outcome: 'over_budget' }, 'Bids 10', 'Over budget', 'rejected'],
    [{ outcome: 'no_answer', bid: null }, 'No answer', null, 'muted'],
    [{ outcome: 'skipped_leading', bid: null }, 'Sits out', 'Was leading', 'idle'],
    [{ outcome: 'skipped_budget', bid: null }, 'Sits out', 'Can’t top the price', 'idle'],
  ])('%o reads as %s', (overrides, text, tag, tone) => {
    expect(describeCall(bid(overrides))).toEqual({ text, tag, tone })
  })

  it('shows a missing amount as zero', () => {
    expect(describeCall(bid({ outcome: 'outbid', bid: null })).text).toBe('Bids 0')
  })
})

describe('sit-outs', () => {
  it('reads why a call was not made from its outcome', () => {
    expect(sitOutOf(bid({ outcome: 'skipped_leading' }))).toBe('leading')
    expect(sitOutOf(bid({ outcome: 'skipped_budget' }))).toBe('budget')
    expect(sitOutOf(bid({ outcome: 'pass' }))).toBeNull()
    expect(sitOutOf(bid({ outcome: null }))).toBeNull()
  })

  it('reads only the two sit-out outcomes, never a name every object has', () => {
    for (const outcome of ['constructor', 'toString', '__proto__']) {
      expect(sitOutOf(bid({ outcome }))).toBeNull()
    }
    expect(sitOutOf(bid({ outcome: 'skipped_leading' }))).toBe('leading')
    expect(sitOutOf(bid({ outcome: 'skipped_budget' }))).toBe('budget')
  })

  it('skips the leader whatever its budget, and any budget that cannot top the price', () => {
    expect(sitsOut({ player_ref: 'p1', budget: 900 }, 'p1', 120, 1000)).toBe('leading')
    expect(sitsOut({ player_ref: 'p2', budget: 120 }, 'p1', 120, 1000)).toBe('budget')
    expect(sitsOut({ player_ref: 'p2', budget: 119 }, 'p1', 120, 1000)).toBe('budget')
    expect(sitsOut({ player_ref: 'p2', budget: 121 }, 'p1', 120, 1000)).toBeNull()
  })

  it('asks everyone with points before the first bid, using the starting budget when none is recorded', () => {
    expect(sitsOut({ player_ref: 'p1', budget: 0 }, null, 0, 1000)).toBe('budget')
    expect(sitsOut({ player_ref: 'p1', budget: null }, null, 0, 1000)).toBeNull()
    expect(sitsOut({ player_ref: 'p1', budget: null }, null, 1000, 1000)).toBe('budget')
  })

  it('says why in a few words', () => {
    expect(sitOutReason('leading', 500, 120)).toBe('holds the lead')
    expect(sitOutReason('budget', 80, 120)).toBe('can’t top 120')
    expect(sitOutReason('budget', 0, 0)).toBe('no points left')
  })

  it('says the reason as a whole sentence for a tooltip', () => {
    expect(sitOutSentence('leading', 500, 120)).toBe('Not asked this round: it holds the lead.')
    expect(sitOutSentence('budget', 80, 120)).toBe('Not asked this round: its budget of 80 can’t top 120.')
    expect(sitOutSentence('budget', 0, 0)).toBe('Not asked this round: it has no points left.')
  })

  it('names a control after the answer it explains, or the round sat out', () => {
    expect(whyLabel('Aurelia', bid({ round: 2, outcome: 'pass' }))).toBe('Why Aurelia answered this way')
    expect(whyLabel('Aurelia', bid({ round: 2, outcome: 'leading' }), true)).toBe('Why Aurelia answered this way in round 2')
    expect(whyLabel('Aurelia', bid({ round: 2, outcome: 'skipped_leading' }))).toBe('Why Aurelia sat round 2 out')
    expect(whyLabel('Aurelia', bid({ round: 3, outcome: 'skipped_budget' }), true)).toBe('Why Aurelia sat round 3 out')
  })
})

describe('formatSeconds', () => {
  it('formats milliseconds as seconds', () => {
    expect(formatSeconds(7374)).toBe('7.4 s')
    expect(formatSeconds(null)).toBeNull()
  })
})

describe('orderSeats', () => {
  const roster = liveSession().roster
  const names = (order: 'seat' | 'budget' | 'haul') => orderSeats(roster, order, 1000).map((s) => `${s.paddle} ${s.entry.name}`)

  it('keeps seat order, numbering paddles from one', () => {
    expect(names('seat')).toEqual(['1 Aurelia', '2 Kestrel'])
  })

  it('puts the most budget left first, falling back to the start budget', () => {
    expect(names('budget')).toEqual(['2 Kestrel', '1 Aurelia'])
    const unknown = [{ ...roster[0], budget: null }, roster[1]]
    expect(orderSeats(unknown, 'budget', 1000).map((s) => s.paddle)).toEqual([1, 2])
  })

  it('puts the best haul of required items first', () => {
    expect(names('haul')).toEqual(['1 Aurelia', '2 Kestrel'])
    const tied = [roster[1], { ...roster[1], player_ref: 'p3', name: 'Magpie' }]
    expect(orderSeats(tied, 'haul', 1000).map((s) => s.entry.name)).toEqual(['Kestrel', 'Magpie'])
  })
})

describe('summarizeLots', () => {
  it('counts sold, unsold and remaining lots, and what the sales cost', () => {
    const lots = [
      lot({ number: 1, status: 'sold', price: 40 }),
      lot({ number: 2, status: 'sold', price: 25 }),
      lot({ number: 3, status: 'unsold' }),
      lot({ number: 4 }),
    ]
    expect(summarizeLots(lots)).toEqual({ sold: 2, unsold: 1, toGo: 1, spent: 65, average: 33 })
  })

  it('has no average before the first sale', () => {
    expect(summarizeLots([lot()]).average).toBeNull()
  })
})
