import { useParams, useSearchParams } from 'react-router-dom'
import { Alert, Card, Stack, Typography } from '@mui/material'

import { apiErrorMessage, isNotFound, useWatchBids, useWatchSession } from '../api/hooks'
import { Arena, LostContact, RoomSkeleton, RoomUnreachable } from '../components/live/Arena'
import { WinnerStage } from '../components/live/WinnerStage'
import { LiveIndicator } from '../components/LiveIndicator'
import { PageHeader } from '../components/PageHeader'
import { STATUS_LABEL, tabTitle } from '../liveGame'
import { usePageTitle } from '../usePageTitle'

function Notice({ title, children, level }: { title: string; children: string; level: 'h1' | 'h2' }) {
  return (
    <Card sx={{ px: { xs: 2, sm: 4 }, py: { xs: 4, sm: 6 } }}>
      <Stack spacing={2} sx={{ maxWidth: 560 }}>
        <Typography variant="h4" component={level}>
          {title}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>{children}</Typography>
      </Stack>
    </Card>
  )
}

/** One game for the players, from the link the organiser gave them: the room as it plays, without anyone's prompt. */
export function WatchPage() {
  const { token = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { data: session, isLoading, isError, error, isFetching, refetch } = useWatchSession(token)
  const { data: bids = [] } = useWatchBids(token, session?.status === 'running')
  usePageTitle(tabTitle(session ?? null))

  const setParam = (key: 'lot' | 'agent', value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  if (isNotFound(error)) {
    return (
      <Notice level="h1" title="This link doesn't lead to a game">
        Ask the organiser for a new link.
      </Notice>
    )
  }
  if (!session) {
    return isError && !isLoading ? (
      <RoomUnreachable
        message={apiErrorMessage(error)}
        hint="It keeps trying on its own; try again in a moment."
        retrying={isFetching}
        onRetry={() => void refetch()}
      />
    ) : (
      <RoomSkeleton />
    )
  }

  const running = session.status === 'running'
  return (
    <Stack spacing={3}>
      <PageHeader
        title={session.name}
        eyebrow={STATUS_LABEL[session.status]}
        eyebrowColor={running ? 'secondary.main' : 'text.secondary'}
        actions={<LiveIndicator live={running} />}
      />

      {isError && <LostContact />}

      {session.status === 'pending' ? (
        <Notice level="h2" title="The game hasn't started yet">
          This page updates on its own once it starts.
        </Notice>
      ) : (
        <>
          {session.status === 'paused' && <Alert severity="warning">The auction is paused.</Alert>}
          {session.status === 'completed' && <WinnerStage session={session} />}
          <Arena
            key={session.id}
            showPrompts={false}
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
