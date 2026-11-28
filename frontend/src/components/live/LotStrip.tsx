import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Box, Button, Stack, Typography } from '@mui/material'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'

import { summarizeLots } from '../../liveGame'
import { growUp } from '../../motion'
import { initials } from '../../replay'
import type { Lot } from '../../types'

interface Props {
  lots: Lot[]
  selected: number
  /** The lot on the block right now, if the auction is still going. */
  liveNumber: number | null
  /** What the lot on the block stands at, so its bar can rise as the bidding does. */
  livePrice?: number
  /** Lots bought by the agent being followed are marked. */
  followedRef: string | null
  onSelect: (lotNumber: number) => void
  onLive?: () => void
  /** Keyboard shortcuts the page offers, shown where a keyboard is likely. */
  keyHint?: string
}

/** Row heights of every column, so the bars share one baseline and the average rule can sit on it. */
const PRICE_ROW = 16
const BAR_MAX = 96
const NUMBER_ROW = 18
const BUYER_ROW = 16
const ROW_GAP = 4
const BASELINE = BUYER_ROW + ROW_GAP + NUMBER_ROW + ROW_GAP

function tileLabel(lot: Lot, live: boolean, livePrice: number): string {
  const head = `Lot ${lot.number}, ${lot.item}, quality ${lot.quality}${lot.required ? ', required' : ''}`
  if (live) return `${head}, on the block now${livePrice > 0 ? ` at ${livePrice}` : ''}`
  if (lot.status === 'sold') return `${head}, sold to ${lot.sold_to_name} for ${lot.price}`
  if (lot.status === 'unsold') return `${head}, unsold`
  return `${head}, upcoming`
}

function runLine(lots: Lot[]): string {
  const run = summarizeLots(lots)
  const parts = [`${run.sold} sold`, `${run.unsold} unsold`, `${run.toGo} to go`]
  if (run.spent > 0) parts.push(`${run.spent} spent`)
  return parts.join(' · ')
}

/**
 * The whole session as a price chart: one column per lot, its bar as tall as
 * the price it went for, the live lot rising with the bidding. Picking a
 * column replays that lot.
 */
