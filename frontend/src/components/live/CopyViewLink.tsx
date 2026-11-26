import { useEffect, useState } from 'react'
import { Button } from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import LinkIcon from '@mui/icons-material/Link'

type Copy = 'idle' | 'copied' | 'failed'

/** How long the button confirms the copy before it goes back to its label. */
const CONFIRM_MS = 2000

/**
 * Copies a link to exactly what is on screen: the session, plus the lot and
 * followed agent when there are any. The session is always pinned so the
 * link keeps working after a newer game starts.
 */
export function CopyViewLink({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<Copy>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    const url = new URL(window.location.href)
    url.searchParams.set('session', sessionId)
    try {
      await navigator.clipboard.writeText(url.toString())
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
      {state === 'copied' ? 'Link copied' : state === 'failed' ? 'Copy failed' : 'Copy link'}
    </Button>
  )
}
