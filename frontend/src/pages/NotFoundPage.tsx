import { Box, Button, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'

import { figureType, weights } from '../theme'
import { usePageTitle } from '../usePageTitle'

export function NotFoundPage() {
  usePageTitle('Not found')
  return (
    <Stack spacing={3} sx={{ alignItems: 'flex-start', maxWidth: '56ch', py: { xs: 4, sm: 8 } }}>
      <Box
        data-figure
        sx={{
          ...figureType(weights.hair),
          fontSize: { xs: '7rem', sm: '12rem' },
          color: 'text.disabled',
          ml: '-0.06em',
        }}
      >
        404
      </Box>
      <Typography variant="h2" component="h1">
        No lot at this address
      </Typography>
      <Typography sx={{ color: 'text.secondary' }}>
        The page you asked for is not part of this auction. Head back to the floor to see what is
        on the block.
      </Typography>
      <Button component={Link} to="/" variant="contained">
        Back to the live game
      </Button>
    </Stack>
  )
}
