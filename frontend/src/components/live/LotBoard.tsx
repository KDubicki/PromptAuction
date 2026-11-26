import { useState } from 'react'
import type React from 'react'
import { Box, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'

import { Panel } from '../Panel'
import type { Lot } from '../../types'

interface Props {
  lots: Lot[]
  currentNumber: number | null
  selectedNumber?: number
  onSelect?: (lotNumber: number) => void
}

function Result({ lot, current }: { lot: Lot; current: boolean }) {
  if (lot.status === 'sold') {
    return (
      <Stack direction="row" sx={{ gap: 1.5, alignItems: 'baseline', justifyContent: 'flex-end' }}>
        <Typography variant="body2">{lot.sold_to_name}</Typography>
        <Typography variant="caption" data-figure sx={{ color: 'primary.main', fontWeight: 500, minWidth: 40, textAlign: 'right' }}>
          {lot.price}
        </Typography>
      </Stack>
    )
  }
  if (lot.status === 'unsold') {
    return (
      <Typography variant="body2" sx={{ color: 'text.disabled' }}>
        Unsold
      </Typography>
    )
  }
  return (
    <Typography variant="body2" sx={{ color: current ? 'secondary.main' : 'text.disabled', fontWeight: current ? 600 : 400 }}>
      {current ? 'On the block' : 'Upcoming'}
    </Typography>
  )
}

type Filter = 'all' | 'required' | 'sold' | 'unsold'

const FILTERS: { value: Filter; label: string; keep: (lot: Lot) => boolean }[] = [
  { value: 'all', label: 'All', keep: () => true },
  { value: 'required', label: 'Required', keep: (lot) => lot.required },
  { value: 'sold', label: 'Sold', keep: (lot) => lot.status === 'sold' },
  { value: 'unsold', label: 'Unsold', keep: (lot) => lot.status === 'unsold' },
]

/** Below this many lots the whole board fits at a glance and filters would only add noise. */
const FILTER_FROM = 10

/** Every lot of the session and how it went; a long board can be narrowed down. */
export function LotBoard({ lots, currentNumber, selectedNumber, onSelect }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const settled = lots.filter((lot) => lot.status !== 'pending').length
  const keep = FILTERS.find((f) => f.value === filter)?.keep ?? (() => true)
  const shown = lots.filter(keep)

  return (
    <Panel title="Lots" slug={`${settled} of ${lots.length} settled`} flush>
      {lots.length >= FILTER_FROM && (
        <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={filter}
            onChange={(_, next: Filter | null) => next && setFilter(next)}
            aria-label="Show lots"
            sx={{ flexWrap: 'wrap', '& .MuiToggleButton-root': { py: 0.25, px: 1.25, textTransform: 'none', gap: 0.75 } }}
          >
            {FILTERS.map((f) => {
              const count = lots.filter(f.keep).length
              return (
                <ToggleButton key={f.value} value={f.value} aria-label={`${f.label}, ${count}`}>
                  {f.label}
                  <Box component="span" data-figure sx={{ typography: 'caption', color: 'text.secondary' }}>
                    {count}
                  </Box>
                </ToggleButton>
              )
            })}
          </ToggleButtonGroup>
        </Box>
      )}
      {shown.length === 0 && (
        <Typography variant="body2" sx={{ color: 'text.secondary', px: { xs: 2, sm: 2.5 }, py: 2 }}>
          No lots match this filter yet.
        </Typography>
      )}
      <Box component="ol" aria-label="Lots" sx={{ listStyle: 'none', m: 0, p: 0, maxHeight: 440, overflowY: 'auto' }}>
        {shown.map((lot) => {
          const current = lot.number === currentNumber && lot.status === 'pending'
          const selectable = onSelect !== undefined && (lot.status !== 'pending' || current)
          const selected = lot.number === selectedNumber
          return (
            <Box
              component="li"
              key={lot.number}
              aria-current={current ? 'true' : undefined}
              aria-selected={onSelect ? selected : undefined}
              role={selectable ? 'button' : undefined}
              tabIndex={selectable ? 0 : undefined}
              onClick={selectable ? () => onSelect(lot.number) : undefined}
              onKeyDown={
                selectable
                  ? (e: React.KeyboardEvent) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onSelect(lot.number)
                      }
                    }
                  : undefined
              }
              sx={{
                cursor: selectable ? 'pointer' : 'default',
                borderLeft: 3,
                borderLeftColor: selected ? 'text.primary' : 'transparent',
                '&:hover': selectable ? { bgcolor: 'action.hover' } : undefined,
                display: 'grid',
                gridTemplateColumns: '28px 1fr auto',
                columnGap: 1.5,
                alignItems: 'baseline',
                px: { xs: 2, sm: 2.5 },
                py: 1.25,
                borderBottom: 1,
                borderColor: 'divider',
                '&:last-of-type': { borderBottom: 0 },
                bgcolor: current ? 'action.hover' : 'transparent',
                opacity: lot.status === 'pending' && !current ? 0.7 : 1,
              }}
            >
              <Typography variant="caption" data-figure sx={{ color: 'text.secondary' }}>
                {lot.number}
              </Typography>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {lot.item}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Quality {lot.quality}, {lot.required ? 'required' : 'not required'}
                </Typography>
              </Box>
              <Result lot={lot} current={current} />
            </Box>
          )
        })}
      </Box>
    </Panel>
  )
}
