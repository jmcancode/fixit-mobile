import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {ToastConfigParams} from 'react-native-toast-message';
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
type Params = ToastConfigParams<{tappable?: boolean} | undefined>;

/**
 * The library hands every toast an onPress (its own, which just hides it),
 * so "has onPress" can't say whether a toast opens anything. A toast that
 * does says so with props.tappable (lib/toast.ts), and only it gets the
 * chevron. A chevron on a toast that goes nowhere promises a tap that does
 * nothing.
 */
function ToastCard({
  text1,
  text2,
  icon,
  tone,
  onPress,
  props,
}: Params & {icon: string; tone: Tone}) {
  const c = useColors();
  const styles = useStyles();
  const title = asText(text1);
  const message = asText(text2);
  const tappable = Boolean(props?.tappable);
  return (
    <Pressable
      disabled={!tappable}
      onPress={onPress}
      accessibilityRole={tappable ? 'button' : undefined}
      accessibilityHint={tappable ? 'Opens it' : undefined}
      style={({pressed}) => [styles.card, pressed && styles.pressed]}>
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
      {tappable ? (
        <Icon name='chevron-forward' size={18} color={c.textMuted} />
      ) : null}
    </Pressable>
  );
}

export const toastConfig = {
  success: (p: Params) => (
    <ToastCard {...p} icon='checkmark-circle' tone='success' />
  ),
  error: (p: Params) => <ToastCard {...p} icon='alert-circle' tone='danger' />,
  info: (p: Params) => (
    <ToastCard {...p} icon='information-circle' tone='brand' />
  ),
  push: (p: Params) => <ToastCard {...p} icon='notifications' tone='brand' />,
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
  pressed: {opacity: 0.85},
}));
