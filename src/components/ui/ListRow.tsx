import React from 'react';
import {Pressable, StyleSheet, Switch, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, TAP, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {Text} from './Text';

interface ListRowProps {
  icon?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  /** Renders a switch instead of a chevron. */
  toggle?: {value: boolean; onChange: (v: boolean) => void};
  last?: boolean;
}

export function ListRow({
  icon,
  label,
  value,
  onPress,
  danger,
  toggle,
  last,
}: ListRowProps) {
  const c = useColors();
  const fg = danger ? c.danger : c.text;
  const body = (
    <View
      style={[
        styles.row,
        !last && {
          borderBottomColor: c.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}>
      {icon ? (
        <Icon
          name={icon as never}
          size={20}
          color={danger ? c.danger : c.brandInk}
        />
      ) : null}
      <Text style={styles.label} color={fg}>
        {label}
      </Text>
      {value ? (
        <Text variant='small' muted numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={(v) => {
            haptic('selection');
            toggle.onChange(v);
          }}
          trackColor={{true: c.brand, false: c.borderStrong}}
          accessibilityLabel={label}
        />
      ) : onPress ? (
        <Icon name='chevron-forward' size={18} color={c.textMuted} />
      ) : null}
    </View>
  );
  if (!onPress || toggle) return body;
  return (
    <Pressable
      accessibilityRole='button'
      onPress={onPress}
      style={({pressed}) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TAP + 4,
    paddingVertical: spacing.sm,
  },
  label: {flex: 1},
  value: {maxWidth: '45%'},
  pressed: {opacity: 0.6},
});
