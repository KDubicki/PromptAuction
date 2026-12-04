import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

import { apiClient } from './client'
import { getAdminToken, setAdminToken } from '../auth'
import type {
  GameStatus,
  EntryForm,
  GameSession,
  GoogleFormStatus,
  GoogleFormSyncResult,
  Player,
  PlayerDetail,
  PromptStatus,
  PromptSubmission,
  PromptVersion,
  SessionBid,
  SessionSettings,
} from '../types'

/** The server answered that the thing asked for does not exist. */
export function isNotFound(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404
}

/** The backend's `detail` message when there is one, so admins see what to fix. */
export function apiErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (!error.response) return 'Cannot reach the API server.'
  }
  return 'Something went wrong. Try again.'
}

interface LoginResult {
  token: string
  expires_at: string
}

const ADMIN_CHECK_KEY = ['auth', 'me'] as const

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (password: string) => {
      const { data } = await apiClient.post<LoginResult>('/auth/login', { password })
      return data
    },
    onSuccess: (data) => {
      setAdminToken(data.token)
      // The server just accepted this token; a check that failed before must not bounce the admin back.
      queryClient.setQueryData(ADMIN_CHECK_KEY, { status: 'ok' })
    },
  })
}

/** Asks the server whether the stored admin token still holds. */
export function useAdminCheck() {
  return useQuery({
    queryKey: ADMIN_CHECK_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string }>('/auth/me')
      return data
    },
    enabled: getAdminToken() !== null,
    retry: false,
    staleTime: 60_000,
  })
}

const fallbackPrompts: PromptSubmission[] = [
  { id: '1', player_id: 'p1', prompt_text: 'I only bid when item is shiny.', status: 'pending' },
  { id: '2', player_id: 'p2', prompt_text: 'Bid aggressively in early rounds.', status: 'accepted' },
]

export function usePrompts(statusFilter?: PromptStatus) {
  return useQuery({
    queryKey: ['prompts', statusFilter],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<PromptSubmission[]>('/prompts', {
          params: statusFilter ? { status_filter: statusFilter } : undefined,
        })
        return data
      } catch {
        return statusFilter ? fallbackPrompts.filter((p) => p.status === statusFilter) : fallbackPrompts
      }
    },
  })
}

export function useUpdatePromptStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: PromptStatus }) => {
      await apiClient.patch(`/prompts/${id}/status`, { status })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompts'] })
      queryClient.invalidateQueries({ queryKey: ['players'] })
      queryClient.invalidateQueries({ queryKey: ['game-sessions'] })
    },
  })
}

const GOOGLE_FORM_KEY = ['google-form'] as const

export function useGoogleFormStatus() {
  return useQuery({
    queryKey: GOOGLE_FORM_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<GoogleFormStatus>('/admin/google-form')
      return data
    },
    refetchInterval: 15_000,
  })
}

function useGoogleFormMutation<TVariables, TResult>(request: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: GOOGLE_FORM_KEY })
      queryClient.invalidateQueries({ queryKey: ['prompts'] })
      queryClient.invalidateQueries({ queryKey: ['entry-form'] })
      queryClient.invalidateQueries({ queryKey: ['players'] })
      queryClient.invalidateQueries({ queryKey: ['game-sessions'] })
    },
  })
}

export function useConnectGoogleForm() {
  return useGoogleFormMutation(async (url: string) => {
    const { data } = await apiClient.put<GoogleFormStatus>('/admin/google-form', { url })
    return data
  })
}

export function useSyncGoogleForm() {
  return useGoogleFormMutation(async () => {
    const { data } = await apiClient.post<GoogleFormSyncResult>('/admin/google-form/sync')
    return data
  })
}

export function useDisconnectGoogleForm() {
  return useGoogleFormMutation(async () => {
    await apiClient.delete('/admin/google-form')
  })
}

/** The connected form's public link for players, or null when none is connected. */
export function useEntryForm() {
  return useQuery({
    queryKey: ['entry-form'],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<EntryForm>('/entry-form')
        return data
      } catch {
        return null
      }
    },
  })
}

/** A running game refreshes every 3 s; otherwise a slow check still notices a game being started elsewhere. */
const LIVE_POLL_MS = 3000
const IDLE_POLL_MS = 15_000

export function useGameSessions() {
  return useQuery({
    queryKey: ['game-sessions'],
    queryFn: async () => {
      const { data } = await apiClient.get<GameSession[]>('/game-sessions')
      return data
    },
    refetchInterval: (query) => (query.state.data?.some((s) => s.status === 'running') ? LIVE_POLL_MS : IDLE_POLL_MS),
  })
}

