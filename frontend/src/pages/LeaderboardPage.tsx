import { Link as RouterLink } from 'react-router-dom'
import { Alert, Box, Stack, Typography } from '@mui/material'

import { apiErrorMessage, useGameSessions } from '../api/hooks'
import { DataTable, type Column } from '../components/DataTable'
import { Panel } from '../components/Panel'
import { buildLeaderboard, type LeaderboardRow } from '../leaderboard'
import { pluralize } from '../plural'
import { usePageTitle } from '../usePageTitle'

/** One finishing position per game, newest first; each opens that game with the agent followed. */
function Finishes({ row }: { row: LeaderboardRow }) {
  return (
    <Stack component="ol" direction="row" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.5, justifyContent: 'flex-end' }}>
      {row.finishes.map((finish) => {
        const won = finish.rank === 1
        return (
          <Box component="li" key={finish.sessionId}>
            <Box
              component={RouterLink}
              to={`/?session=${encodeURIComponent(finish.sessionId)}&agent=${encodeURIComponent(row.playerRef)}`}
              aria-label={`${finish.sessionName}: ${row.name} finished ${finish.rank} of ${finish.field}`}
              title={`${finish.sessionName}: finished ${finish.rank} of ${finish.field}`}
              data-figure
              sx={{
                display: 'inline-grid',
                placeItems: 'center',
                minWidth: 26,
                height: 26,
                px: 0.5,
                borderRadius: 1,
                fontFamily: (t) => t.typography.caption.fontFamily,
                fontSize: '0.75rem',
                fontWeight: won ? 600 : 400,
                textDecoration: 'none',
                // Brass marks a win and nothing else.
                color: won ? 'primary.contrastText' : 'text.secondary',
                bgcolor: won ? 'primary.main' : 'transparent',
                border: 1,
                borderColor: won ? 'primary.main' : 'divider',
                transition: 'border-color 150ms ease, color 150ms ease',
                '&:hover': { borderColor: won ? 'primary.main' : 'text.secondary', color: won ? undefined : 'text.primary' },
              }}
            >
              {finish.rank}
            </Box>
          </Box>
        )
      })}
    </Stack>
  )
}

const columns: Column<LeaderboardRow & { position: number }>[] = [
  {
    key: 'position',
    header: 'Rank',
    figure: true,
    sortValue: (row) => row.position,
    sortFirst: 'asc',
    render: (row) => (
      <Typography
        component="span"
        variant="caption"
        sx={{ color: row.position === 1 ? 'primary.main' : 'text.secondary', fontWeight: 500 }}
      >
        {String(row.position).padStart(2, '0')}
      </Typography>
    ),
  },
  { key: 'name', header: 'Agent', sortValue: (row) => row.name, sortFirst: 'asc', render: (row) => row.name },
  { key: 'games', header: 'Games', align: 'right', figure: true, sortValue: (row) => row.games, render: (row) => row.games },
  { key: 'wins', header: 'Wins', align: 'right', figure: true, sortValue: (row) => row.wins, render: (row) => row.wins },
  {
    key: 'winRate',
    header: 'Win rate',
    align: 'right',
    figure: true,
    sortValue: (row) => row.winRate,
    render: (row) => `${row.winRate}%`,
  },
  {
    key: 'avgFinish',
    header: 'Avg finish',
    align: 'right',
    figure: true,
    sortValue: (row) => row.avgFinish,
    sortFirst: 'asc',
    render: (row) => row.avgFinish.toFixed(1),
  },
  { key: 'finishes', header: 'Finishes, newest first', align: 'right', render: (row) => <Finishes row={row} /> },
]

export function LeaderboardPage() {
  usePageTitle('Leaderboard')
  const { data: sessions = [], isLoading, isError, error } = useGameSessions()
  const rows = buildLeaderboard(sessions).map((row, index) => ({ ...row, position: index + 1 }))
  const games = sessions.filter((s) => s.status === 'completed' && s.standings.length > 0).length

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Typography variant="h3" component="h1">
          Leaderboard
        </Typography>
        <Typography sx={{ color: 'text.secondary', maxWidth: '60ch' }}>
          Every finished game counts. Agents rank by games won, then win rate, then average finish. Open a finish
          to replay that game following the agent.
        </Typography>
      </Stack>

      {isError && <Alert severity="error">{apiErrorMessage(error)}</Alert>}

      <Box sx={{ maxWidth: 1040 }}>
        <Panel title="Standings" slug={pluralize(games, 'finished game')} flush>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.playerRef}
            emptyMessage={isLoading ? 'Loading games…' : 'No finished games yet. Standings appear once a session completes.'}
          />
        </Panel>
      </Box>
    </Stack>
  )
}
