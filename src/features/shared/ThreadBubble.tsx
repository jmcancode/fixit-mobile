import React from 'react';
import {StyleSheet, View} from 'react-native';
import {radius, spacing, useColors} from '@/theme';
import {formatDateTime} from '@/lib/format';
import {Text} from '@/components/ui';

/** One message in an XTM thread. Yours sit on the right, tinted. */
export function ThreadBubble({
  mine,
  author,
  at,
  body,
}: {
  mine: boolean;
  author: string;
  at: string | null;
  body: string;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.bubble,
        mine ? styles.mine : styles.theirs,
        {
          backgroundColor: mine ? c.brandSoft : c.surface,
          borderColor: c.border,
        },
      ]}>
      <Text variant='caption' muted>
        {author} · {formatDateTime(at)}
      </Text>
      <Text>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '88%',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.sm,
  },
  mine: {alignSelf: 'flex-end'},
  theirs: {alignSelf: 'flex-start'},
});
