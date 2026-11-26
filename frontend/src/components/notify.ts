import { createContext, useContext } from 'react'

export type NoticeTone = 'done' | 'failed'

export type Notify = (message: string, tone?: NoticeTone) => void

/** Outside a provider (in isolated tests, say) notices are simply dropped. */
export const NotifyContext = createContext<Notify>(() => {})

/** Confirms an action that finished somewhere the eye may not be looking. */
export function useNotify(): Notify {
  return useContext(NotifyContext)
}
