import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { Alert, Button, Card, MenuItem, Stack, TextField, Typography } from '@mui/material'

import { apiErrorMessage, useGameSessions, useSessionBids } from '../api/hooks'
import { Arena, LostContact, RoomSkeleton, RoomUnreachable } from '../components/live/Arena'
import { CopyViewLink } from '../components/live/CopyViewLink'
import { WinnerStage } from '../components/live/WinnerStage'
import { PageHeader } from '../components/PageHeader'
import { pickSession, STATUS_LABEL, tabTitle, watchableSessions } from '../liveGame'
import { usePageTitle } from '../usePageTitle'

function EmptyRoom() {
  return (
    <Card sx={{ px: { xs: 2, sm: 4 }, py: { xs: 4, sm: 6 } }}>
      <Stack spacing={2} sx={{ alignItems: 'flex-start', maxWidth: 560 }}>
        <Typography variant="h4" component="h2">
          No auction to watch yet
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          Start a session in Admin. As soon as it runs, the lot on the block, every agent's call and the standings
          show up here.
        </Typography>
        <Button component={RouterLink} to="/admin" variant="contained">
          Open Admin
        </Button>
      </Stack>
    </Card>
  )
}

export function GamePage() {
  const [params, setParams] = useSearchParams()
  const { data: sessions = [], isLoading, isError, error, isFetching, refetch } = useGameSessions()
  const watchable = watchableSessions(sessions)
  const session = pickSession(sessions, params.get('session'))
  const { data: bids = [] } = useSessionBids(session?.id ?? null, undefined, session?.status === 'running')
  const liveElsewhere = session && session.status !== 'running' ? watchable.find((s) => s.status === 'running') : undefined
  usePageTitle(tabTitle(session))

  const setParam = (key: 'lot' | 'agent', value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (session) next.set('session', session.id)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Live game"
        eyebrow={session ? `${session.name} · ${STATUS_LABEL[session.status]}` : undefined}
        eyebrowColor={session?.status === 'running' ? 'secondary.main' : 'text.secondary'}
        actions={
          session && (
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
            {session.share_token && <CopyViewLink shareToken={session.share_token} />}
            {watchable.length > 1 && (
              <TextField
                select
                size="small"
                label="Session"
                value={session.id}
                onChange={(e) => setParams({ session: e.target.value })}
                sx={{ minWidth: { xs: 0, sm: 240 }, flex: { xs: 1, sm: 'none' } }}
              >
                {watchable.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name} ({STATUS_LABEL[s.status].toLowerCase()})
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Stack>
          )
        }
      />

      {liveElsewhere && (
        <Alert
          severity="info"
          action={
            <Button color="inherit" size="small" onClick={() => setParams({ session: liveElsewhere.id })}>
              Watch live
            </Button>
          }
        >
          {liveElsewhere.name} is live now.
        </Alert>
      )}

      {isError && session && <LostContact />}

      {isLoading ? (
        <RoomSkeleton />
      ) : isError && !session ? (
        <RoomUnreachable message={apiErrorMessage(error)} retrying={isFetching} onRetry={() => void refetch()} />
      ) : !session ? (
        <EmptyRoom />
      ) : (
        <>
          {session.status === 'paused' && (
            <Alert severity="warning">
              {session.pause_reason ?? 'The admin paused this auction.'} Resume it in Admin to continue.
            </Alert>
          )}
          {session.status === 'completed' && <WinnerStage session={session} />}
          <Arena
            key={session.id}
            showPrompts
            session={session}
            bids={bids}
            lotParam={params.get('lot')}
            agentParam={params.get('agent')}
            setParam={setParam}
          />
        </>
      )}
    </Stack>
  )
}
