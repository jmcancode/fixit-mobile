import React from 'react';
import {StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {Text} from '@/components/ui';

/** One labeled line in a details card: icon, short label, value. */
export function Fact({
  icon,
  label,
  value,
  last,
}: {
  icon: string;
  label: string;
  value: string;
  last?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.fact,
        !last && {
          borderBottomColor: c.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}>
      <Icon name={icon as never} size={18} color={c.brandInk} />
      <Text variant='small' muted style={styles.label}>
        {label}
      </Text>
      <Text variant='smallStrong' style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  label: {width: 48},
  value: {flex: 1},
});
