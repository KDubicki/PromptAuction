import { describe, expect, it } from 'vitest'

import { buildTheme } from './index'
import { fonts, palette, weights } from './tokens'
import { displayType, figureType, inlineFigureType, voiceType } from './type'

const BANNED = /\b(Inter|Roboto|Open Sans|Lato|Archivo|IBM Plex|system-ui|-apple-system|Segoe UI)\b/

describe('buildTheme', () => {
  it('builds the dark console palette', () => {
    const theme = buildTheme('dark')
    expect(theme.palette.mode).toBe('dark')
    expect(theme.palette.background.default).toBe(palette.dark.vault)
    expect(theme.palette.background.paper).toBe(palette.dark.rostrum)
    expect(theme.palette.primary.main).toBe(palette.dark.brass)
    expect(theme.palette.secondary.main).toBe(palette.dark.signal)
  })

  it('builds the light console palette', () => {
    const theme = buildTheme('light')
    expect(theme.palette.mode).toBe('light')
    expect(theme.palette.background.default).toBe(palette.light.vault)
    expect(theme.palette.primary.main).toBe(palette.light.brass)
  })

  it('sets every word in Bricolage Grotesque and every figure in JetBrains Mono', () => {
    const theme = buildTheme('dark')
    for (const variant of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'body1', 'body2', 'button'] as const) {
      expect(theme.typography[variant].fontFamily ?? theme.typography.fontFamily).toMatch(/^"Bricolage Grotesque"/)
    }
    expect(theme.typography.overline.fontFamily).toMatch(/^"JetBrains Mono"/)
    expect(theme.typography.caption.fontFamily).toMatch(/^"JetBrains Mono"/)
  })

  it('never falls back to a generic face in any stack', () => {
    for (const stack of Object.values(fonts)) expect(stack).not.toMatch(BANNED)
    const theme = buildTheme('light')
    for (const variant of ['h1', 'h6', 'body1', 'overline', 'caption', 'button'] as const) {
      expect(String(theme.typography[variant].fontFamily ?? '')).not.toMatch(BANNED)
    }
  })

  it('keeps headings at the heavy extreme and the big ones condensed', () => {
    const theme = buildTheme('dark')
    for (const variant of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const) {
      expect(theme.typography[variant].fontWeight).toBe(weights.heavy)
    }
    expect(theme.typography.h1.fontStretch).toBe('75%')
    expect(theme.typography.h2.fontStretch).toBe('75%')
  })

  it('jumps at least 3x from body to title and from label to body', () => {
    const rem = (v: unknown) => parseFloat(String(v))
    const t = buildTheme('dark').typography
    expect(rem(t.h1.fontSize) / rem(t.body1.fontSize)).toBeGreaterThanOrEqual(3)
    expect(rem(t.h1.fontSize) / rem(t.overline.fontSize)).toBeGreaterThanOrEqual(6)
  })

  it('sets labels as small spaced capitals in mono', () => {
    const { overline } = buildTheme('dark').typography
    expect(overline.textTransform).toBe('uppercase')
    expect(overline.letterSpacing).toBe('0.12em')
  })

  it('keeps secondary buttons neutral so brass only marks a win or the primary action', () => {
    for (const mode of ['dark', 'light'] as const) {
      const theme = buildTheme(mode)
      const root = theme.components?.MuiButton?.styleOverrides?.root as {
        variants: { props: { variant: string; color: string }; style: { color: string } }[]
      }
      const neutral = root.variants.map((v) => `${v.props.variant}/${v.props.color}`)
      expect(neutral).toEqual(['outlined/primary', 'text/primary'])
      for (const v of root.variants) {
        expect(v.style.color).toBe(theme.palette.text.primary)
        expect(v.style.color).not.toBe(theme.palette.primary.main)
      }
    }
  })

  it('keeps button labels in sentence case', () => {
    expect(buildTheme('dark').typography.button.textTransform).toBe('none')
  })
})

describe('type helpers', () => {
  it('sets display type heavy and condensed', () => {
    expect(displayType.fontFamily).toBe(fonts.display)
    expect(displayType.fontWeight).toBe(800)
    expect(displayType.fontStretch).toBe('75%')
  })

  it('sets big figures as hairline tabular mono, thin by default', () => {
    expect(figureType()).toMatchObject({ fontFamily: fonts.data, fontWeight: weights.thin, fontVariantNumeric: 'tabular-nums' })
    expect(figureType(weights.hair).fontWeight).toBe(100)
    expect(inlineFigureType.fontFamily).toBe(fonts.data)
  })

  it("sets an agent's own words in mono italic", () => {
    expect(voiceType).toMatchObject({ fontFamily: fonts.data, fontStyle: 'italic' })
  })
})
