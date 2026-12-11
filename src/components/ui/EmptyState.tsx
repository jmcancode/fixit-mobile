import React from 'react';
import {StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {Text} from './Text';
import {Button} from './Button';

interface EmptyStateProps {
  icon?: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon = 'construct-outline',
  title,
  message,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      <View style={[styles.icon, {backgroundColor: c.brandSoft}]}>
        <Icon name={icon as never} size={28} color={c.brandInk} />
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
          fullWidth={false}
          style={styles.action}
        />
      ) : null}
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
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  action: {marginTop: spacing.md, alignSelf: 'center'},
});
