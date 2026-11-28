import { useCallback, useState } from 'react'

function read<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const stored = window.localStorage.getItem(key)
    return allowed.includes(stored as T) ? (stored as T) : fallback
  } catch {
    return fallback
  }
}

/**
 * A choice among a few named options that outlives the visit, such as how a
 * list is laid out. Anything stored that is not one of the options is ignored.
 */
export function useStoredState<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => read(key, fallback, allowed))

  const update = useCallback(
    (next: T) => {
      setValue(next)
      try {
        window.localStorage.setItem(key, next)
      } catch {
        // Private browsing — the choice holds for this visit only.
      }
    },
    [key],
  )

  return [value, update]
}
