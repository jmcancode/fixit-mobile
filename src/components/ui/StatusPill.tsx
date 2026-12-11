import React from 'react';
import {StyleSheet, View} from 'react-native';
import {radius, spacing, useColors} from '@/theme';
import type {RequestStatus} from '@/types/models';
import {Text} from './Text';

export const STATUS_LABEL: Record<RequestStatus, string> = {
  requested: 'Requested',
  scheduled: 'Scheduled',
  on_the_way: 'On the way',
  done: 'Done',
  canceled: 'Canceled',
};

export function StatusPill({status}: {status: RequestStatus}) {
  const c = useColors();
  const tone = {
    requested: {fg: c.textSoft, bg: c.surfaceAlt},
    scheduled: {fg: c.brandInk, bg: c.brandSoft},
    on_the_way: {fg: c.warning, bg: c.warningBg},
    done: {fg: c.success, bg: c.successBg},
    canceled: {fg: c.textMuted, bg: c.surfaceAlt},
  }[status] ?? {fg: c.textSoft, bg: c.surfaceAlt};
  return (
    <View style={[styles.pill, {backgroundColor: tone.bg}]}>
      <Text variant='caption' color={tone.fg}>
        {STATUS_LABEL[status] ?? status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
});
