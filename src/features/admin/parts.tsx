import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {Text} from '@/components/ui';
import type {MemberStatus} from '@/types/models';

/** Admin mode header: overline, title, optional line under it. */
export function AdminHead({
  overline,
  title,
  sub,
  right,
}: {
  overline?: string;
  title: string;
  sub?: string;
  right?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.head}>
      <View style={styles.flex}>
        {overline ? (
          <Text variant='overline' color={c.brandInk}>
            {overline}
          </Text>
        ) : null}
        <Text variant='h1' accessibilityRole='header'>
          {title}
        </Text>
        {sub ? <Text muted>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** A number with its label, tappable to the list behind it. */
export function Tile({
  label,
  value,
  sub,
  tag,
  onPress,
}: {
  label: string;
  value: string | number;
  sub?: string;
  tag?: 'fix' | 'xtm';
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={`${label}: ${value}${sub ? `. ${sub}` : ''}`}
      style={({pressed}) => [
        styles.tile,
        {backgroundColor: c.surface, borderColor: c.border},
        pressed && styles.pressed,
      ]}>
      <View style={styles.tileTop}>
        <Text variant='small' muted style={styles.flex} numberOfLines={1}>
          {label}
        </Text>
        {tag ? <Biz business={tag} /> : null}
      </View>
      <Text variant='display'>{value}</Text>
      {sub ? (
        <Text variant='caption' muted numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Biz({business}: {business: 'fix' | 'xtm'}) {
  const c = useColors();
  const xtm = business === 'xtm';
  return (
    <View
      style={[
        styles.biz,
        {backgroundColor: xtm ? 'rgba(180,98,45,0.14)' : c.brandSoft},
      ]}>
      <Text variant='caption' color={xtm ? '#b4622d' : c.brandInk}>
        {xtm ? 'XTM' : 'Fix It'}
      </Text>
    </View>
  );
}

export type Tone = 'ok' | 'warn' | 'info' | 'muted' | 'danger';

/** Pill colors for a member's Stripe status. Anything else is muted. */
export const MEMBER_TONE: Partial<Record<MemberStatus, Tone>> = {
  active: 'ok',
  trialing: 'ok',
  past_due: 'warn',
  unpaid: 'danger',
};

export function Pill({label, tone = 'muted'}: {label: string; tone?: Tone}) {
  const c = useColors();
  const t = {
    ok: {fg: c.success, bg: c.successBg},
    warn: {fg: c.warning, bg: c.warningBg},
    info: {fg: c.brandInk, bg: c.brandSoft},
    danger: {fg: c.danger, bg: c.dangerBg},
    muted: {fg: c.textMuted, bg: c.surfaceAlt},
  }[tone];
  return (
    <View style={[styles.pill, {backgroundColor: t.bg}]}>
      <Text variant='caption' color={t.fg}>
        {label}
      </Text>
    </View>
  );
}

/**
 * One row in an admin list: title, a line under it, something on the right.
 * `badge` sits after the title (the member badge).
 */
export function Row({
  title,
  sub,
  badge,
  right,
  onPress,
  last,
  accessibilityLabel,
}: {
  title: string;
  sub?: string;
  badge?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={({pressed}) => [
        styles.row,
        !last && {
          borderBottomColor: c.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
        pressed && styles.pressed,
      ]}>
      <View style={styles.flex}>
        {badge ? (
          <View style={styles.titleLine}>
            <Text variant='bodyStrong' numberOfLines={1} style={styles.shrink}>
              {title}
            </Text>
            {badge}
          </View>
        ) : (
          <Text variant='bodyStrong' numberOfLines={1}>
            {title}
          </Text>
        )}
        {sub ? (
          <Text variant='small' muted numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress ? (
        <Icon name='chevron-forward' size={18} color={c.textMuted} />
      ) : null}
    </Pressable>
  );
}

/** A choice with an optional second line; can be disabled (booked, passed). */
export function Option({
  label,
  sub,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  sub?: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole='button'
      accessibilityState={{selected: !!selected, disabled: !!disabled}}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={({pressed}) => [
        styles.option,
        {
          borderColor: selected ? c.brand : c.border,
          backgroundColor: selected ? c.brandSoft : c.surface,
        },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <Text
        variant={selected ? 'smallStrong' : 'small'}
        color={selected ? c.brandInk : c.text}>
        {label}
      </Text>
      {sub ? (
        <Text variant='caption' muted>
          {sub}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  shrink: {flexShrink: 1},
  titleLine: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: TAP * 2,
  },
  tileTop: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  biz: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TAP + 12,
    paddingVertical: spacing.md,
  },
  option: {
    minHeight: TAP - 4,
    minWidth: 72,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  disabled: {opacity: 0.45},
  pressed: {opacity: 0.7},
});
