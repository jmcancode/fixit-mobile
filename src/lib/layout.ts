import {useWindowDimensions, ViewStyle} from 'react-native';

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
 * A centred column no wider than CONTENT_MAX_WIDTH. Changes nothing on a
 * phone-width window.
 */
export const readable: ViewStyle = {
  width: '100%',
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: 'center',
};
