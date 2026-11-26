import type { GameSession } from './types'

export interface Finish {
  sessionId: string
  sessionName: string
  rank: number
  /** How many agents finished that game. */
  field: number
}

export interface LeaderboardRow {
  playerRef: string
  name: string
  games: number
  wins: number
  /** Share of games won, 0–100, rounded. */
  winRate: number
  /** Mean finishing position, one decimal. */
  avgFinish: number
  /** Newest game first. */
  finishes: Finish[]
}

/**
 * Standings across every finished game. Agents rank by games won, then win
 * rate, then average finish; a paused or running game does not count yet.
 */
export function buildLeaderboard(sessions: GameSession[]): LeaderboardRow[] {
  const finished = sessions
    .filter((s) => s.status === 'completed' && s.standings.length > 0)
    .sort((a, b) => (b.started_at ?? '').localeCompare(a.started_at ?? ''))

  const rows = new Map<string, LeaderboardRow>()
  for (const session of finished) {
    for (const standing of session.standings) {
      const row = rows.get(standing.player_ref) ?? {
        playerRef: standing.player_ref,
        name: standing.name,
        games: 0,
        wins: 0,
        winRate: 0,
        avgFinish: 0,
        finishes: [],
      }
      row.finishes.push({
        sessionId: session.id,
        sessionName: session.name,
        rank: standing.rank,
        field: session.standings.length,
      })
      rows.set(standing.player_ref, row)
    }
  }

  return [...rows.values()]
    .map((row) => {
      const games = row.finishes.length
      const wins = row.finishes.filter((f) => f.rank === 1).length
      const total = row.finishes.reduce((sum, f) => sum + f.rank, 0)
      return {
        ...row,
        games,
        wins,
        winRate: Math.round((wins / games) * 100),
        avgFinish: Math.round((total / games) * 10) / 10,
      }
    })
    .sort(
      (a, b) =>
        b.wins - a.wins || b.winRate - a.winRate || a.avgFinish - b.avgFinish || a.name.localeCompare(b.name),
    )
}
