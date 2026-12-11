import React, {useId, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {palette, radius, spacing, TAP, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {Text} from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onInk' | 'cta';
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

/**
 * The `cta` gradient: steel at its deepest to a brighter steel, the same in
 * light and dark. Both ends keep white text above 4.5:1 (WCAG AA), so the
 * label reads at every point. Use it for the one action a screen is asking
 * for (an empty state's way forward), never for several on one screen.
 */
const CTA_FROM = palette.steelHover; // #2b4060
const CTA_TO = '#5276ad';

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
    // The gradient is drawn under the label; see CTA_FROM.
    // A solid base under it gives Android's elevation something to cast from.
    cta: {
      fg: c.onBrand,
      bg: CTA_FROM,
      border: 'transparent',
      pressed: CTA_FROM,
    },
  };
  const v = look[variant];
  const cta = variant === 'cta';
  // The pill's measured size. The gradient is drawn at these exact numbers,
  // never at '100%': Yoga resolves a percentage size on an absolute child
  // against the parent's padded inner box (so a full-width pill drew short),
  // or against the available width when the pill hugs its label (so it ran
  // off the edge). Until the first layout the solid base shows instead.
  const [box, setBox] = useState<{width: number; height: number} | null>(null);
  const gradientId = `cta${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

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
      onLayout={
        cta
          ? (e) => {
              const {width, height} = e.nativeEvent.layout;
              setBox((prev) =>
                prev && prev.width === width && prev.height === height
                  ? prev
                  : {width, height},
              );
            }
          : undefined
      }
      style={({pressed}) => [
        styles.base,
        {
          minHeight: HEIGHT[size],
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl,
          backgroundColor: pressed && !isDisabled ? v.pressed : v.bg,
          borderColor: v.border,
        },
        fullWidth ? styles.fullWidth : styles.autoWidth,
        cta && styles.ctaBase,
        cta && !isDisabled && styles.ctaGlow,
        cta && pressed && !isDisabled && styles.ctaPressed,
        isDisabled && styles.disabled,
        style,
      ]}>
      {cta && box ? (
        <Svg
          style={styles.gradient}
          width={box.width}
          height={box.height}
          pointerEvents='none'>
          <Defs>
            <LinearGradient id={gradientId} x1='0' y1='0' x2='1' y2='1'>
              <Stop offset='0' stopColor={CTA_FROM} />
              <Stop offset='1' stopColor={CTA_TO} />
            </LinearGradient>
          </Defs>
          <Rect
            x={0}
            y={0}
            width={box.width}
            height={box.height}
            rx={box.height / 2}
            ry={box.height / 2}
            fill={`url(#${gradientId})`}
          />
        </Svg>
      ) : null}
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
  // A soft steel glow under the gradient, so the one call to action lifts
  // off the page (Von Restorff).
  ctaBase: {borderWidth: 0},
  gradient: {position: 'absolute', top: 0, left: 0},
  ctaGlow: {
    shadowColor: palette.steel,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 6,
  },
  ctaPressed: {opacity: 0.88, transform: [{scale: 0.98}]},
});
