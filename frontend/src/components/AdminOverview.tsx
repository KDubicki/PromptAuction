import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Box, Stack, Typography } from '@mui/material'

import { LiveDot } from './LiveIndicator'
import { useGameSessions, useGoogleFormStatus, usePlayers, usePrompts } from '../api/hooks'
import { pluralize } from '../plural'
import { displayType, figureType } from '../theme'
import type { GameSession, GameStatus } from '../types'

/** The admin page's sections, in page order; the overview and the jump bar both point at them. */
const ADMIN_SECTIONS = [
  { id: 'sessions', label: 'Sessions' },
  { id: 'players', label: 'Players' },
  { id: 'review', label: 'Review queue' },
  { id: 'entry-form', label: 'Entry form' },
] as const

export type AdminSection = (typeof ADMIN_SECTIONS)[number]['id']

const STATUS_WORDS: Record<GameStatus, string> = {
  running: 'running',
  paused: 'paused',
  pending: 'waiting',
  completed: 'finished',
}

function sessionMix(sessions: GameSession[]): string {
  const order: GameStatus[] = ['running', 'paused', 'pending', 'completed']
  const parts = order
    .map((status) => ({ status, count: sessions.filter((s) => s.status === status).length }))
    .filter((p) => p.count > 0)
    .map((p) => `${p.count} ${STATUS_WORDS[p.status]}`)
  return parts.length > 0 ? parts.join(' · ') : 'None yet'
}

interface TileProps {
  label: string
  value: ReactNode
  detail: string
  /** An in-page anchor or a route. */
  to: string
  /** Draws the eye: the live colour for something running, red for something broken. */
  tone?: 'live' | 'alert' | 'plain'
  /** Set the value as a word in display type rather than a figure. */
  word?: boolean
}

function Tile({ label, value, detail, to, tone = 'plain', word = false }: TileProps) {
  const route = to.startsWith('/')
  const color = tone === 'live' ? 'secondary.main' : tone === 'alert' ? 'error.main' : 'text.primary'
  return (
    <Box
      component={route ? RouterLink : 'a'}
      {...(route ? { to } : { href: to })}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
        p: { xs: 2, sm: 2.5 },
        minWidth: 0,
        color: 'text.primary',
        textDecoration: 'none',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: tone === 'plain' ? 'divider' : color,
        borderRadius: 3,
        transition: 'border-color 150ms ease, transform 150ms ease',
        '&:hover': { borderColor: tone === 'plain' ? 'text.secondary' : color, transform: 'translateY(-2px)' },
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
        {tone === 'live' && <LiveDot live />}
        <Typography variant="overline" sx={{ color: tone === 'plain' ? 'text.secondary' : color }}>
          {label}
        </Typography>
      </Stack>
      <Box
        data-figure={word ? undefined : ''}
        sx={
          word
            ? { ...displayType, fontSize: { xs: '1.5rem', sm: '1.75rem' }, overflowWrap: 'anywhere' }
            : { ...figureType(), fontSize: { xs: '2.75rem', sm: '3.25rem' }, color: tone === 'plain' ? 'text.primary' : color }
        }
      >
        {value}
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 'auto' }}>
        {detail}
      </Typography>
    </Box>
  )
}

function formatTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'never'
}

/**
 * The state of the whole operation at a glance — what is running, what waits
 * on the admin — with each tile a jump to the section that deals with it.
 */
export function AdminOverview() {
  const { data: sessions = [] } = useGameSessions()
  const { data: players = [] } = usePlayers()
  const { data: pending = [] } = usePrompts('pending')
  const { data: formStatus } = useGoogleFormStatus()

  const running = sessions.find((s) => s.status === 'running')
  const paused = sessions.find((s) => s.status === 'paused')
  const lot = running?.lots.find((l) => l.number === running.auction?.lot_number)
  const newVersions = players.filter((p) => p.pending_versions > 0).length
  const form = formStatus?.form ?? null

  return (
    <Box
      component="section"
      aria-label="Overview"
      sx={{
        display: 'grid',
        gap: { xs: 1.5, sm: 2 },
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
      }}
    >
      {running ? (
        <Tile
          label="Live now"
          value={running.name}
          word
          tone="live"
          detail={lot ? `Lot ${lot.number} of ${running.lots.length}, ${lot.item}` : 'Starting up'}
          to={`/?session=${encodeURIComponent(running.id)}`}
        />
      ) : (
        <Tile
          label="Live now"
          value={paused ? 'Paused' : 'Nothing'}
          word
          tone={paused ? 'alert' : 'plain'}
          detail={paused ? `${paused.name} waits for you to resume it` : 'Start a session to open the floor'}
          to="#sessions"
        />
      )}
      <Tile label="Sessions" value={sessions.length} detail={sessionMix(sessions)} to="#sessions" />
      <Tile
        label="Players"
        value={players.length}
        detail={newVersions > 0 ? `${pluralize(newVersions, 'player')} with a new prompt waiting` : 'Every prompt reviewed'}
        to="#players"
      />
      <Tile
        label="Review queue"
        value={pending.length}
        tone={pending.length > 0 ? 'live' : 'plain'}
        detail={pending.length > 0 ? `${pluralize(pending.length, 'prompt')} waiting for a decision` : 'The queue is clear'}
        to="#review"
      />
      <Tile
        label="Entry form"
        value={form ? 'Connected' : 'Not connected'}
        word
        tone={form?.last_error ? 'alert' : 'plain'}
        detail={
          form
            ? form.last_error
              ? 'The last sync failed'
              : `${form.imported_count} imported, synced ${formatTime(form.last_synced_at)}`
            : 'Connect a Google Form for entries'
        }
        to="#entry-form"
      />
    </Box>
  )
}

interface JumpBarProps {
  counts: Partial<Record<AdminSection, number>>
}

/** Section links that stay in reach while the admin scrolls a long page. */
export function AdminJumpBar({ counts }: JumpBarProps) {
  return (
    <Box
      component="nav"
      aria-label="Admin sections"
      sx={{
        position: 'sticky',
        top: { xs: 56, sm: 64, lg: 0 },
        zIndex: 2,
        py: 1.25,
        bgcolor: 'background.default',
        borderBottom: 1,
        borderColor: 'divider',
        display: 'flex',
        alignItems: 'center',
        gap: { xs: 2, sm: 3 },
        overflowX: 'auto',
        scrollbarWidth: 'none',
      }}
    >
      <Typography variant="overline" sx={{ color: 'text.disabled', flexShrink: 0 }}>
        Jump to
      </Typography>
      {ADMIN_SECTIONS.map((section) => (
        <Box
          key={section.id}
          component="a"
          href={`#${section.id}`}
          sx={{
            flexShrink: 0,
            color: 'text.secondary',
            textDecoration: 'none',
            fontSize: '0.9375rem',
            whiteSpace: 'nowrap',
            '&:hover': { color: 'text.primary' },
          }}
        >
          {section.label}
          {counts[section.id] !== undefined && (
            <Box component="span" data-figure sx={{ typography: 'caption', ml: 0.75, color: 'text.disabled' }}>
              {counts[section.id]}
            </Box>
          )}
        </Box>
      ))}
    </Box>
  )
}
