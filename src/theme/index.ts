/**
 * Design tokens for Fix It San Antonio.
 *
 * Same structure as the Water Boy theme (palette, colors, spacing, radius,
 * typography, shadow), with one addition: light AND dark color sets, because
 * the XTM brand ships both. Components read colors through `useColors()` (or
 * build styles with `makeStyles`) so they follow Account › Appearance:
 * System (the device setting, the default), Light or Dark. See
 * src/lib/appearance.ts.
 *
 * Brand values are copied from xtm-construction.com (xtmcon-web/src/index.css):
 * steel blue #365077, warm light neutrals, near-black dark mode.
 *
 * NOTE ON FONTS: the brand pairs Space Grotesk (display) with Inter (body).
 * Until those files are bundled (src/assets/fonts + `npx react-native-asset`),
 * typography uses the system font with matching weights. Set `fonts.display` /
 * `fonts.body` once they're linked and every screen picks them up.
 */
import {useMemo} from 'react';
import {StyleSheet, useColorScheme} from 'react-native';

export const fonts = {
  display: undefined as string | undefined,
  body: undefined as string | undefined,
};

export const palette = {
  steel: '#365077',
  steelHover: '#2b4060',
  steelLight: '#5f84bd',
  steelInk: '#86a1cb',
  ink: '#0e1115',
  inkText: '#eef1f4',
  inkSoft: '#c6ccd4',
  inkMuted: '#9aa3ad',
  white: '#ffffff',
  black: '#000000',
} as const;

const light = {
  brand: palette.steel,
  brandPressed: palette.steelHover,
  brandAlt: palette.steelLight,
  brandInk: palette.steel, // brand-colored text and icons
  brandSoft: 'rgba(54,80,119,0.10)',
  onBrand: palette.white,

  bg: '#f5f4f0',
  surface: '#ffffff',
  surfaceAlt: '#f4f3ef',
  segment: '#ebe9e3',
  border: 'rgba(20,23,28,0.11)',
  borderStrong: 'rgba(20,23,28,0.22)',

  text: '#14171c',
  textSoft: '#3b424b',
  textMuted: '#5d6570',

  check: palette.steel,
  success: '#1f7a45',
  successBg: 'rgba(31,122,69,0.10)',
  warning: '#8f5e00',
  warningBg: 'rgba(143,94,0,0.10)',
  danger: '#c0392b',
  dangerBg: 'rgba(192,57,43,0.10)',

  // The hero band stays dark in both themes, like the website.
  ink: palette.ink,
  onInk: palette.inkText,
  onInkMuted: palette.inkSoft,
};

export type Colors = {[K in keyof typeof light]: string};

const dark: Colors = {
  brand: palette.steel,
  brandPressed: '#4a6a9a',
  brandAlt: palette.steelLight,
  brandInk: palette.steelInk,
  brandSoft: 'rgba(95,132,189,0.16)',
  onBrand: palette.white,

  bg: '#0b0d10',
  surface: '#14171c',
  surfaceAlt: '#1c2026',
  segment: '#1c2026',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.18)',

  text: '#eef1f4',
  textSoft: '#c6ccd4',
  textMuted: '#9aa3ad',

  check: palette.steelLight,
  success: '#8eedb0',
  successBg: 'rgba(142,237,176,0.12)',
  warning: '#f3c969',
  warningBg: 'rgba(243,201,105,0.12)',
  danger: '#ff9b8f',
  dangerBg: 'rgba(255,155,143,0.12)',

  ink: palette.ink,
  onInk: palette.inkText,
  onInkMuted: palette.inkSoft,
};

export const palettes = {light, dark} as const;

/** Light colors, for the rare static use outside a component. */
export const colors = light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

/**
 * Theme-aware StyleSheet factory:
 *   const useStyles = makeStyles((c) => ({box: {backgroundColor: c.surface}}));
 *   const styles = useStyles();
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (c: Colors) => T,
): () => T {
  const cache = new Map<Colors, T>();
  return function useStyles() {
    const c = useColors();
    return useMemo(() => {
      let s = cache.get(c);
      if (!s) {
        s = StyleSheet.create(factory(c));
        cache.set(c, s);
      }
      return s;
    }, [c]);
  };
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target (Fitts's law; Apple HIG 44pt, Material 48dp). */
export const TAP = 48;

export const typography = {
  display: {fontSize: 34, lineHeight: 38, fontWeight: '700', letterSpacing: -1},
  h1: {fontSize: 26, lineHeight: 31, fontWeight: '700', letterSpacing: -0.5},
  h2: {fontSize: 21, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3},
  h3: {fontSize: 17, lineHeight: 22, fontWeight: '600'},
  body: {fontSize: 15, lineHeight: 22, fontWeight: '400'},
  bodyStrong: {fontSize: 15, lineHeight: 22, fontWeight: '600'},
  small: {fontSize: 13, lineHeight: 19, fontWeight: '400'},
  smallStrong: {fontSize: 13, lineHeight: 19, fontWeight: '600'},
  caption: {fontSize: 12, lineHeight: 16, fontWeight: '500'},
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
} as const;

export const shadow = {
  card: {
    shadowColor: palette.black,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
  },
} as const;

export const theme = {
  palette,
  palettes,
  fonts,
  spacing,
  radius,
  typography,
  shadow,
} as const;

export type TypographyVariant = keyof typeof typography;
