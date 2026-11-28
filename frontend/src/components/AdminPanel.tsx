import { useState, type ReactNode } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'

import { AdminJumpBar, AdminOverview, type AdminSection } from './AdminOverview'
import { GoogleFormSourcePanel } from './GoogleFormSourcePanel'
import { PageHeader } from './PageHeader'
import { Panel } from './Panel'
import { PlayersPanel } from './PlayersPanel'
import { SessionRoster } from './SessionRoster'
import { SessionStandings } from './SessionStandings'
import { SessionsPanel } from './SessionsPanel'
import { useNotify } from './notify'
import { useGameSessions, usePrompts, useUpdatePromptStatus } from '../api/hooks'
import type { GameSession, PromptSubmission } from '../types'

const sourceLabels: Record<string, string> = {
  google_forms: 'from Google Form',
  webhook: 'via webhook',
}

function promptMeta(prompt: PromptSubmission): string {
  const origin = prompt.version === 1 ? 'New player' : `Version ${prompt.version}`
  const source = prompt.source ? sourceLabels[prompt.source] : undefined
  return source ? `${origin} · ${source}` : origin
}

function createdAt(session: GameSession): number {
  return session.created_at ? Date.parse(session.created_at) : 0
}

function newest(sessions: GameSession[]): GameSession | undefined {
  return sessions.reduce<GameSession | undefined>(
    (best, s) => (best === undefined || createdAt(s) > createdAt(best) ? s : best),
    undefined,
  )
}

function defaultSession(sessions: GameSession[]): GameSession | undefined {
  return newest(sessions.filter((s) => s.status === 'pending')) ?? newest(sessions)
}

function PromptRow({ prompt, last }: { prompt: PromptSubmission; last: boolean }) {
  const updateStatus = useUpdatePromptStatus()
  const notify = useNotify()
  const pending = updateStatus.isPending

  return (
    <Stack
      component="li"
      direction={{ xs: 'column', md: 'row' }}
      sx={{
        gap: { xs: 1.5, md: 3 },
        alignItems: { md: 'center' },
        px: { xs: 2, sm: 2.5 },
        py: 2.25,
        borderBottom: last ? 0 : 1,
        borderColor: 'divider',
      }}
    >
      <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{prompt.player_id}</Typography>
        {prompt.version != null && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {promptMeta(prompt)}
          </Typography>
        )}
        {/* The prompt is the thing under review — full body size, readable measure. */}
        <Typography sx={{ maxWidth: '72ch', overflowWrap: 'anywhere' }}>
          {prompt.prompt_text}
        </Typography>
        {prompt.identity_warning === 'email_mismatch' && (
          <Alert severity="warning" sx={{ maxWidth: '72ch' }}>
            Email differs from this player's. Submitted with {prompt.email ?? 'no email'}.
          </Alert>
        )}
      </Stack>

      <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
        <Button
          variant="contained"
          disabled={pending}
          onClick={() =>
            updateStatus.mutate({ id: prompt.id, status: 'accepted' }, { onSuccess: () => notify(`Accepted ${prompt.player_id}'s prompt`) })
          }
          sx={{ flex: { xs: 1, md: 'none' } }}
        >
          Accept
        </Button>
        <Button
          variant="outlined"
          color="error"
          disabled={pending}
          onClick={() =>
            updateStatus.mutate({ id: prompt.id, status: 'rejected' }, { onSuccess: () => notify(`Rejected ${prompt.player_id}'s prompt`) })
          }
          sx={{ flex: { xs: 1, md: 'none' } }}
        >
          Reject
        </Button>
      </Stack>
    </Stack>
  )
}

/** A jump target: clears the sticky bars above it when scrolled to. */
function Section({ id, children }: { id: AdminSection; children: ReactNode }) {
  return (
    <Stack id={id} spacing={3} sx={{ scrollMarginTop: { xs: 128, sm: 136, lg: 72 } }}>
      {children}
    </Stack>
  )
}

export function AdminPanel() {
  const { data: pendingPrompts = [] } = usePrompts('pending')
  const { data: sessions = [] } = useGameSessions()
  const [chosenId, setChosenId] = useState<string | null>(null)

  const selected = sessions.find((s) => s.id === chosenId) ?? defaultSession(sessions)

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Admin"
        eyebrow="Run the auction"
        lead="Create a session, add players, and start it. Each player bids with the prompt version they had when the session started."
      />

      <AdminOverview />
      <AdminJumpBar counts={{ sessions: sessions.length, review: pendingPrompts.length }} />

      <Section id="sessions">
        <SessionsPanel selectedId={selected?.id ?? null} onSelect={setChosenId} />
        {selected && <SessionRoster session={selected} />}
        {selected && selected.standings.length > 0 && <SessionStandings session={selected} />}
      </Section>

      <Section id="players">
        <PlayersPanel />
      </Section>

      <Section id="review">
      <Panel title="Review queue" slug={`${pendingPrompts.length} pending`} flush>
        {pendingPrompts.length === 0 ? (
          <Box sx={{ px: 2.5, py: 5, textAlign: 'center' }}>
            <Typography sx={{ color: 'text.secondary' }}>
              The queue is clear. New submissions land here for review.
            </Typography>
          </Box>
        ) : (
          <Stack component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {pendingPrompts.map((prompt, index) => (
              <PromptRow key={prompt.id} prompt={prompt} last={index === pendingPrompts.length - 1} />
            ))}
          </Stack>
        )}
      </Panel>
      </Section>

      <Section id="entry-form">
        <GoogleFormSourcePanel />
      </Section>
    </Stack>
  )
}
