import { useState } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'

import { ConfirmDialog } from './ConfirmDialog'
import { useNotify } from './notify'
import { Panel } from './Panel'
import { PlayerDialog } from './PlayerDialog'
import { PlayerHistoryDialog } from './PlayerHistoryDialog'
import { apiErrorMessage, useDeletePlayer, usePlayers } from '../api/hooks'
import { pluralize } from '../plural'
import type { Player } from '../types'

type DialogState = { kind: 'closed' } | { kind: 'edit'; player: Player | null }

/** Prompts longer than this rarely fit two lines, so they get a toggle to read in full. */
const CLAMP_FROM = 140

export function PlayersPanel() {
  const { data: players = [], isLoading, isError, error } = usePlayers()
  const remove = useDeletePlayer()
  const notify = useNotify()
  const [dialog, setDialog] = useState<DialogState>({ kind: 'closed' })
  const [historyId, setHistoryId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())

  const toggleExpanded = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const [deleting, setDeleting] = useState<Player | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <Panel
      title="Players"
      slug={pluralize(players.length, 'player')}
      action={
        <Button variant="contained" size="small" onClick={() => setDialog({ kind: 'edit', player: null })}>
          Add player
        </Button>
      }
      flush
    >
      {isError && <Alert severity="error" sx={{ m: 2 }}>{apiErrorMessage(error)}</Alert>}
      {remove.isError && <Alert severity="error" sx={{ m: 2 }}>{apiErrorMessage(remove.error)}</Alert>}
      {!isLoading && !isError && players.length === 0 && (
        <Typography sx={{ color: 'text.secondary', p: 2.5 }}>
          No players yet. Add one, or connect the entry form.
        </Typography>
      )}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {players.map((player) => {
          const current = player.current_version
          const long = (current?.prompt_text.length ?? 0) > CLAMP_FROM
          const open = expanded.has(player.id)
          const promptId = `prompt-${player.id}`
          return (
            <Box
              component="li"
              key={player.id}
              sx={{
                px: { xs: 2, sm: 2.5 },
                py: 1.5,
                borderBottom: 1,
                borderColor: 'divider',
                '&:last-of-type': { borderBottom: 0 },
              }}
            >
              <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, alignItems: { sm: open ? 'flex-start' : 'center' } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{player.name}</Typography>
                  {current ? (
                    <Stack direction="row" sx={{ gap: 1, alignItems: 'baseline' }}>
                      <Typography variant="caption" data-figure sx={{ color: 'text.secondary', flexShrink: 0 }}>
                        v{current.version}
                      </Typography>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          id={promptId}
                          variant="body2"
                          sx={{
                            color: open ? 'text.primary' : 'text.secondary',
                            overflowWrap: 'anywhere',
                            ...(open
                              ? { whiteSpace: 'pre-wrap' }
                              : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }),
                          }}
                        >
                          {current.prompt_text}
                        </Typography>
                        {long && (
                          <Button
                            size="small"
                            aria-expanded={open}
                            aria-controls={promptId}
                            onClick={() => toggleExpanded(player.id)}
                            sx={{ minHeight: 28, px: 0.75, ml: -0.75, mt: 0.25, color: 'text.secondary' }}
                          >
                            {open ? 'Show less' : 'Show full prompt'}
                          </Button>
                        )}
                      </Box>
                    </Stack>
                  ) : (
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                      No accepted prompt yet
                    </Typography>
                  )}
                </Box>
                <Stack direction="row" sx={{ gap: 1, flexShrink: 0 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    aria-label={`Edit ${player.name}`}
                    onClick={() => setDialog({ kind: 'edit', player })}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    aria-label={`History ${player.name}`}
                    onClick={() => setHistoryId(player.id)}
                  >
                    History
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    aria-label={`Delete ${player.name}`}
                    disabled={remove.isPending}
                    onClick={() => {
                      setDeleting(player)
                      setConfirmOpen(true)
                    }}
                  >
                    Delete
                  </Button>
                </Stack>
              </Stack>
            </Box>
          )
        })}
      </Box>
      <PlayerDialog
        open={dialog.kind === 'edit'}
        player={dialog.kind === 'edit' ? dialog.player : null}
        onClose={() => setDialog({ kind: 'closed' })}
      />
      <PlayerHistoryDialog playerId={historyId} onClose={() => setHistoryId(null)} />
      <ConfirmDialog
        open={confirmOpen}
        title={`Delete ${deleting?.name ?? 'player'}?`}
        confirmLabel="Delete player"
        destructive
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => notify(`Deleted ${deleting.name}`) })}
        onClose={() => setConfirmOpen(false)}
      >
        <p>
          This removes the player and every prompt version
          {deleting && deleting.latest_version > 0 ? ` (${pluralize(deleting.latest_version, 'version')})` : ''}. It
          can't be undone.
        </p>
      </ConfirmDialog>
    </Panel>
  )
}
