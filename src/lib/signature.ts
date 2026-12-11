/**
 * Signatures on the plan agreement and on quote approvals, drawn or typed.
 * Shared with fixitsanantonio.com (fixit-web/src/lib/signature.js) and
 * xtm-construction.com (xtmcon-web/src/lib/signature.js): change all three.
 * The server checks the same shape (fixit-server/src/utils/signature.js).
 */
import type {Ink, Signature} from '@/types/models';

export const BOX = {width: 600, height: 200};
export const INKS: Record<Ink, string> = {black: '#15181d', blue: '#1d3f9e'};
export const FONT = 'mrs-saint-delafield' as const;
/**
 * The bundled script (src/assets/fonts, linked by `npx react-native-asset`).
 * iOS finds it by its PostScript name and Android by its file name, which
 * are the same.
 */
export const FONT_FAMILY = 'MrsSaintDelafield-Regular';

/** Typed names shrink to fit the box, the same sizes as the sites. */
export const typedSize = (text: string) =>
  Math.max(40, Math.min(84, 1050 / Math.max((text || '').length, 1)));

/** An SVG path through a stroke's points, smoothed through the midpoints. */
export function strokePath(p: number[]): string {
  if (!p || p.length < 2) return '';
  if (p.length === 2) return `M${p[0]} ${p[1]}l0.1 0`;
  if (p.length === 4) return `M${p[0]} ${p[1]}L${p[2]} ${p[3]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i] + p[i + 2]) / 2;
    const my = (p[i + 1] + p[i + 3]) / 2;
    d += `Q${p[i]} ${p[i + 1]} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return `${d}L${p[p.length - 2]} ${p[p.length - 1]}`;
}

/** Enough ink to count as a signature: the server's test. */
export function hasEnoughInk(strokes: {p: number[]}[]): boolean {
  let length = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const {p} of strokes || []) {
    for (let i = 0; i < p.length; i += 2) {
      if (i) length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      minX = Math.min(minX, p[i]);
      maxX = Math.max(maxX, p[i]);
      minY = Math.min(minY, p[i + 1]);
      maxY = Math.max(maxY, p[i + 1]);
    }
  }
  return length >= 120 && Math.max(maxX - minX, maxY - minY) >= 50;
}

/** True when a signature is ready to send. */
export function isComplete(sig: Signature | null): boolean {
  if (!sig) return false;
  if (sig.method === 'type') {
    return /\p{L}/u.test(sig.text || '') && sig.text.trim().length >= 2;
  }
  return hasEnoughInk(sig.strokes);
}
