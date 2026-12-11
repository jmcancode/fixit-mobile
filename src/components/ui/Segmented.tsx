import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {radius, spacing, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {Text} from './Text';

interface SegmentedProps<T extends string> {
  value: T;
  options: {value: T; label: string}[];
  onChange: (value: T) => void;
  /** Read by screen readers for the whole group, e.g. "Appearance". */
  accessibilityLabel?: string;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
}: SegmentedProps<T>) {
  const c = useColors();
  return (
    <View
      style={[styles.track, {backgroundColor: c.segment}]}
      accessibilityRole='radiogroup'
      accessibilityLabel={accessibilityLabel}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole='radio'
            accessibilityState={{selected: on}}
            onPress={() => {
              haptic('selection');
              onChange(o.value);
            }}
            style={[styles.seg, on && {backgroundColor: c.surface}]}>
            <Text variant='smallStrong' color={on ? c.text : c.textMuted}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {flexDirection: 'row', borderRadius: radius.md, padding: 4, gap: 4},
  seg: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
