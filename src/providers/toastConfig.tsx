import React from 'react';
import {StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {BaseToastProps} from 'react-native-toast-message';
import {makeStyles, radius, shadow, spacing, useColors} from '@/theme';
import {Text} from '@/components/ui';

// Coerce to a renderable string: a toast is often shown from an error path, and
// a non-string (an error object) inside <Text> would crash the app.
const asText = (v: unknown): string | null => {
  if (v == null || v === '') return null;
  return typeof v === 'string'
    ? v
    : String((v as {message?: string})?.message ?? v);
};

type Tone = 'success' | 'danger' | 'brand';

function ToastCard({
  text1,
  text2,
  icon,
  tone,
}: BaseToastProps & {icon: string; tone: Tone}) {
  const c = useColors();
  const styles = useStyles();
  const title = asText(text1);
  const message = asText(text2);
  return (
    <View style={styles.card}>
      <View style={[styles.iconWrap, {backgroundColor: c[tone]}]}>
        <Icon name={icon as never} size={18} color={c.onBrand} />
      </View>
      <View style={styles.body}>
        {title ? <Text variant='smallStrong'>{title}</Text> : null}
        {message ? (
          <Text variant='caption' muted numberOfLines={2}>
            {message}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export const toastConfig = {
  success: (props: BaseToastProps) => (
    <ToastCard {...props} icon='checkmark-circle' tone='success' />
  ),
  error: (props: BaseToastProps) => (
    <ToastCard {...props} icon='alert-circle' tone='danger' />
  ),
  info: (props: BaseToastProps) => (
    <ToastCard {...props} icon='information-circle' tone='brand' />
  ),
};

const useStyles = makeStyles((c) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    width: '92%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    ...shadow.card,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {flex: 1},
}));
