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
  /** Wins in a row, counting back from the newest game; 0 if the last game was not a win. */
  streak: number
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
        streak: 0,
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
      const lastLoss = row.finishes.findIndex((f) => f.rank !== 1)
      return {
        ...row,
        games,
        wins,
        winRate: Math.round((wins / games) * 100),
        avgFinish: Math.round((total / games) * 10) / 10,
        streak: lastLoss === -1 ? games : lastLoss,
      }
    })
    .sort(
      (a, b) =>
        b.wins - a.wins || b.winRate - a.winRate || a.avgFinish - b.avgFinish || a.name.localeCompare(b.name),
    )
}

export interface LeaderboardHighlights {
  games: number
  agents: number
  /** The agent with the most wins, first by the board's own order on a tie. */
  mostWins: LeaderboardRow | null
  /** The longest current winning streak; null when nobody won their latest game. */
  hottest: LeaderboardRow | null
}

/** The few numbers worth a headline: how much has been played and who is on top of it. */
export function leaderboardHighlights(sessions: GameSession[], rows: LeaderboardRow[]): LeaderboardHighlights {
  const games = sessions.filter((s) => s.status === 'completed' && s.standings.length > 0).length
  const hottest = rows.reduce<LeaderboardRow | null>((best, row) => (row.streak > (best?.streak ?? 0) ? row : best), null)
  return { games, agents: rows.length, mostWins: rows.find((row) => row.wins > 0) ?? null, hottest }
}
