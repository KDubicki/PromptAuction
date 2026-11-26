import { Box, ButtonBase } from '@mui/material'

import { DataTable, type Column } from './DataTable'
import { Panel } from './Panel'
import { pluralize } from '../plural'
import type { GameSession, Standing } from '../types'

const rank: Column<Standing> = 
{
  key: 'rank',
  header: 'Rank',
  figure: true,
  render: (row) => (
    <Box component="span" sx={{ color: row.rank === 1 ? 'primary.main' : 'text.primary', fontWeight: 600 }}>
      {row.rank}
    </Box>
  ),
}

const figures: Column<Standing>[] = [
  { key: 'required', header: 'Required items', align: 'right', figure: true, render: (row) => row.unique_required },
  { key: 'quality', header: 'Quality', align: 'right', figure: true, render: (row) => row.quality },
  { key: 'budget', header: 'Budget', align: 'right', figure: true, render: (row) => row.budget },
]

interface Props {
  session: GameSession
  /** Agent being followed; its row is marked. */
  followedRef?: string | null
  /** Makes each name a toggle that follows that agent. */
  onFollow?: (playerRef: string) => void
}

export function SessionStandings({ session, followedRef = null, onFollow }: Props) {
  const player: Column<Standing> = {
    key: 'player',
    header: 'Player',
    render: (row) => {
      if (!onFollow) return row.name
      const followed = row.player_ref === followedRef
      return (
        <ButtonBase
          onClick={() => onFollow(row.player_ref)}
          aria-pressed={followed}
          aria-label={followed ? `Stop following ${row.name}` : `Follow ${row.name}`}
          title={followed ? 'Stop following' : 'Follow this agent'}
          sx={{
            font: 'inherit',
            color: followed ? 'secondary.main' : 'inherit',
            fontWeight: followed ? 600 : 'inherit',
            borderRadius: 0.5,
            textDecoration: 'underline',
            textDecorationColor: 'transparent',
            textUnderlineOffset: '3px',
            transition: 'text-decoration-color 150ms ease',
            '&:hover': { textDecorationColor: 'currentColor' },
          }}
        >
          {row.name}
        </ButtonBase>
      )
    },
  }

  return (
    <Panel title="Standings" slug={pluralize(session.standings.length, 'player')} flush>
      <DataTable
        columns={[rank, player, ...figures]}
        rows={session.standings}
        rowKey={(row) => row.player_ref}
        selectedKey={onFollow ? followedRef : null}
      />
    </Panel>
  )
}
