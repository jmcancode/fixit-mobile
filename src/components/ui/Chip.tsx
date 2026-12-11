import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {radius, spacing, TAP, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {Text} from './Text';

interface ChipProps {
  label: string;
  selected?: boolean;
  count?: number;
  onPress?: () => void;
}

export function Chip({label, selected, count, onPress}: ChipProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole='tab'
      accessibilityState={{selected}}
      onPress={() => {
        haptic('selection');
        onPress?.();
      }}
      style={[
        styles.chip,
        selected
          ? {backgroundColor: c.text, borderColor: c.text}
          : {borderColor: c.borderStrong},
      ]}>
      <Text variant='smallStrong' color={selected ? c.bg : c.text}>
        {label}
      </Text>
      {count ? (
        <View
          style={[
            styles.count,
            {backgroundColor: selected ? c.bg : c.brandSoft},
          ]}>
          <Text variant='caption' color={selected ? c.text : c.brandInk}>
            {count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: TAP - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  count: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
