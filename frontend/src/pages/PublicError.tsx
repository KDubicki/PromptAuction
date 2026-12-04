import { Button, Stack, Typography } from '@mui/material'

/** What a player sees when a public page crashes: no stack, no way into the admin side. */
export function PublicError() {
  return (
    <Stack spacing={2.5} role="alert" sx={{ alignItems: 'flex-start', maxWidth: '56ch', py: { xs: 4, sm: 8 } }}>
      <Typography variant="h2" component="h1">
        Something went wrong on this page.
      </Typography>
      <Button variant="contained" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </Stack>
  )
}
