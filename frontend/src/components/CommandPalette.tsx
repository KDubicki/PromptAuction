import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Dialog, InputBase, Stack, Typography } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'

import { buildCommands, filterCommands, type Command } from '../commands'
import type { ThemePreference } from '../theme/useColorMode'
import type { GameSession } from '../types'

const MAX_RESULTS = 60

interface Props {
  open: boolean
  onClose: () => void
  sessions: GameSession[]
  preference: ThemePreference
  onTheme: (preference: ThemePreference) => void
}

interface Group {
  group: Command['group']
  items: Command[]
  /** Position of the group's first command in the whole list, for keyboard focus. */
  start: number
}

/** Matches in display order: groups in the order they first come up, each group's commands together. */
function groupByFirstSeen(commands: Command[]): Group[] {
  const groups: Omit<Group, 'start'>[] = []
  for (const command of commands) {
    const existing = groups.find((g) => g.group === command.group)
    if (existing) existing.items.push(command)
    else groups.push({ group: command.group, items: [command] })
  }
  return groups.map((g, i) => ({ ...g, start: groups.slice(0, i).reduce((n, prev) => n + prev.items.length, 0) }))
}

function Palette({ onClose, sessions, preference, onTheme }: Omit<Props, 'open'>) {
  const navigate = useNavigate()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const commands = useMemo(() => buildCommands(sessions, preference), [sessions, preference])
  const groups = groupByFirstSeen(filterCommands(commands, query).slice(0, MAX_RESULTS))
  const flat = groups.flatMap((g) => g.items)
  const current = Math.min(active, Math.max(0, flat.length - 1))
  const optionId = (index: number) => `${listId}-option-${index}`

  const run = (command: Command) => {
    onClose()
    if (command.action.kind === 'theme') onTheme(command.action.preference)
    else navigate(command.action.to)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (flat.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (current + step + flat.length) % flat.length
      setActive(next)
      document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' })
    } else if (event.key === 'Enter' && flat[current]) {
      event.preventDefault()
      run(flat[current])
    }
  }

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider' }}>
        <SearchIcon sx={{ color: 'text.secondary' }} />
        <InputBase
          autoFocus
          fullWidth
          value={query}
          placeholder="Jump to a page, game, agent or lot"
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          inputProps={{
            role: 'combobox',
            'aria-label': 'Search commands',
            'aria-expanded': true,
            'aria-controls': listId,
            'aria-autocomplete': 'list',
            'aria-activedescendant': flat.length > 0 ? optionId(current) : undefined,
          }}
          sx={{ fontSize: '1.125rem' }}
        />
      </Stack>

      <Box id={listId} role="listbox" aria-label="Commands" sx={{ maxHeight: '60vh', overflowY: 'auto', py: 1 }}>
        {flat.length === 0 && (
          <Typography sx={{ color: 'text.secondary', px: 2.5, py: 3 }}>Nothing matches “{query}”.</Typography>
        )}
        {groups.map(({ group, items, start }) => (
          <Box key={group} role="group" aria-label={group} sx={{ pb: 0.5 }}>
            <Typography aria-hidden variant="overline" component="div" sx={{ color: 'text.disabled', px: 2.5, pt: 1, pb: 0.5 }}>
              {group}
            </Typography>
            {items.map((command, offset) => {
              const position = start + offset
              const selected = position === current
              return (
                <Box
                  key={command.id}
                  id={optionId(position)}
                  role="option"
                  aria-selected={selected}
                  onMouseMove={() => setActive(position)}
                  onClick={() => run(command)}
                  sx={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 2,
                    mx: 1,
                    px: 1.5,
                    py: 1,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    borderLeft: 2,
                    borderColor: selected ? 'secondary.main' : 'transparent',
                    bgcolor: selected ? 'action.selected' : 'transparent',
                  }}
                >
                  <Typography sx={{ flex: 1, minWidth: 0, fontWeight: selected ? 700 : 400 }} noWrap>
                    {command.label}
                  </Typography>
                  {command.hint && (
                    <Typography variant="caption" sx={{ color: 'text.secondary', flexShrink: 0 }} noWrap>
                      {command.hint}
                    </Typography>
                  )}
                </Box>
              )
            })}
          </Box>
        ))}
      </Box>

      <Stack
        direction="row"
        sx={{ gap: 2, px: 2.5, py: 1.25, borderTop: 1, borderColor: 'divider', color: 'text.disabled', display: { xs: 'none', sm: 'flex' } }}
      >
        <Typography variant="caption">↑ ↓ to move</Typography>
        <Typography variant="caption">Enter to open</Typography>
        <Typography variant="caption">Esc to close</Typography>
      </Stack>
    </>
  )
}

/**
 * One box to get anywhere: type a few letters of a page, a game, an agent or
 * a lot, and Enter takes you there. Opens on ⌘K or Ctrl K from any page.
 */
export function CommandPalette({ open, ...rest }: Props) {
  return (
    <Dialog
      open={open}
      onClose={rest.onClose}
      fullWidth
      maxWidth="sm"
      aria-label="Command palette"
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' } }}
      slotProps={{ paper: { sx: { mt: { xs: 2, sm: '12vh' }, mx: 2, width: 'calc(100% - 32px)' } } }}
    >
      {open && <Palette {...rest} />}
    </Dialog>
  )
}
