import {useContext} from 'react';
import {useWindowDimensions, ViewStyle} from 'react-native';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';

/**
 * Layout follows the window size, never the device model or orientation.
 * iPhone Duo resizes the window when it opens, closes or enters Split View,
 * and its open display ignores orientation locks, so window size is the one
 * signal that stays true. useWindowDimensions re-renders on every change;
 * Dimensions.get at module scope would keep the size from launch.
 *
 * "Wide" stands in for UIKit's regular size class in both directions: the
 * open iPhone Duo (669 pt upright, 951 pt sideways), iPads and unfolded
 * Android foldables. The closed Duo (466 pt), any phone in landscape (compact
 * height) and narrow Split View panes stay compact.
 */
export const WIDE_MIN_WIDTH = 600;
export const WIDE_MIN_HEIGHT = 500;

/** Longest comfortable line and form width on a wide window. */
export const CONTENT_MAX_WIDTH = 640;

export function isWide(width: number, height: number): boolean {
  return width >= WIDE_MIN_WIDTH && height >= WIDE_MIN_HEIGHT;
}

export function useLayout() {
  const {width, height} = useWindowDimensions();
  return {width, height, wide: isWide(width, height)};
}

/**
 * iPhone Duo's status column: an 84 pt strip down one side that holds the
 * camera, the clock and the system's own bars, the native tab bar included.
 * It shows up as a side safe-area inset on that side only. Face ID iPhones in
 * landscape report about 59 pt on BOTH sides, which is clearance for the
 * Dynamic Island, not a column. Same rule as TenTen Texas and MoBros.
 */
export type StatusColumn = 'left' | 'right' | null;

const STATUS_COLUMN_MIN = 60;

export function statusColumnFor(
  insets?: {left?: number; right?: number} | null,
): StatusColumn {
  const left = insets?.left ?? 0;
  const right = insets?.right ?? 0;
  if (right >= STATUS_COLUMN_MIN && left < STATUS_COLUMN_MIN / 2) {
    return 'right';
  }
  if (left >= STATUS_COLUMN_MIN && right < STATUS_COLUMN_MIN / 2) {
    return 'left';
  }
  return null;
}

/**
 * Which side of the window holds the Duo's status column right now, if any.
 * Re-renders on fold, unfold and rotation. Reads the insets context directly
 * so it is safe outside a SafeAreaProvider (tests): no provider, no column.
 */
export function useStatusColumn(): StatusColumn {
  return statusColumnFor(useContext(SafeAreaInsetsContext));
}

/**
 * A centred column no wider than CONTENT_MAX_WIDTH. Changes nothing on a
 * phone-width window.
 */
export const readable: ViewStyle = {
  width: '100%',
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: 'center',
};
