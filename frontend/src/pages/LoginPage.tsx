import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Box, Button, Stack, TextField } from '@mui/material'
import { isAxiosError } from 'axios'

import { apiErrorMessage, useLogin } from '../api/hooks'
import { getAdminToken } from '../auth'
import { PageHeader } from '../components/PageHeader'
import { Panel } from '../components/Panel'
import { usePageTitle } from '../usePageTitle'

/** Only a path on this site: `//host` and full URLs would hand the admin to someone else. */
function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

function loginError(error: unknown): string {
  const status = isAxiosError(error) ? error.response?.status : undefined
  if (status === 401) return 'Wrong password'
  if (status === 429) return 'Too many tries. Wait a minute and try again.'
  return apiErrorMessage(error)
}

export function LoginPage() {
  usePageTitle('Log in')
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const login = useLogin()
  const [password, setPassword] = useState('')

  // Already logged in, or just now: the stored token is the one signal for both.
  if (getAdminToken() !== null) return <Navigate to={next} replace />

  const error = login.error ? loginError(login.error) : null

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', px: { xs: 2, sm: 3 }, py: { xs: 6, sm: 10 } }}>
      <Stack spacing={{ xs: 4, sm: 5 }} sx={{ maxWidth: 480, mx: 'auto' }}>
        <PageHeader
          title="Log in"
          eyebrow="Admin"
          lead="Running games, reviewing prompts and managing players need the admin password."
        />
        <Panel title="Admin access">
          <Stack
            component="form"
            spacing={2}
            onSubmit={(event) => {
              event.preventDefault()
              login.mutate(password)
            }}
          >
            <TextField
              type="password"
              label="Admin password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={error !== null}
              helperText={error}
            />
            <Button type="submit" variant="contained" disabled={!password || login.isPending}>
              Log in
            </Button>
          </Stack>
        </Panel>
      </Stack>
    </Box>
  )
}
