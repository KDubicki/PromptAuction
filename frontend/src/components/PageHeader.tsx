import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'

interface Props {
  title: string
  /** A spaced mono label above the title: where you are, or what state it is in. */
  eyebrow?: ReactNode
  /** Colour of the eyebrow; `secondary.main` marks something live. */
  eyebrowColor?: string
  /** One or two sentences under the title, at a readable measure. */
  lead?: ReactNode
  /** Controls aligned to the title's baseline on wide screens, below it on phones. */
  actions?: ReactNode
}

/**
 * The top of every page. The title is the biggest type on the page after the
 * lot on the block — 4.5rem of condensed 800 over a 1rem lead — so a glance
 * says where you are.
 */
export function PageHeader({ title, eyebrow, eyebrowColor = 'text.secondary', lead, actions }: Props) {
  return (
    <Stack
      component="header"
      direction={{ xs: 'column', md: 'row' }}
      sx={{ justifyContent: 'space-between', alignItems: { md: 'flex-end' }, gap: { xs: 2, md: 4 } }}
    >
      <Stack spacing={{ xs: 1.5, sm: 2 }} sx={{ minWidth: 0 }}>
        {eyebrow && (
          <Typography variant="overline" data-figure component="p" sx={{ color: eyebrowColor, m: 0 }}>
            {eyebrow}
          </Typography>
        )}
        <Typography variant="h1" sx={{ overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        {lead && (
          <Box sx={{ color: 'text.secondary', maxWidth: '62ch', typography: 'body1', '& p': { m: 0 }, '& p + p': { mt: 1 } }}>
            {lead}
          </Box>
        )}
      </Stack>
      {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
    </Stack>
  )
}
