import type { SessionSettings } from '../types'

export interface SettingsDraft {
  budget: string
  lots_count: string
  max_rounds: string
}

export const formatRange = (field: FieldSpec): string => `${field.min.toLocaleString('en-US')}–${field.max.toLocaleString('en-US')}`

export interface FieldSpec {
  key: keyof SettingsDraft
  label: string
  min: number
  max: number
}

export const FIELDS: FieldSpec[] = [
  { key: 'budget', label: 'Budget', min: 1, max: 1_000_000 },
  { key: 'lots_count', label: 'Items', min: 1, max: 500 },
  { key: 'max_rounds', label: 'Rounds per item', min: 1, max: 100 },
]

export const DEFAULT_SETTINGS: SessionSettings = { budget: 1000, lots_count: 12, max_rounds: 10 }

export function toDraft(settings: SessionSettings): SettingsDraft {
  return {
    budget: String(settings.budget),
    lots_count: String(settings.lots_count),
    max_rounds: String(settings.max_rounds),
  }
}

export function inRange(value: string, field: FieldSpec): boolean {
  const n = Number(value)
  return value.trim() !== '' && Number.isInteger(n) && n >= field.min && n <= field.max
}

/** The draft as settings, or null while any field is empty, fractional or out of range. */
export function parseDraft(draft: SettingsDraft): SessionSettings | null {
  if (!FIELDS.every((field) => inRange(draft[field.key], field))) return null
  return {
    budget: Number(draft.budget),
    lots_count: Number(draft.lots_count),
    max_rounds: Number(draft.max_rounds),
  }
}

/** Rounds a lot took on average across the games played so far (633 rounds over 205 lots). */
export const TYPICAL_ROUNDS_PER_LOT = 3

export interface CallEstimate {
  typical: number
  most: number
}

/**
 * Model calls a session will make. The first round of a lot asks every agent
 * with points left; a lot nobody bids on ends there, so every later round has a
 * leader, who is not asked. Agents with no points left or priced out sit out
 * too, which only lowers the real count. A round in which nobody asked got a
 * reply is asked again; those tries are not counted.
 */
export function estimateCalls(players: number, settings: SessionSettings): CallEstimate {
  const perLot = (rounds: number) => players + Math.max(0, players - 1) * (rounds - 1)
  return {
    typical: settings.lots_count * perLot(Math.min(TYPICAL_ROUNDS_PER_LOT, settings.max_rounds)),
    most: settings.lots_count * perLot(settings.max_rounds),
  }
}
