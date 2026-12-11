import React from 'react';
import {StyleSheet, View} from 'react-native';
import {radius, spacing, useColors} from '@/theme';
import type {QuoteStatus, RequestStatus} from '@/types/models';
import {Text} from './Text';

export const STATUS_LABEL: Record<RequestStatus, string> = {
  requested: 'Requested',
  scheduled: 'Scheduled',
  on_the_way: 'On the way',
  done: 'Done',
  canceled: 'Canceled',
};

/** An XTM project, as the customer reads it. */
export const PROJECT_STATUS_LABEL: Record<QuoteStatus, string> = {
  new: 'Received',
  in_review: 'In review',
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  completed: 'Complete',
  cancelled: 'Cancelled',
};

function Pill({label, fg, bg}: {label: string; fg: string; bg: string}) {
  return (
    <View style={[styles.pill, {backgroundColor: bg}]}>
      <Text variant='caption' color={fg}>
        {label}
      </Text>
    </View>
  );
}

export function StatusPill({status}: {status: RequestStatus}) {
  const c = useColors();
  const tone = {
    requested: {fg: c.textSoft, bg: c.surfaceAlt},
    scheduled: {fg: c.brandInk, bg: c.brandSoft},
    on_the_way: {fg: c.warning, bg: c.warningBg},
    done: {fg: c.success, bg: c.successBg},
    canceled: {fg: c.textMuted, bg: c.surfaceAlt},
  }[status] ?? {fg: c.textSoft, bg: c.surfaceAlt};
  return <Pill label={STATUS_LABEL[status] ?? status} {...tone} />;
}

/** A crew on the way outranks the project's own status. */
export function ProjectStatusPill({
  status,
  onTheWay,
}: {
  status: QuoteStatus;
  onTheWay?: boolean;
}) {
  const c = useColors();
  if (onTheWay)
    return <Pill label='On the way' fg={c.warning} bg={c.warningBg} />;
  const tone = {
    new: {fg: c.textSoft, bg: c.surfaceAlt},
    in_review: {fg: c.brandInk, bg: c.brandSoft},
    scheduled: {fg: c.brandInk, bg: c.brandSoft},
    in_progress: {fg: c.brandInk, bg: c.brandSoft},
    completed: {fg: c.success, bg: c.successBg},
    cancelled: {fg: c.textMuted, bg: c.surfaceAlt},
  }[status] ?? {fg: c.textSoft, bg: c.surfaceAlt};
  return <Pill label={PROJECT_STATUS_LABEL[status] ?? 'Received'} {...tone} />;
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
});