export function LotStrip({ lots, selected, liveNumber, livePrice = 0, followedRef, onSelect, onLive, keyHint }: Props) {
  const selectedRef = useRef<HTMLButtonElement | null>(null)
  const run = summarizeLots(lots)
  const maxPrice = Math.max(1, livePrice, ...lots.map((l) => l.price ?? 0))
  const scale = (price: number) => Math.round((price / maxPrice) * BAR_MAX)
  const reachable = (lot: Lot) => lot.status !== 'pending' || lot.number === liveNumber
  const lastReachable = lots.filter(reachable).at(-1)?.number ?? 1

  useEffect(() => {
    selectedRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [selected])

  const step = (delta: number) => {
    const next = Math.min(lastReachable, Math.max(1, selected + delta))
    if (next !== selected) onSelect(next)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      step(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      step(-1)
    }
  }

  const viewingPast = liveNumber !== null && selected !== liveNumber

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1.5, flexWrap: 'wrap', minWidth: 0 }}>
          <Typography variant="h6" component="h2">
            Lots
          </Typography>
          <Typography variant="overline" data-figure sx={{ color: 'text.secondary' }}>
            {runLine(lots)}
          </Typography>
        </Stack>
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
          {keyHint && (
            <Typography
              variant="caption"
              sx={{ display: 'none', color: 'text.secondary', mr: 1, '@media (hover: hover) and (min-width: 900px)': { display: 'block' } }}
            >
              {keyHint}
            </Typography>
          )}
          {viewingPast && onLive && (
            <Button size="small" variant="contained" color="secondary" onClick={onLive}>
              Back to live
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            aria-label="Previous lot"
            onClick={() => step(-1)}
            disabled={selected <= 1}
            sx={{ minWidth: 40, px: 1 }}
          >
            <ChevronLeftIcon fontSize="small" />
          </Button>
          <Button
            size="small"
            variant="outlined"
            aria-label="Next lot"
            onClick={() => step(1)}
            disabled={selected >= lastReachable}
            sx={{ minWidth: 40, px: 1 }}
          >
            <ChevronRightIcon fontSize="small" />
          </Button>
        </Stack>
      </Stack>

      <Box sx={{ overflowX: 'auto', pb: 1, scrollbarWidth: 'thin' }}>
        <Box
          role="toolbar"
          aria-label="Lots of this session"
          onKeyDown={onKeyDown}
          sx={{ position: 'relative', display: 'flex', gap: '4px', minWidth: 'min-content' }}
        >
          {run.sold >= 2 && run.average !== null && (
            <Box
              aria-hidden
              data-testid="average-price"
              sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: BASELINE + scale(run.average),
                borderTop: '1px dashed',
                borderColor: 'text.disabled',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            >
              <Typography
                variant="caption"
                data-figure
                sx={{ position: 'absolute', right: 0, bottom: 2, px: 0.5, color: 'text.secondary', bgcolor: 'background.paper' }}
              >
                avg {run.average}
              </Typography>
            </Box>
          )}

          {lots.map((lot) => {
            const live = lot.number === liveNumber
            const isSelected = lot.number === selected
            const followedBuy = followedRef !== null && lot.sold_to === followedRef
            const sold = lot.status === 'sold'
            const height = sold ? Math.max(6, scale(lot.price ?? 0)) : live ? Math.max(4, scale(livePrice)) : 0
            return (
              <Box
                key={lot.number}
                component="button"
                type="button"
                ref={isSelected ? selectedRef : undefined}
                aria-label={tileLabel(lot, live, livePrice)}
                aria-pressed={isSelected}
                disabled={!reachable(lot)}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onSelect(lot.number)}
                sx={{
                  flex: '1 1 0',
                  minWidth: 34,
                  maxWidth: 96,
                  display: 'grid',
                  gridTemplateRows: `${PRICE_ROW}px ${BAR_MAX}px ${NUMBER_ROW}px ${BUYER_ROW}px`,
                  rowGap: `${ROW_GAP}px`,
                  justifyItems: 'stretch',
                  p: 0,
                  pt: 0.75,
                  font: 'inherit',
                  color: 'text.primary',
                  bgcolor: isSelected ? 'action.selected' : 'transparent',
                  border: 0,
                  borderRadius: 1.5,
                  cursor: 'pointer',
                  opacity: lot.required || lot.status === 'pending' ? 1 : 0.62,
                  transition: 'background-color 150ms ease',
                  '&:hover:not(:disabled)': { bgcolor: isSelected ? 'action.selected' : 'action.hover' },
                  '&:disabled': { cursor: 'default' },
                }}
              >
                <Typography
                  variant="caption"
                  data-figure
                  sx={{
                    fontSize: '0.6875rem',
                    lineHeight: `${PRICE_ROW}px`,
                    textAlign: 'center',
                    color: live ? 'secondary.main' : sold ? 'text.primary' : 'text.disabled',
                    fontWeight: live || isSelected ? 700 : 400,
                  }}
                >
                  {sold ? lot.price : live ? livePrice : lot.status === 'unsold' ? '—' : ''}
                </Typography>

                <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', px: '18%' }}>
                  {sold || live ? (
                    <Box
                      aria-hidden
                      sx={{
                        width: '100%',
                        height,
                        borderRadius: '3px 3px 1px 1px',
                        ...(live
                          ? { border: 2, borderColor: 'secondary.main', bgcolor: 'action.selected', transition: 'height 500ms ease' }
                          : { bgcolor: 'primary.main', opacity: isSelected ? 1 : 0.8, ...growUp(Math.min(lot.number, 40) * 25) }),
                      }}
                    />
                  ) : (
                    <Box
                      aria-hidden
                      sx={{
                        width: '100%',
                        height: lot.status === 'unsold' ? 8 : 3,
                        borderRadius: '2px',
                        ...(lot.status === 'unsold'
                          ? { border: '1px dashed', borderColor: 'text.disabled' }
                          : { bgcolor: 'divider' }),
                      }}
                    />
                  )}
                </Box>

                <Typography
                  variant="caption"
                  data-figure
                  sx={{
                    lineHeight: `${NUMBER_ROW}px`,
                    textAlign: 'center',
                    color: live ? 'secondary.main' : isSelected ? 'text.primary' : 'text.secondary',
                    fontWeight: live || isSelected ? 700 : 400,
                  }}
                >
                  {lot.number}
                </Typography>

                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  {live && (
                    <Typography variant="caption" sx={{ fontSize: '0.625rem', lineHeight: `${BUYER_ROW}px`, color: 'secondary.main', fontWeight: 700 }}>
                      Live
                    </Typography>
                  )}
                  {sold && (
                    <Typography
                      variant="caption"
                      sx={{
                        fontSize: '0.625rem',
                        lineHeight: `${BUYER_ROW}px`,
                        px: 0.5,
                        borderRadius: 0.5,
                        color: followedBuy ? 'secondary.contrastText' : 'text.secondary',
                        bgcolor: followedBuy ? 'secondary.main' : 'transparent',
                      }}
                    >
                      {initials(lot.sold_to_name ?? '')}
                    </Typography>
                  )}
                </Box>
              </Box>
            )
          })}
        </Box>
      </Box>
    </Stack>
  )
}
