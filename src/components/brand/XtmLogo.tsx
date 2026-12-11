import React from 'react';
import {StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {spacing, useColors} from '@/theme';
import {Text} from '@/components/ui/Text';
import {LETTER_BOX, LETTER_CLIPS} from './logoPaths';

interface LogoProps {
  /** Letter height in points; the width follows. */
  height?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * The XTM wordmark, drawn from the traced logo outlines, so it stays sharp at
 * any size and takes any color. Same shapes as the app icon and the splash.
 */
export function XtmLogo({height = 18, color, style}: LogoProps) {
  const c = useColors();
  const width = (height * LETTER_BOX.width) / LETTER_BOX.height;
  return (
    <View
      accessible
      accessibilityRole='image'
      accessibilityLabel='XTM'
      style={[{width, height}, style]}>
      <Svg
        width={width}
        height={height}
        viewBox={`${LETTER_BOX.x} ${LETTER_BOX.y} ${LETTER_BOX.width} ${LETTER_BOX.height}`}>
        {Object.values(LETTER_CLIPS).map((d) => (
          <Path key={d.slice(0, 12)} d={d} fill={color ?? c.text} />
        ))}
      </Svg>
    </View>
  );
}

const SIZES = {sm: {logo: 14, rule: 16}, md: {logo: 17, rule: 18}} as const;

/**
 * "XTM | HOME PLAN", the lockup at the top of Welcome, Home and onboarding.
 * Sits on the ink band in both themes.
 */
export function BrandLockup({size = 'md'}: {size?: keyof typeof SIZES}) {
  const c = useColors();
  const s = SIZES[size];
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole='header'
      accessibilityLabel='XTM Home Plan'>
      <XtmLogo height={s.logo} color={c.onInk} />
      <View style={[styles.rule, {height: s.rule}]} />
      <Text variant='overline' color={c.onInkMuted}>
        Home Plan
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  rule: {width: 1, backgroundColor: 'rgba(255,255,255,0.22)'},
});
