import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import type {MemberTag} from '@/types/models';
import {Text} from './Text';

/** "Premier member", or "Premier" when compact. */
export function memberLabel(member: MemberTag, compact = false): string {
  if (compact) return member.planName ?? 'Member';
  return `${member.planName ?? 'Home Plan'} member`;
}

/**
 * Marks a customer on an active Fix It plan: a priority customer for
 * scheduling who gets the VIP treatment on site. The one filled pill on a
 * screen, so it stands apart from status pills. Renders nothing for
 * everyone else.
 */
export function MemberBadge({
  member,
  compact,
  style,
}: {
  member: MemberTag | null | undefined;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  if (!member) return null;
  const label = memberLabel(member, compact);
  return (
    <View
      accessible
      accessibilityRole='text'
      accessibilityLabel={`${memberLabel(member)}, priority customer`}
      style={[
        styles.badge,
        compact && styles.compact,
        {backgroundColor: c.brand},
        style,
      ]}>
      <Icon name='star' size={compact ? 10 : 12} color={c.onBrand} />
      <Text variant='caption' color={c.onBrand} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  compact: {paddingHorizontal: spacing.sm, paddingVertical: 2},
});
