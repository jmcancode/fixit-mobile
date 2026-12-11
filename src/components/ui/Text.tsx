import React from 'react';
import {
  Text as RNText,
  TextProps as RNTextProps,
  StyleSheet,
} from 'react-native';
import {fonts, typography, TypographyVariant, useColors} from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: string;
  center?: boolean;
  muted?: boolean;
}

const DISPLAY: TypographyVariant[] = ['display', 'h1', 'h2'];

export function Text({
  variant = 'body',
  color,
  center,
  muted,
  style,
  ...rest
}: TextProps) {
  const c = useColors();
  const family = DISPLAY.includes(variant) ? fonts.display : fonts.body;
  return (
    <RNText
      style={[
        typography[variant],
        family ? {fontFamily: family} : null,
        {color: color ?? (muted ? c.textMuted : c.text)},
        center && styles.center,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  center: {textAlign: 'center'},
});
