import React from 'react';
import {Pressable, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {radius, shadow, spacing, useColors, useIsDark} from '@/theme';
import {haptic} from '@/lib/haptics';

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  accessibilityLabel?: string;
}

export function Card({
  children,
  onPress,
  style,
  padded = true,
  accessibilityLabel,
}: CardProps) {
  const c = useColors();
  const dark = useIsDark();
  const base = [
    styles.card,
    {backgroundColor: c.surface, borderColor: c.border},
    !dark && shadow.card,
    padded && styles.padded,
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      style={({pressed}) => [base, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth},
  padded: {padding: spacing.lg},
  pressed: {opacity: 0.85},
});
