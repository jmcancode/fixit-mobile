import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {Text} from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onInk';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: string;
  iconRight?: string;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const HEIGHT: Record<Size, number> = {sm: 40, md: TAP, lg: 54};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth = true,
  style,
  accessibilityHint,
}: ButtonProps) {
  const c = useColors();
  const isDisabled = disabled || loading;

  const look: Record<
    Variant,
    {fg: string; bg: string; border: string; pressed: string}
  > = {
    primary: {
      fg: c.onBrand,
      bg: c.brand,
      border: c.brand,
      pressed: c.brandPressed,
    },
    secondary: {
      fg: c.text,
      bg: 'transparent',
      border: c.borderStrong,
      pressed: c.surfaceAlt,
    },
    ghost: {
      fg: c.brandInk,
      bg: 'transparent',
      border: 'transparent',
      pressed: c.brandSoft,
    },
    danger: {fg: c.onBrand, bg: c.danger, border: c.danger, pressed: c.danger},
    onInk: {
      fg: c.onInk,
      bg: 'transparent',
      border: 'rgba(255,255,255,0.22)',
      pressed: 'rgba(255,255,255,0.08)',
    },
  };
  const v = look[variant];

  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{disabled: isDisabled, busy: loading}}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 4 : 0}
      onPress={() => {
        haptic('impactLight');
        onPress?.();
      }}
      style={({pressed}) => [
        styles.base,
        {
          minHeight: HEIGHT[size],
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl,
          backgroundColor: pressed && !isDisabled ? v.pressed : v.bg,
          borderColor: v.border,
        },
        fullWidth ? styles.fullWidth : styles.autoWidth,
        isDisabled && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon name={icon as never} size={18} color={v.fg} /> : null}
          <Text
            numberOfLines={1}
            variant={size === 'sm' ? 'smallStrong' : 'bodyStrong'}
            color={v.fg}>
            {label}
          </Text>
          {iconRight ? (
            <Icon name={iconRight as never} size={18} color={v.fg} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  fullWidth: {alignSelf: 'stretch'},
  autoWidth: {alignSelf: 'flex-start'},
  disabled: {opacity: 0.5},
});
