import { useEffect } from 'react'

const APP = 'PromptAuction'

/** Names the browser tab after what the page shows, so a pinned tab says what is going on. */
export function usePageTitle(title: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : APP
  }, [title])
}
