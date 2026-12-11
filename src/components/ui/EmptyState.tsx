import React from 'react';
import {StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {spacing, useColors} from '@/theme';
import {Text} from './Text';
import {Button} from './Button';
import {CardBones} from './Skeleton';

interface EmptyStateProps {
  icon?: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /**
   * `empty` (nothing here yet) draws the shape of what will be here, faded,
   * behind the words. `error` (couldn't load) leaves it out, because shapes
   * there would read as still loading. Left out, the cloud-offline icon means
   * an error, so every existing "Couldn't load" screen stays as it was.
   */
  variant?: 'empty' | 'error';
}

/**
 * What a screen shows when there's nothing to list, or it couldn't load.
 * The action is the screen's one way forward, so it gets the gradient CTA.
 */
export function EmptyState({
  icon = 'construct-outline',
  title,
  message,
  actionLabel,
  onAction,
  variant,
}: EmptyStateProps) {
  const c = useColors();
  const empty =
    (variant ?? (icon === 'cloud-offline-outline' ? 'error' : 'empty')) ===
    'empty';
  return (
    <View style={styles.wrap}>
      {empty ? <Ghost /> : null}
      {/* Opaque behind the tint, so the shapes don't show through the icon. */}
      <View style={[styles.icon, {backgroundColor: c.bg}]}>
        <View style={[styles.iconTint, {backgroundColor: c.brandSoft}]}>
          <Icon name={icon as never} size={28} color={c.brandInk} />
        </View>
      </View>
      <Text variant='h3' center>
        {title}
      </Text>
      {message ? (
        <Text muted center>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant='cta'
          size='lg'
          fullWidth={false}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

/**
 * The cards a list will hold, standing still (no pulse, so it doesn't read as
 * loading) and fading into the page toward the words. Decoration only:
 * screen readers skip it and touches pass through.
 */
function Ghost() {
  const c = useColors();
  return (
    <View
      pointerEvents='none'
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      style={styles.ghost}>
      <View style={styles.ghostCards}>
        <CardBones />
        <CardBones />
        <CardBones />
      </View>
      <Svg
        style={StyleSheet.absoluteFill}
        width='100%'
        height='100%'
        preserveAspectRatio='none'>
        <Defs>
          <LinearGradient id='emptyFade' x1='0' y1='0' x2='0' y2='1'>
            <Stop offset='0' stopColor={c.bg} stopOpacity={0.45} />
            <Stop offset='0.45' stopColor={c.bg} stopOpacity={0.88} />
            <Stop offset='1' stopColor={c.bg} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width='100%' height='100%' fill='url(#emptyFade)' />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
  },
  ghost: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  ghostCards: {gap: spacing.md, paddingTop: spacing.sm},
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  iconTint: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: {marginTop: spacing.lg, alignSelf: 'center'},
});
