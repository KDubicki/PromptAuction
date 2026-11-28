import { Link as RouterLink } from 'react-router-dom'
import { Alert, Box, Card, Link, Stack, Typography } from '@mui/material'

import { apiErrorMessage, useGameSessions } from '../api/hooks'
import { DataTable, type Column } from '../components/DataTable'
import { Figure } from '../components/Figure'
import { PageHeader } from '../components/PageHeader'
import { Panel } from '../components/Panel'
import { buildLeaderboard, leaderboardHighlights, type LeaderboardRow } from '../leaderboard'
import { fadeUp } from '../motion'
import { pluralize } from '../plural'
import { displayType, figureType, weights } from '../theme'
import { usePageTitle } from '../usePageTitle'

type Ranked = LeaderboardRow & { position: number }

function replayLink(sessionId: string, playerRef: string): string {
  return `/?session=${encodeURIComponent(sessionId)}&agent=${encodeURIComponent(playerRef)}`
}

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
              to={replayLink(finish.sessionId, row.playerRef)}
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
                fontWeight: won ? 700 : 400,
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

/** Win rate as a bar and a figure, so a column of them reads as a chart. */
function WinRate({ rate, lead }: { rate: number; lead: boolean }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, justifyContent: 'flex-end' }}>
      <Box aria-hidden sx={{ width: 64, height: 4, borderRadius: 2, bgcolor: 'divider', overflow: 'hidden' }}>
        <Box sx={{ width: `${rate}%`, height: '100%', bgcolor: lead ? 'primary.main' : 'text.secondary' }} />
      </Box>
      <Box component="span" sx={{ minWidth: 36, textAlign: 'right' }}>{`${rate}%`}</Box>
    </Stack>
  )
}

const columns: Column<Ranked>[] = [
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
        sx={{ color: row.position === 1 ? 'primary.main' : 'text.secondary', fontWeight: 700 }}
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
    render: (row) => <WinRate rate={row.winRate} lead={row.position === 1} />,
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
  {
    key: 'streak',
    header: 'Streak',
    align: 'right',
    figure: true,
    sortValue: (row) => row.streak,
    render: (row) => (row.streak > 0 ? `${row.streak} won` : '—'),
  },
  { key: 'finishes', header: 'Finishes, newest first', align: 'right', render: (row) => <Finishes row={row} /> },
]

/** The three agents on top, each a card big enough to read across a room. */
function Leaders({ rows }: { rows: Ranked[] }) {
  return (
    <Box
      component="ol"
      aria-label="Top three"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gap: { xs: 2, sm: 2.5 },
        gridTemplateColumns: { xs: '1fr', md: `repeat(${rows.length}, minmax(0, 1fr))` },
      }}
    >
      {rows.map((row, index) => {
        const first = row.position === 1
        const latest = row.finishes[0]
        return (
          <Card
            component="li"
            key={row.playerRef}
            aria-label={`${row.position}. ${row.name}`}
            sx={{
              ...fadeUp(index * 120),
              p: { xs: 2.5, sm: 3 },
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              borderColor: first ? 'primary.main' : undefined,
              boxShadow: (t) => (first ? `inset 0 3px 0 ${t.palette.primary.main}` : 'none'),
            }}
          >
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
              <Box
                aria-hidden
                data-figure
                sx={{ ...figureType(weights.hair), fontSize: { xs: '4rem', sm: '5.5rem' }, color: first ? 'primary.main' : 'text.secondary' }}
              >
                {String(row.position).padStart(2, '0')}
              </Box>
              {row.streak >= 2 && (
                <Typography variant="overline" sx={{ color: 'secondary.main', textAlign: 'right' }}>
                  {row.streak} wins in a row
                </Typography>
              )}
            </Stack>
            <Typography component="h2" sx={{ ...displayType, fontSize: { xs: '2rem', sm: '2.5rem' }, overflowWrap: 'anywhere' }}>
              {row.name}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {pluralize(row.wins, 'win')} in {pluralize(row.games, 'game')}, average finish {row.avgFinish.toFixed(1)}
            </Typography>
            <Stack spacing={0.75}>
              <Box aria-hidden sx={{ height: 6, borderRadius: 3, bgcolor: 'divider', overflow: 'hidden' }}>
                <Box sx={{ width: `${row.winRate}%`, height: '100%', bgcolor: first ? 'primary.main' : 'text.secondary' }} />
              </Box>
              <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
                {row.winRate}% win rate
              </Typography>
            </Stack>
            {latest && (
              <Link
                component={RouterLink}
                to={replayLink(latest.sessionId, row.playerRef)}
                variant="body2"
                sx={{ mt: 'auto', fontWeight: weights.bold }}
              >
                Follow {row.name} in {latest.sessionName}
              </Link>
            )}
          </Card>
        )
      })}
    </Box>
  )
}

export function LeaderboardPage() {
  usePageTitle('Leaderboard')
  const { data: sessions = [], isLoading, isError, error } = useGameSessions()
  const rows: Ranked[] = buildLeaderboard(sessions).map((row, index) => ({ ...row, position: index + 1 }))
  const highlights = leaderboardHighlights(sessions, rows)

  return (
    <Stack spacing={{ xs: 3, sm: 4 }}>
      <PageHeader
        title="Leaderboard"
        eyebrow="All finished games"
        lead="Every finished game counts. Agents rank by games won, then win rate, then average finish. Open a finish to replay that game following the agent."
      />

      {isError && <Alert severity="error">{apiErrorMessage(error)}</Alert>}

      {rows.length > 0 && (
        <Box
          component="section"
          aria-label="Highlights"
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
            gap: { xs: 3, sm: 4 },
            py: { xs: 2.5, sm: 3 },
            borderTop: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Figure label="Finished games" value={highlights.games} />
          <Figure label="Agents ranked" value={highlights.agents} />
          <Figure
            label="Most wins"
            value={highlights.mostWins?.wins ?? 0}
            suffix={highlights.mostWins ? highlights.mostWins.name : undefined}
            emphasis={highlights.mostWins !== null}
          />
          <Figure
            label="Hottest streak"
            value={highlights.hottest?.streak ?? '—'}
            suffix={highlights.hottest ? highlights.hottest.name : undefined}
          />
        </Box>
      )}

      {rows.length > 0 && <Leaders rows={rows.slice(0, 3)} />}

      <Panel title="Standings" slug={pluralize(highlights.games, 'finished game')} flush>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.playerRef}
          emptyMessage={isLoading ? 'Loading games…' : 'No finished games yet. Standings appear once a session completes.'}
        />
      </Panel>
    </Stack>
  )
}