function useRosterMutation<TVariables, TResult>(request: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] })
      queryClient.invalidateQueries({ queryKey: ['game-sessions'] })
      queryClient.invalidateQueries({ queryKey: ['prompts'] })
    },
  })
}

export function usePlayers() {
  return useQuery({
    queryKey: ['players'],
    queryFn: async () => {
      const { data } = await apiClient.get<Player[]>('/players')
      return data
    },
  })
}

export function usePlayer(id: string | null) {
  return useQuery({
    queryKey: ['players', id],
    enabled: id !== null,
    queryFn: async () => {
      const { data } = await apiClient.get<PlayerDetail>(`/players/${id}`)
      return data
    },
  })
}

export function useCreatePlayer() {
  return useRosterMutation(async (body: { name: string; email?: string; prompt_text: string }) => {
    const { data } = await apiClient.post<Player>('/players', body)
    return data
  })
}

export function useUpdatePlayer() {
  return useRosterMutation(async ({ id, ...body }: { id: string; name?: string; email?: string }) => {
    const { data } = await apiClient.patch<Player>(`/players/${id}`, body)
    return data
  })
}

export function useAddPromptVersion() {
  return useRosterMutation(async ({ id, prompt_text }: { id: string; prompt_text: string }) => {
    const { data } = await apiClient.post<PromptVersion>(`/players/${id}/versions`, { prompt_text })
    return data
  })
}

export function useDeletePlayer() {
  return useRosterMutation(async (id: string) => {
    await apiClient.delete(`/players/${id}`)
  })
}

export function useCreateGameSession() {
  return useRosterMutation(async (body: { name: string; settings?: SessionSettings }) => {
    const { data } = await apiClient.post<GameSession>('/game-sessions', body)
    return data
  })
}

export function useUpdateSessionSettings() {
  return useRosterMutation(async ({ sessionId, settings }: { sessionId: string; settings: SessionSettings }) => {
    const { data } = await apiClient.patch<GameSession>(`/game-sessions/${sessionId}`, { settings })
    return data
  })
}

export function useUpdateSessionStatus() {
  return useRosterMutation(async ({ sessionId, status }: { sessionId: string; status: GameStatus }) => {
    const { data } = await apiClient.patch<GameSession>(`/game-sessions/${sessionId}`, { status })
    return data
  })
}

export function useSessionBids(sessionId: string | null, lotNumber?: number, live = false) {
  return useQuery({
    queryKey: ['session-bids', sessionId, lotNumber],
    enabled: sessionId !== null,
    refetchInterval: live ? 3000 : false,
    queryFn: async () => {
      const { data } = await apiClient.get<SessionBid[]>(`/game-sessions/${sessionId}/bids`, {
        params: lotNumber === undefined ? undefined : { lot_number: lotNumber },
      })
      return data
    },
  })
}

export function useAddToRoster() {
  return useRosterMutation(async ({ sessionId, playerId }: { sessionId: string; playerId: string }) => {
    const { data } = await apiClient.post<GameSession>(`/game-sessions/${sessionId}/players`, { player_id: playerId })
    return data
  })
}

export function useRemoveFromRoster() {
  return useRosterMutation(async ({ sessionId, playerId }: { sessionId: string; playerId: string }) => {
    await apiClient.delete(`/game-sessions/${sessionId}/players/${playerId}`)
  })
}

export function useStartGameSession() {
  return useRosterMutation(async (sessionId: string) => {
    const { data } = await apiClient.post<GameSession>(`/game-sessions/${sessionId}/start`)
    return data
  })
}

/** The game behind a player link, as the public watch API sends it: no prompts, no start blockers. */
export function useWatchSession(token: string) {
  return useQuery({
    queryKey: ['watch', token],
    queryFn: async (): Promise<GameSession> => {
      const { data } = await apiClient.get<Omit<GameSession, 'start_blockers'>>(`/watch/${token}`)
      return { ...data, start_blockers: [] }
    },
    // A link that leads nowhere will not start leading somewhere on a retry.
    retry: (failures, error) => !isNotFound(error) && failures < 3,
    refetchInterval: (query) =>
      isNotFound(query.state.error) ? false : query.state.data?.status === 'running' ? LIVE_POLL_MS : IDLE_POLL_MS,
  })
}

export function useWatchBids(token: string, live: boolean) {
  return useQuery({
    queryKey: ['watch-bids', token],
    refetchInterval: live ? 3000 : false,
    queryFn: async () => {
      const { data } = await apiClient.get<SessionBid[]>(`/watch/${token}/bids`)
      return data
    },
  })
}
