import { describe, expect, it } from 'vitest'

import { buildLeaderboard, leaderboardHighlights } from './leaderboard'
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
    expect(rows[0]).toMatchObject({ games: 3, wins: 2, winRate: 67, avgFinish: 1.3, streak: 1 })
    expect(rows[1]).toMatchObject({ games: 2, wins: 1, winRate: 50, avgFinish: 1.5, streak: 1 })
    expect(rows[2]).toMatchObject({ games: 2, wins: 0, winRate: 0, avgFinish: 2.5, streak: 0 })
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

describe('winning streaks and highlights', () => {
  const sessions = [
    liveSession({ id: 'g1', status: 'completed', started_at: '2026-11-01', standings: [standing(1, 't', 'Tomasz'), standing(2, 'k', 'Kamil')] }),
    liveSession({ id: 'g2', status: 'completed', started_at: '2026-11-02', standings: [standing(1, 'k', 'Kamil'), standing(2, 't', 'Tomasz')] }),
    liveSession({ id: 'g3', status: 'completed', started_at: '2026-11-03', standings: [standing(1, 'k', 'Kamil'), standing(2, 't', 'Tomasz')] }),
    liveSession({ id: 'live', status: 'running' }),
  ]

  it('counts wins in a row back from the newest game, unbroken streaks included', () => {
    const rows = buildLeaderboard(sessions)
    expect(rows.find((r) => r.name === 'Kamil')?.streak).toBe(2)
    expect(rows.find((r) => r.name === 'Tomasz')?.streak).toBe(0)
    expect(buildLeaderboard(sessions.slice(1, 3)).find((r) => r.name === 'Kamil')?.streak).toBe(2)
  })

  it('picks out the finished games, the field, the most wins and the hottest streak', () => {
    const rows = buildLeaderboard(sessions)
    const highlights = leaderboardHighlights(sessions, rows)
    expect(highlights).toMatchObject({ games: 3, agents: 2 })
    expect(highlights.mostWins?.name).toBe('Kamil')
    expect(highlights.hottest?.name).toBe('Kamil')
  })

  it('has no leaders before anyone has won', () => {
    const rows = buildLeaderboard([liveSession({ status: 'completed', standings: [standing(2, 'k', 'Kamil')] })])
    expect(leaderboardHighlights([], rows)).toEqual({ games: 0, agents: 1, mostWins: null, hottest: null })
  })
})
