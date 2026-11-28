import { createTheme, type Theme } from '@mui/material/styles'

import { fonts, line, palette, radius, text, weights, type ColorMode } from './tokens'
import { displayType } from './type'

export { fonts, palette, radius, weights, type ColorMode } from './tokens'
export { displayType, figureType, inlineFigureType, voiceType } from './type'

/** MUI's `sm` breakpoint, for type that steps down on a phone. */
const PHONE = '@media (max-width:599.95px)'

/** Outline of a secondary button: firmer than a panel border so it still reads as pressable. */
const neutralBorder: Record<ColorMode, string> = {
  dark: 'rgba(159, 176, 196, 0.45)',
  light: 'rgba(74, 92, 114, 0.40)',
}

const neutralHover: Record<ColorMode, string> = {
  dark: 'rgba(159, 176, 196, 0.10)',
  light: 'rgba(74, 92, 114, 0.08)',
}

/**
 * Builds the console theme for a colour mode.
 *
 * Type carries the personality: Bricolage Grotesque for every word, heavy
 * and condensed at display sizes, and JetBrains Mono for every figure.
 * Figures are tabular so bid columns align down the page.
 */
export function buildTheme(mode: ColorMode): Theme {
  const c = palette[mode]
  const t = text[mode]
  const divider = line[mode]
  const isDark = mode === 'dark'

  return createTheme({
    palette: {
      mode,
      primary: { main: c.brass, contrastText: isDark ? '#12202F' : '#FFFFFF' },
      secondary: { main: c.signal },
      error: { main: c.reject },
      success: { main: c.brass },
      info: { main: c.signal },
      background: { default: c.vault, paper: c.rostrum },
      text: { primary: t.primary, secondary: t.secondary, disabled: t.disabled },
      divider,
    },

    shape: { borderRadius: radius.md },

    // Size jumps of 3x and more: a 4.5rem title over 1rem body over a
    // 0.6875rem label. Headings sit at 800; the condensed width is kept for
    // the big sizes, where it buys room for long lot names.
    typography: {
      fontFamily: fonts.body,
      fontWeightLight: weights.thin,
      fontWeightRegular: weights.regular,
      fontWeightMedium: weights.regular,
      fontWeightBold: weights.heavy,
      h1: { ...displayType, fontSize: '4.5rem', [PHONE]: { fontSize: '3rem' } },
      h2: { ...displayType, fontSize: '3rem', lineHeight: 0.95, [PHONE]: { fontSize: '2.25rem' } },
      h3: { ...displayType, fontSize: '2rem', letterSpacing: '-0.03em', lineHeight: 1 },
      h4: { fontFamily: fonts.display, fontWeight: weights.heavy, fontSize: '1.5rem', letterSpacing: '-0.02em', lineHeight: 1.1 },
      h5: { fontFamily: fonts.display, fontWeight: weights.heavy, fontSize: '1.125rem', letterSpacing: '-0.015em', lineHeight: 1.2 },
      h6: { fontFamily: fonts.display, fontWeight: weights.heavy, fontSize: '1rem', letterSpacing: '-0.01em', lineHeight: 1.25 },
      subtitle1: { fontSize: '1.25rem', fontWeight: weights.regular, lineHeight: 1.5 },
      body1: { fontSize: '1rem', lineHeight: 1.6 },
      body2: { fontSize: '0.875rem', lineHeight: 1.55 },
      button: { fontWeight: weights.bold, textTransform: 'none', letterSpacing: 0 },
      // The utility register: panel slugs, column heads, status labels. Small,
      // spaced capitals in mono, so they read as labels and never compete
      // with a heading.
      overline: {
        fontFamily: fonts.data,
        fontSize: '0.6875rem',
        fontWeight: 600,
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        lineHeight: 1.5,
      },
      caption: { fontFamily: fonts.data, fontSize: '0.75rem', letterSpacing: 0 },
    },

    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { colorScheme: mode },
          // Optical size follows font size, so 12px labels open up and 120px
          // lot names tighten without per-size tuning.
          body: { WebkitFontSmoothing: 'antialiased', backgroundColor: c.vault, fontOpticalSizing: 'auto' },
          // Figures line up in columns wherever mono is used.
          'code, kbd, samp, pre': { fontFamily: fonts.data },
          '*:focus-visible': { outline: `2px solid ${c.signal}`, outlineOffset: 2 },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important',
              animationIterationCount: '1 !important',
              transitionDuration: '0.01ms !important',
            },
          },
        },
      },

      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
          outlined: { borderColor: divider },
        },
      },

      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            border: `1px solid ${divider}`,
            borderRadius: radius.lg,
            backgroundColor: c.rostrum,
          },
        },
      },

      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: radius.sm,
            minHeight: 40,
            paddingInline: 16,
            // Brass means "won". Only a filled primary button carries it; the
            // secondary actions around it (Edit, History, Cancel) stay neutral.
            variants: [
              {
                props: { variant: 'outlined', color: 'primary' },
                style: {
                  color: t.primary,
                  borderColor: neutralBorder[mode],
                  '&:hover': { borderColor: c.slate, backgroundColor: neutralHover[mode] },
                },
              },
              {
                props: { variant: 'text', color: 'primary' },
                style: {
                  color: t.primary,
                  '&:hover': { backgroundColor: neutralHover[mode] },
                },
              },
            ],
          },
          sizeSmall: { minHeight: 34 },
          // Touch targets stay comfortable on phones.
          sizeLarge: { minHeight: 48 },
        },
      },

      MuiIconButton: {
        styleOverrides: { root: { borderRadius: radius.sm } },
      },

      MuiChip: {
        styleOverrides: {
          root: { fontFamily: fonts.data, fontSize: '0.75rem', borderRadius: radius.sm, fontWeight: 500 },
          label: { paddingInline: 8 },
        },
      },

      MuiTableCell: {
        styleOverrides: {
          root: { borderBottomColor: divider },
          head: {
            fontFamily: fonts.data,
            fontSize: '0.6875rem',
            fontWeight: 600,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: t.secondary,
            whiteSpace: 'nowrap',
          },
        },
      },

      MuiTableRow: {
        styleOverrides: {
          root: { '&:last-child td': { borderBottom: 0 } },
        },
      },

      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: radius.sm },
          notchedOutline: { borderColor: divider },
        },
      },

      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: radius.md, border: `1px solid ${divider}` },
        },
      },

      MuiTooltip: {
        styleOverrides: {
          tooltip: { fontFamily: fonts.body, fontSize: '0.75rem' },
        },
      },

      MuiDrawer: {
        styleOverrides: {
          paper: { backgroundColor: isDark ? c.vault : c.rostrum, borderColor: divider },
        },
      },

      MuiLink: {
        defaultProps: { underline: 'hover' },
        styleOverrides: { root: { color: c.signal } },
      },
    },
  })
}
