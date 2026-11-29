import { useState } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'

import { AddPlayersDialog } from './AddPlayersDialog'
import { ConfirmDialog } from './ConfirmDialog'
import { useNotify } from './notify'
import { Panel } from './Panel'
import { SessionSettingsFields } from './SessionSettingsFields'
import { estimateCalls, parseDraft, toDraft, TYPICAL_ROUNDS_PER_LOT, type SettingsDraft } from './sessionSettings'
import { apiErrorMessage, useRemoveFromRoster, useStartGameSession, useUpdateSessionSettings, useUpdateSessionStatus } from '../api/hooks'
import { pluralize } from '../plural'
import type { GameSession, RosterEntry } from '../types'

/** Keyed by session so mutation errors and dialog state never leak between sessions. */
export function SessionRoster({ session }: { session: GameSession }) {
  return <SessionRosterBody key={session.id} session={session} />
}

function requiredItemCount(entry: RosterEntry): number {
  return new Set(entry.items.filter((owned) => owned.required).map((owned) => owned.item)).size
}

function AuctionStatus({ session }: { session: GameSession }) {
  const { auction, settings } = session
  if (!auction) return null
  const lot = session.lots.find((l) => l.number === auction.lot_number)
  return (
    <Stack spacing={0.5} sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
      {lot && (
        <Typography data-figure sx={{ fontWeight: 600 }}>
          {`Lot ${lot.number} of ${settings.lots_count} · ${lot.item} · quality ${lot.quality} · ${lot.required ? 'required' : 'not required'}`}
        </Typography>
      )}
      <Typography variant="body2" data-figure sx={{ color: 'text.secondary' }}>
        {`Round ${auction.current_round} of ${settings.max_rounds}`}
      </Typography>
      <Typography variant="body2" data-figure sx={{ color: 'text.secondary' }}>
        {auction.leader_name ? `Highest bid ${auction.highest_bid} · ${auction.leader_name}` : 'No bids yet'}
      </Typography>
    </Stack>
  )
}

function SettingsEditor({
  session,
  draft,
  setDraft,
  dirty,
  save,
}: {
  session: GameSession
  draft: SettingsDraft
  setDraft: (draft: SettingsDraft) => void
  dirty: boolean
  save: ReturnType<typeof useUpdateSessionSettings>
}) {
  const notify = useNotify()
  const parsed = parseDraft(draft)
  return (
    <Stack spacing={1.5} sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
      <SessionSettingsFields draft={draft} onChange={setDraft} disabled={save.isPending} />
      <Stack direction="row" sx={{ gap: 1 }}>
        <Button
          size="small"
          variant="outlined"
          disabled={parsed === null || !dirty || save.isPending}
          onClick={() => parsed && save.mutate({ sessionId: session.id, settings: parsed }, { onSuccess: () => notify('Settings saved') })}
        >
          Save settings
        </Button>
        <Button
          size="small"
          disabled={!dirty || save.isPending}
          onClick={() => setDraft(toDraft(session.settings))}
        >
          Discard
        </Button>
      </Stack>
      {save.isError && <Alert severity="error">{apiErrorMessage(save.error)}</Alert>}
    </Stack>
  )
}

const figure = (n: number) => n.toLocaleString('en-US')

/** Starting spends model calls, so the admin sees roughly how many before committing. */
function StartConfirm({ session, open, onConfirm, onClose }: { session: GameSession; open: boolean; onConfirm: () => void; onClose: () => void }) {
  const { settings } = session
  const players = session.roster.length
  const calls = estimateCalls(players, settings)
  return (
    <ConfirmDialog open={open} title={`Start ${session.name}?`} confirmLabel="Start session" onConfirm={onConfirm} onClose={onClose}>
      <p>
        {pluralize(players, 'agent')} bid on {pluralize(settings.lots_count, 'lot')}, up to{' '}
        {pluralize(settings.max_rounds, 'round')} each. The first round of a lot asks every agent with points left; after
        that the leader waits, and so does any agent that can’t top the price.
      </p>
      <p>
        Expect about <strong>{figure(calls.typical)} model calls</strong>: past games took about {TYPICAL_ROUNDS_PER_LOT}{' '}
        rounds per lot. At most {figure(calls.most)}, not counting rounds asked again after no reply.
      </p>
    </ConfirmDialog>
  )
}

