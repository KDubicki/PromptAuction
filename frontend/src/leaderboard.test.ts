import { describe, expect, it } from 'vitest'

import { buildLeaderboard } from './leaderboard'
import { liveSession } from './test/liveFixtures'
import type { Standing } from './types'

function standing(rank: number, player_ref: string, name: string): Standing {
  return { rank, player_ref, name, unique_required: 0, quality: 0, budget: 0 }
}

describe('buildLeaderboard', () => {
  it('ranks agents by wins, then win rate, then average finish, counting finished games only', () => {
    const rows = buildLeaderboard([
      liveSession({ id: 'g1', name: 'Monday', status: 'completed', started_at: '2026-11-01T10:00:00', standings: [standing(1, 'k', 'Kamil'), standing(2, 't', 'Tomasz'), standing(3, 'j', 'Jan')] }),
      liveSession({ id: 'g2', name: 'Tuesday', status: 'completed', started_at: '2026-11-02T10:00:00', standings: [standing(1, 't', 'Tomasz'), standing(2, 'k', 'Kamil')] }),
      liveSession({ id: 'g3', name: 'Wednesday', status: 'completed', started_at: '2026-11-03T10:00:00', standings: [standing(1, 'k', 'Kamil'), standing(2, 'j', 'Jan')] }),
      liveSession({ id: 'live', status: 'running', standings: [standing(1, 'j', 'Jan')] }),
      liveSession({ id: 'empty', status: 'completed', standings: [] }),
    ])

    expect(rows.map((r) => r.name)).toEqual(['Kamil', 'Tomasz', 'Jan'])
    expect(rows[0]).toMatchObject({ games: 3, wins: 2, winRate: 67, avgFinish: 1.3 })
    expect(rows[1]).toMatchObject({ games: 2, wins: 1, winRate: 50, avgFinish: 1.5 })
    expect(rows[2]).toMatchObject({ games: 2, wins: 0, winRate: 0, avgFinish: 2.5 })
    expect(rows[0].finishes.map((f) => f.sessionName)).toEqual(['Wednesday', 'Tuesday', 'Monday'])
    expect(rows[2].finishes[1]).toEqual({ sessionId: 'g1', sessionName: 'Monday', rank: 3, field: 3 })
  })

  it('breaks full ties by name and tolerates games without a start time', () => {
    const rows = buildLeaderboard([
      liveSession({ id: 'a', status: 'completed', started_at: null, standings: [standing(2, 'z', 'Zed'), standing(2, 'b', 'Bea')] }),
    ])
    expect(rows.map((r) => r.name)).toEqual(['Bea', 'Zed'])
  })

  it('is empty with no finished games', () => {
    expect(buildLeaderboard([])).toEqual([])
  })
})
