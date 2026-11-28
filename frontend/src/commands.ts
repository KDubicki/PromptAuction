import { watchableSessions } from './liveGame'
import type { ThemePreference } from './theme/useColorMode'
import type { GameSession, GameStatus, Lot } from './types'

export type CommandAction = { kind: 'go'; to: string } | { kind: 'theme'; preference: ThemePreference }

export interface Command {
  id: string
  group: 'Pages' | 'Admin' | 'Games' | 'Agents' | 'Lots' | 'Theme'
  label: string
  /** A quiet note on the right: a status, a price, the game it belongs to. */
  hint?: string
  /** Extra words a search should find this by. */
  keywords?: string
  action: CommandAction
}

const STATUS: Record<GameStatus, string> = {
  running: 'Live',
  paused: 'Paused',
  completed: 'Finished',
  pending: 'Not started',
}

const PAGES: Command[] = [
  { id: 'page:live', group: 'Pages', label: 'Live game', keywords: 'home watch auction', action: { kind: 'go', to: '/' } },
  { id: 'page:admin', group: 'Pages', label: 'Admin', keywords: 'manage sessions', action: { kind: 'go', to: '/admin' } },
  { id: 'page:leaderboard', group: 'Pages', label: 'Leaderboard', keywords: 'ranking wins', action: { kind: 'go', to: '/leaderboard' } },
  { id: 'page:submit', group: 'Pages', label: 'Submit prompt', keywords: 'enter form status', action: { kind: 'go', to: '/submit' } },
]

const ADMIN: Command[] = [
  { id: 'admin:sessions', group: 'Admin', label: 'Sessions', keywords: 'new session create start', action: { kind: 'go', to: '/admin#sessions' } },
  { id: 'admin:players', group: 'Admin', label: 'Players', keywords: 'prompt versions', action: { kind: 'go', to: '/admin#players' } },
  { id: 'admin:review', group: 'Admin', label: 'Review queue', keywords: 'accept reject pending', action: { kind: 'go', to: '/admin#review' } },
  { id: 'admin:form', group: 'Admin', label: 'Entry form', keywords: 'google form sync', action: { kind: 'go', to: '/admin#entry-form' } },
]

const THEMES: { preference: ThemePreference; label: string }[] = [
  { preference: 'light', label: 'Light theme' },
  { preference: 'dark', label: 'Dark theme' },
  { preference: 'system', label: 'Follow the system theme' },
]

function lotHint(lot: Lot, live: boolean): string {
  if (live) return 'On the block'
  if (lot.status === 'sold') return `${lot.sold_to_name} for ${lot.price}`
  return 'Unsold'
}

/**
 * Everything the palette can do right now: every page, every game worth
 * opening, and — for the game in focus — its agents and settled lots.
 */
export function buildCommands(sessions: GameSession[], preference: ThemePreference): Command[] {
  const games = watchableSessions(sessions)
  const focus = games[0]
  const commands: Command[] = [...PAGES, ...ADMIN]

  for (const game of games) {
    commands.push({
      id: `game:${game.id}`,
      group: 'Games',
      label: game.name,
      hint: STATUS[game.status],
      keywords: game.status === 'completed' ? 'replay' : 'watch',
      action: { kind: 'go', to: `/?session=${encodeURIComponent(game.id)}` },
    })
  }

  if (focus) {
    const base = `/?session=${encodeURIComponent(focus.id)}`
    for (const entry of focus.roster) {
      commands.push({
        id: `agent:${focus.id}:${entry.player_ref}`,
        group: 'Agents',
        label: `Follow ${entry.name}`,
        hint: focus.name,
        keywords: entry.name,
        action: { kind: 'go', to: `${base}&agent=${encodeURIComponent(entry.player_ref)}` },
      })
    }
    const liveNumber = focus.status !== 'completed' ? (focus.auction?.lot_number ?? null) : null
    for (const lot of focus.lots) {
      const live = lot.number === liveNumber
      if (lot.status === 'pending' && !live) continue
      commands.push({
        id: `lot:${focus.id}:${lot.number}`,
        group: 'Lots',
        label: `Lot ${lot.number}: ${lot.item}`,
        hint: lotHint(lot, live),
        keywords: `${focus.name} lot ${lot.number}`,
        action: { kind: 'go', to: `${base}&lot=${lot.number}` },
      })
    }
  }

  for (const theme of THEMES) {
    commands.push({
      id: `theme:${theme.preference}`,
      group: 'Theme',
      label: theme.label,
      hint: theme.preference === preference ? 'Current' : undefined,
      keywords: 'theme colour color mode appearance',
      action: { kind: 'theme', preference: theme.preference },
    })
  }

  return commands
}

/** Groups shown before anything is typed; lots only come up when searched for. */
const BROWSABLE = new Set<Command['group']>(['Pages', 'Admin', 'Games', 'Agents', 'Theme'])

/**
 * Commands matching every word typed, anywhere in their name, note or
 * keywords. Labels that start with the query come first; ties keep the
 * built order.
 */
export function filterCommands(commands: Command[], query: string): Command[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return commands.filter((c) => BROWSABLE.has(c.group))
  const head = words.join(' ')
  return commands
    .filter((c) => {
      const haystack = `${c.label} ${c.hint ?? ''} ${c.group} ${c.keywords ?? ''}`.toLowerCase()
      return words.every((word) => haystack.includes(word))
    })
    .map((command, index) => ({ command, index, leads: command.label.toLowerCase().startsWith(head) ? 0 : 1 }))
    .sort((a, b) => a.leads - b.leads || a.index - b.index)
    .map(({ command }) => command)
}

/** The palette's shortcut as this platform writes it. */
export function paletteShortcut(platform: string = typeof navigator !== 'undefined' ? navigator.platform : ''): string {
  return /Mac|iPhone|iPad/.test(platform) ? '⌘K' : 'Ctrl K'
}