function SessionRosterBody({ session }: { session: GameSession }) {
  const start = useStartGameSession()
  const remove = useRemoveFromRoster()
  const saveSettings = useUpdateSessionSettings()
  const updateStatus = useUpdateSessionStatus()
  const notify = useNotify()
  const [adding, setAdding] = useState(false)
  const [confirming, setConfirming] = useState<'start' | 'complete' | null>(null)
  const [draft, setDraft] = useState(toDraft(session.settings))
  const isPending = session.status === 'pending'
  const isLive = session.status === 'running' || session.status === 'paused'
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(session.settings))

  return (
    <Panel
      title={session.name}
      slug={pluralize(session.roster.length, 'player')}
      action={
        isLive ? (
          <Stack direction="row" sx={{ gap: 1 }}>
            {session.status === 'running' ? (
              <Button
                size="small"
                variant="outlined"
                disabled={updateStatus.isPending}
                onClick={() =>
                  updateStatus.mutate({ sessionId: session.id, status: 'paused' }, { onSuccess: () => notify(`Paused ${session.name}`) })
                }
              >
                Pause
              </Button>
            ) : (
              <Button
                size="small"
                variant="contained"
                disabled={updateStatus.isPending}
                onClick={() =>
                  updateStatus.mutate({ sessionId: session.id, status: 'running' }, { onSuccess: () => notify(`Resumed ${session.name}`) })
                }
              >
                Resume
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              color="error"
              disabled={updateStatus.isPending}
              onClick={() => setConfirming('complete')}
            >
              Complete
            </Button>
          </Stack>
        ) : (
          isPending && (
          <Stack direction="row" sx={{ gap: 1 }}>
            <Button size="small" variant="outlined" onClick={() => setAdding(true)}>
              Add players
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={session.start_blockers.length > 0 || dirty || saveSettings.isPending || start.isPending}
              onClick={() => setConfirming('start')}
            >
              Start session
            </Button>
          </Stack>
          )
        )
      }
      flush
    >
      {isPending && session.start_blockers.length > 0 && (
        <Alert severity="warning" sx={{ m: 2 }}>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {session.start_blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </Box>
        </Alert>
      )}
      {isPending && dirty && (
        <Alert severity="warning" sx={{ m: 2 }}>Save or discard your settings changes before starting.</Alert>
      )}
      {isPending ? <SettingsEditor session={session} draft={draft} setDraft={setDraft} dirty={dirty} save={saveSettings} /> : isLive ? <AuctionStatus session={session} /> : <Typography sx={{ color: 'text.secondary', px: { xs: 2, sm: 2.5 }, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>Auction finished</Typography>}
      {session.status === 'paused' && session.pause_reason && (
        <Alert severity="warning" sx={{ m: 2 }}>{session.pause_reason}</Alert>
      )}
      {updateStatus.isError && <Alert severity="error" sx={{ m: 2 }}>{apiErrorMessage(updateStatus.error)}</Alert>}
      {start.isError && <Alert severity="error" sx={{ m: 2 }}>{apiErrorMessage(start.error)}</Alert>}
      {remove.isError && <Alert severity="error" sx={{ m: 2 }}>{apiErrorMessage(remove.error)}</Alert>}
      {session.roster.length === 0 && (
        <Typography sx={{ color: 'text.secondary', p: 2.5 }}>No players in this session yet.</Typography>
      )}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {session.roster.map((entry) => (
          <Box
            component="li"
            key={entry.player_ref}
            sx={{
              px: { xs: 2, sm: 2.5 },
              py: 1.5,
              borderBottom: 1,
              borderColor: 'divider',
              '&:last-of-type': { borderBottom: 0 },
            }}
          >
            <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center' }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{entry.name}</Typography>
                {isPending ? (
                  entry.current_version === null ? (
                    <Typography variant="body2" sx={{ color: 'error.main' }}>
                      No accepted prompt yet
                    </Typography>
                  ) : (
                    <Typography variant="body2" data-figure sx={{ color: 'text.secondary' }}>
                      Current v{entry.current_version}
                    </Typography>
                  )
                ) : (
                  <Typography variant="body2" data-figure sx={{ color: 'text.secondary' }}>
                    Plays v{entry.version}
                  </Typography>
                )}
              </Box>
              {entry.budget !== null && (
                <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                  <Typography variant="body2" data-figure>{`${entry.budget} pts`}</Typography>
                  <Typography variant="caption" data-figure sx={{ color: 'text.secondary' }}>
                    {pluralize(requiredItemCount(entry), 'required item')}
                  </Typography>
                </Box>
              )}
              {isPending && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  aria-label={`Remove ${entry.name}`}
                  disabled={remove.isPending}
                  onClick={() =>
                    remove.mutate(
                      { sessionId: session.id, playerId: entry.player_ref },
                      { onSuccess: () => notify(`Removed ${entry.name} from ${session.name}`) },
                    )
                  }
                >
                  Remove
                </Button>
              )}
            </Stack>
          </Box>
        ))}
      </Box>
      <AddPlayersDialog session={session} open={adding && isPending} onClose={() => setAdding(false)} />
      <StartConfirm
        session={session}
        open={confirming === 'start' && isPending}
        onConfirm={() => start.mutate(session.id, { onSuccess: () => notify(`Started ${session.name}. The first lot is on the block.`) })}
        onClose={() => setConfirming(null)}
      />
      <ConfirmDialog
        open={confirming === 'complete' && isLive}
        title={`End ${session.name} now?`}
        confirmLabel="End session"
        destructive
        onConfirm={() =>
          updateStatus.mutate({ sessionId: session.id, status: 'completed' }, { onSuccess: () => notify(`Ended ${session.name}`) })
        }
        onClose={() => setConfirming(null)}
      >
        <p>The auction stops at once and the round in progress is dropped.</p>
        <p>Lots not sold yet stay unsold, and the standings become final. This can't be undone.</p>
      </ConfirmDialog>
    </Panel>
  )
}
