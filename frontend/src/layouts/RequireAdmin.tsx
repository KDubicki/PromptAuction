import { useEffect, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Box, Button, Card, CircularProgress, Stack, Typography } from '@mui/material'
import { isAxiosError } from 'axios'

import { apiErrorMessage, useAdminCheck } from '../api/hooks'
import { clearAdminToken, getAdminToken } from '../auth'

function FullPage({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh', bgcolor: 'background.default', px: 2 }}>
      {children}
    </Box>
  )
}

/** Lets the admin area render only for a token the server still accepts. */
export function RequireAdmin() {
  const { pathname, search } = useLocation()
  const check = useAdminCheck()
  const queryClient = useQueryClient()
  const hasToken = getAdminToken() !== null
  const turnedDown = isAxiosError(check.error) && check.error.response?.status === 401

  // Only the server saying no ends the login; a backend that is down or slow keeps the token.
  useEffect(() => {
    if (turnedDown) {
      clearAdminToken()
      queryClient.clear()
    }
  }, [turnedDown, queryClient])

  if (!hasToken || turnedDown) {
    return <Navigate to={'/login?next=' + encodeURIComponent(pathname + search)} replace />
  }
  // Once the token has been accepted, a failed refetch (tab focus while the backend restarts) changes nothing.
  if (check.data) return <Outlet />
  if (check.isError) {
    return (
      <FullPage>
        <Card sx={{ px: { xs: 2, sm: 4 }, py: { xs: 4, sm: 6 } }}>
          <Stack spacing={2} sx={{ alignItems: 'flex-start', maxWidth: 560 }}>
            <Typography variant="h4" component="h2">
              Can't check your login
            </Typography>
            <Typography sx={{ color: 'text.secondary' }}>
              {apiErrorMessage(check.error)} Check that the backend is running, then try again.
            </Typography>
            <Button variant="outlined" onClick={() => void check.refetch()} disabled={check.isFetching}>
              {check.isFetching ? 'Retrying…' : 'Try again'}
            </Button>
          </Stack>
        </Card>
      </FullPage>
    )
  }
  return (
    <FullPage>
      <CircularProgress aria-label="Checking your login" />
    </FullPage>
  )
}
