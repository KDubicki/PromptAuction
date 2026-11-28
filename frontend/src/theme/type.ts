import { fonts, weights } from './tokens'

/**
 * The display register: Bricolage Grotesque at 800, condensed, set tight.
 * For lot names, winners and page titles — anything read from across a room.
 */
export const displayType = {
  fontFamily: fonts.display,
  fontWeight: weights.heavy,
  fontStretch: '75%',
  letterSpacing: '-0.04em',
  lineHeight: 0.9,
} as const

/**
 * A figure set large: JetBrains Mono at a hairline weight, so a 10rem price
 * reads as a number rather than a block. Tabular, so it does not jitter as
 * it counts.
 */
export function figureType(weight: number = weights.thin) {
  return {
    fontFamily: fonts.data,
    fontWeight: weight,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '-0.05em',
    lineHeight: 0.85,
  } as const
}

/**
 * The agents' own words — a reason, a quoted prompt — in JetBrains Mono's
 * true italic, so a model's voice never passes for the interface's.
 */
export const voiceType = {
  fontFamily: fonts.data,
  fontStyle: 'italic',
  fontWeight: 300,
  letterSpacing: '-0.01em',
} as const

/** Small figures inside running text: mono at a readable weight. */
export const inlineFigureType = {
  fontFamily: fonts.data,
  fontWeight: weights.regular,
  fontVariantNumeric: 'tabular-nums',
} as const
