import { useEffect, useState } from 'react'
import { Button } from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import LinkIcon from '@mui/icons-material/Link'

type Copy = 'idle' | 'copied' | 'failed'

/** How long the button confirms the copy before it goes back to its label. */
const CONFIRM_MS = 2000

/** The link a player opens: their game by its secret token, at the lot and agent the admin was looking at. Shared with the sessions list. */
// eslint-disable-next-line react-refresh/only-export-components
export function playerLink(shareToken: string, params: { lot?: string | null; agent?: string | null } = {}): string {
  const query = new URLSearchParams()
  if (params.lot) query.set('lot', params.lot)
  if (params.agent) query.set('agent', params.agent)
  const search = query.toString()
  return `${window.location.origin}/watch/${encodeURIComponent(shareToken)}${search ? `?${search}` : ''}`
}

/** Copies the player link for the lot and followed agent that are on screen. */
export function CopyViewLink({ shareToken }: { shareToken: string }) {
  const [state, setState] = useState<Copy>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    const current = new URLSearchParams(window.location.search)
    try {
      await navigator.clipboard.writeText(playerLink(shareToken, { lot: current.get('lot'), agent: current.get('agent') }))
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <Button
      variant="outlined"
      size="small"
      onClick={() => void copy()}
      startIcon={state === 'copied' ? <CheckIcon /> : <LinkIcon />}
      aria-live="polite"
      sx={{ height: 40, flexShrink: 0 }}
    >
      {state === 'copied' ? 'Link copied' : state === 'failed' ? 'Copy failed' : 'Copy player link'}
    </Button>
  )
}
