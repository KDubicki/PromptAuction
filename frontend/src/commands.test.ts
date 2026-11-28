import { describe, expect, it } from 'vitest'

import { buildCommands, filterCommands, paletteShortcut } from './commands'
import { liveSession, lot } from './test/liveFixtures'

const live = liveSession()
const finished = liveSession({ id: 'old', name: 'Tuesday league', status: 'completed', started_at: '2026-11-01T10:00:00' })

describe('buildCommands', () => {
  it('offers every page and admin section, each game, and the agents and settled lots of the game in focus', () => {
    const commands = buildCommands([finished, live], 'system')
    const byId = (id: string) => commands.find((c) => c.id === id)

    expect(commands.filter((c) => c.group === 'Pages').map((c) => c.label)).toEqual(['Live game', 'Admin', 'Leaderboard', 'Submit prompt'])
    expect(byId('admin:review')?.action).toEqual({ kind: 'go', to: '/admin#review' })
    expect(commands.filter((c) => c.group === 'Games').map((c) => `${c.label} (${c.hint})`)).toEqual(['Evening match (Live)', 'Tuesday league (Finished)'])
    expect(byId('agent:s1:p2')).toMatchObject({ label: 'Follow Kestrel', action: { kind: 'go', to: '/?session=s1&agent=p2' } })
    expect(commands.filter((c) => c.group === 'Lots').map((c) => `${c.label}: ${c.hint}`)).toEqual([
      'Lot 1: Unicorn Horn: Kestrel for 40',
      'Lot 2: Golem Core: On the block',
    ])
    expect(byId('theme:system')?.hint).toBe('Current')
    expect(byId('theme:dark')).toMatchObject({ hint: undefined, action: { kind: 'theme', preference: 'dark' } })
  })

  it('lists unsold lots and replays of a finished game, and nothing game-specific without games', () => {
    const done = liveSession({ status: 'completed', lots: [lot({ number: 1, status: 'unsold' })] })
    const commands = buildCommands([done], 'dark')
    expect(commands.find((c) => c.group === 'Lots')?.hint).toBe('Unsold')
    expect(commands.find((c) => c.group === 'Games')?.keywords).toBe('replay')

    expect(buildCommands([], 'dark').some((c) => ['Games', 'Agents', 'Lots'].includes(c.group))).toBe(false)
  })
})

describe('filterCommands', () => {
  const commands = buildCommands([live], 'light')

  it('browses everything but lots before anything is typed', () => {
    const groups = new Set(filterCommands(commands, '  ').map((c) => c.group))
    expect([...groups]).toEqual(['Pages', 'Admin', 'Games', 'Agents', 'Theme'])
  })

  it('needs every word to match, in the name, note or keywords', () => {
    expect(filterCommands(commands, 'golem').map((c) => c.label)).toEqual(['Lot 2: Golem Core'])
    expect(filterCommands(commands, 'follow kes').map((c) => c.label)).toEqual(['Follow Kestrel'])
    expect(filterCommands(commands, 'accept').map((c) => c.label)).toEqual(['Review queue'])
    expect(filterCommands(commands, 'zzz')).toEqual([])
  })

  it('puts names that start with the query first', () => {
    expect(filterCommands(commands, 'lead')[0].label).toBe('Leaderboard')
  })
})

describe('paletteShortcut', () => {
  it('writes the shortcut the way the platform does', () => {
    expect(paletteShortcut('MacIntel')).toBe('⌘K')
    expect(paletteShortcut('Win32')).toBe('Ctrl K')
    expect(paletteShortcut()).toBe('Ctrl K')
  })
})
