/**
 * The XTM mark as vectors: one source for the in-app logo (XtmLogo), the
 * app icons (scripts/brand/make-icons.py) and the animated splash.
 *
 * Coordinates are those of the launch logo (811 x 320, the crop of
 * xtmcon-web/src/assets/logo/logo.png the launch screen uses). The outlines
 * were traced from that PNG, torn feet included, so every use matches the
 * logo exactly. The pen strokes are the paths a pen takes through each
 * letter for the splash; each is drawn wide and clipped to its letter, so it
 * fills the letter as it moves.
 */
export const LOGO_VIEWBOX = {width: 811, height: 320};

/** The box around X, T and M alone (no "CONSTRUCTION LLC"). */
export const LETTER_BOX = {x: 2.9, y: 2.2, width: 805.6, height: 257};

export const LETTER_CLIPS = {
  X: 'M2.9 2.2 L118.1 119.3 L22.5 224.7 L22.0 226.1 L24.8 226.1 L22.9 235.1 L23.0 236.5 L24.1 238.1 L26.0 238.2 L30.3 233.8 L31.4 237.8 L32.4 239.0 L39.3 238.2 L37.1 240.8 L38.7 248.1 L40.3 248.5 L47.1 246.3 L46.3 254.8 L48.6 255.9 L53.6 255.7 L56.9 249.3 L62.6 248.9 L67.2 243.9 L69.5 242.4 L75.1 242.8 L154.3 156.2 L252.9 256.0 L264.3 254.9 L268.5 258.8 L270.0 259.2 L272.6 255.7 L272.7 248.5 L279.1 250.1 L280.3 249.1 L281.6 244.0 L280.1 237.2 L282.5 233.7 L292.0 234.0 L294.5 236.7 L296.1 236.6 L295.2 220.6 L191.2 115.9 L294.4 2.5 L224.8 2.4 L154.7 79.2 L78.3 2.4Z',
  T: 'M310.3 3.5 L269.6 46.0 L364.1 46.2 L363.9 239.8 L367.4 242.1 L372.2 250.8 L377.3 251.7 L379.3 248.3 L380.5 247.9 L383.1 249.1 L385.0 252.9 L392.3 251.3 L392.7 248.2 L395.0 246.5 L397.8 245.6 L399.7 246.7 L400.7 252.6 L404.2 249.2 L406.2 248.7 L407.4 250.4 L408.3 255.7 L411.6 256.2 L415.1 253.6 L417.4 248.5 L418.0 46.3 L483.8 46.2 L483.9 3.6Z',
  M: 'M493.4 3.7 L493.2 238.5 L502.9 255.5 L510.0 251.2 L517.2 256.6 L518.4 256.9 L519.2 255.3 L519.6 248.3 L521.8 247.5 L527.3 255.6 L530.8 259.1 L540.7 245.6 L541.1 75.6 L645.3 215.5 L656.8 215.3 L760.7 75.8 L760.7 238.5 L770.4 255.5 L777.5 251.2 L784.7 256.6 L785.9 256.9 L786.7 255.3 L787.1 248.3 L789.3 247.5 L791.6 251.1 L793.9 251.0 L795.5 252.0 L796.5 254.6 L796.5 257.6 L798.5 258.9 L806.2 248.3 L808.2 243.7 L808.5 3.8 L760.9 3.6 L650.9 147.2 L541.3 3.9Z',
} as const;

export type Letter = keyof typeof LETTER_CLIPS;

export interface PenStroke {
  letter: Letter;
  d: string;
  /** Path length, for the dash that reveals it. */
  length: number;
  width: number;
  /** Share of the drawing timeline (0 to 1) when this stroke runs. */
  from: number;
  to: number;
}

/** In writing order: X left to right, T bar then stem, M in one stroke. */
export const PEN_STROKES: PenStroke[] = [
  {
    letter: 'X',
    d: 'M33 -5 L300 262',
    length: 377.6,
    width: 86,
    from: 0,
    to: 0.2,
  },
  {
    letter: 'X',
    d: 'M266 -5 L27 262',
    length: 358.3,
    width: 86,
    from: 0.23,
    to: 0.42,
  },
  {
    letter: 'T',
    d: 'M262 24 L492 24',
    length: 230,
    width: 56,
    from: 0.46,
    to: 0.56,
  },
  {
    letter: 'T',
    d: 'M391 18 L391 265',
    length: 247,
    width: 66,
    from: 0.57,
    to: 0.68,
  },
  {
    letter: 'M',
    d: 'M517 265 L517 8 L650 195 L784 8 L784 265',
    length: 973.5,
    width: 76,
    from: 0.71,
    to: 1,
  },
];
