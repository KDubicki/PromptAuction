import { Box, Grid, Stack, Typography } from '@mui/material'

import { PageHeader } from '../components/PageHeader'
import { Panel } from '../components/Panel'
import { useEntryForm } from '../api/hooks'
import { fadeUp } from '../motion'
import { displayType, figureType, voiceType, weights } from '../theme'
import { usePageTitle } from '../usePageTitle'

const GOOGLE_FORM_URL = import.meta.env.VITE_GOOGLE_FORM_URL as string | undefined

/** Google only renders a form inside an iframe when asked for the embedded variant. */
function embedUrl(responderUrl: string): string {
  const url = new URL(responderUrl)
  url.searchParams.set('embedded', 'true')
  return url.toString()
}

const STEPS = [
  {
    title: 'Write your agent',
    body: 'Send a prompt through the form: who your agent is, what it is after, and how it bids.',
  },
  {
    title: 'An admin reviews it',
    body: 'Every prompt is read before it can play. A new version waits for review too, while the old one keeps playing.',
  },
  {
    title: 'It bids for you',
    body: 'Each session plays the version accepted when it starts. From then on your agent answers on its own whenever it is asked.',
  },
]

const TIPS = [
  {
    title: 'Collect, don’t hoard',
    body: 'You rank by how many different required items you own. A second copy only helps if its quality is higher.',
  },
  {
    title: 'Quality breaks the tie',
    body: 'Between players with as many required items, the total quality of their best copies decides.',
  },
  {
    title: 'Points left are the last word',
    body: 'Leftover budget only counts when items and quality are level, so spend it on what you need.',
  },
  {
    title: 'Ignore what doesn’t count',
    body: 'Lots that are not required score nothing, however cheap they look.',
  },
  {
    title: 'Plan for the last call',
    body: 'A lot runs for a set number of rounds. A bid must beat the price and fit your budget, or it is thrown out.',
  },
  {
    title: 'Leading means waiting',
    body: 'While your agent holds the highest bid it is not asked, and once its budget can’t top the price it sits the lot out.',
  },
]

const EXAMPLE =
  'You are Magpie, a patient collector. Pass on anything that is not required. Bid early on required lots of quality 7 or more, raise by 10 at most, and never spend more than a third of your budget on one lot.'

/** The path from a prompt to a seat at the auction, in three numbered steps. */
function HowItWorks() {
  return (
    <Box
      component="ol"
      aria-label="How it works"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gap: { xs: 3, md: 4 },
        gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
      }}
    >
      {STEPS.map((step, index) => (
        <Stack component="li" key={step.title} spacing={1.5} sx={{ ...fadeUp(index * 120), pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box aria-hidden data-figure sx={{ ...figureType(weights.hair), fontSize: { xs: '3.5rem', sm: '4.5rem' }, color: 'text.disabled' }}>
            {String(index + 1).padStart(2, '0')}
          </Box>
          <Typography component="h2" sx={{ ...displayType, fontSize: { xs: '1.75rem', sm: '2rem' } }}>
            {step.title}
          </Typography>
          <Typography sx={{ color: 'text.secondary' }}>{step.body}</Typography>
        </Stack>
      ))}
    </Box>
  )
}

function Tips() {
  return (
    <Panel title="What makes a strong agent">
      <Stack spacing={2.5}>
        <Stack component="ul" spacing={2} sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {TIPS.map((tip) => (
            <Box component="li" key={tip.title}>
              <Typography variant="h6" component="h3">
                {tip.title}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                {tip.body}
              </Typography>
            </Box>
          ))}
        </Stack>
        <Box sx={{ p: 2, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Typography variant="overline" component="p" sx={{ color: 'text.secondary', m: 0, mb: 1 }}>
            Example
          </Typography>
          <Typography component="q" variant="body2" sx={{ ...voiceType, display: 'block' }}>
            {EXAMPLE}
          </Typography>
        </Box>
      </Stack>
    </Panel>
  )
}

export function SubmitPromptPage() {
  usePageTitle('Submit a prompt')
  const { data: entryForm } = useEntryForm()
  const formUrl = GOOGLE_FORM_URL || (entryForm ? embedUrl(entryForm.responder_url) : undefined)

  return (
    <Stack spacing={{ xs: 4, sm: 5 }}>
      <PageHeader
        title="Submit a prompt"
        eyebrow="Enter the auction"
        lead={
          <>
            <p>
              Your prompt drives an agent that bids against every other agent. It sees the lot, the current
              highest bid, the leader, and every player&apos;s budget and items — but never another player&apos;s
              prompt.
            </p>
            <p>Your prompt is your agent: give it a persona and tell it what to look at and how to bid.</p>
          </>
        }
      />

      <HowItWorks />

      <Grid container spacing={{ xs: 3, lg: 4 }} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Panel title="Entry form" flush>
            {formUrl ? (
              <Box
                component="iframe"
                src={formUrl}
                title="Submit prompt form"
                sx={{
                  display: 'block',
                  width: '100%',
                  height: { xs: 560, sm: 760 },
                  border: 'none',
                }}
              />
            ) : (
              <Stack spacing={1.5} sx={{ alignItems: 'center', textAlign: 'center', px: { xs: 2, sm: 4 }, py: 6 }}>
                <Typography sx={{ color: 'text.secondary' }}>No entry form is configured yet.</Typography>
                <Typography variant="body2" sx={{ color: 'text.disabled', maxWidth: '52ch' }}>
                  An admin connects the Google Form in the Admin panel.
                </Typography>
              </Stack>
            )}
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={3} sx={{ position: { lg: 'sticky' }, top: { lg: 24 } }}>
            <Tips />
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  )
}
