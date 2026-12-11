import React, {useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors, useIsDark} from '@/theme';
import {haptic} from '@/lib/haptics';
import {
  AccountLinkError,
  authErrorMessage,
  type SocialProvider,
  useAuth,
} from '@/lib/auth';
import {Button, Text} from '@/components/ui';

/**
 * Apple and Google sign-in for the Sign in and Create account screens.
 * iPhone shows both, Apple first (App Review 4.8 asks for Sign in with Apple
 * wherever another social sign-in is offered). Android shows Google only.
 *
 * If the email already has a password account (from xtm-construction.com),
 * the auth provider holds the Apple or Google credential and Sign in explains
 * how to connect it; `onLinkNeeded` lets Create account send people there.
 */
export function SocialAuthButtons({
  onLinkNeeded,
}: {
  onLinkNeeded?: (err: AccountLinkError) => void;
}) {
  const c = useColors();
  const dark = useIsDark();
  const {signInWithApple, signInWithGoogle} = useAuth();
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: SocialProvider, fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (e instanceof AccountLinkError) onLinkNeeded?.(e);
      else setError(authErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  // Apple's button rules: black on light, white on dark, Apple logo, "Continue
  // with Apple", at least as prominent as the other sign-in buttons.
  const appleBg = dark ? '#ffffff' : '#000000';
  const appleFg = dark ? '#000000' : '#ffffff';

  return (
    <View style={styles.wrap}>
      <Text variant='small' muted style={styles.or}>
        or
      </Text>

      {Platform.OS === 'ios' ? (
        <Pressable
          accessibilityRole='button'
          accessibilityLabel='Continue with Apple'
          accessibilityState={{disabled: !!busy, busy: busy === 'apple'}}
          disabled={!!busy}
          onPress={() => {
            haptic('impactLight');
            void run('apple', signInWithApple);
          }}
          style={({pressed}) => [
            styles.apple,
            {backgroundColor: appleBg},
            (pressed || (busy && busy !== 'apple')) && styles.dim,
          ]}>
          {busy === 'apple' ? (
            <ActivityIndicator color={appleFg} />
          ) : (
            <View style={styles.content}>
              <Icon name='logo-apple' size={19} color={appleFg} />
              <Text variant='bodyStrong' color={appleFg}>
                Continue with Apple
              </Text>
            </View>
          )}
        </Pressable>
      ) : null}

      <Button
        label='Continue with Google'
        icon='logo-google'
        variant='secondary'
        loading={busy === 'google'}
        disabled={busy === 'apple'}
        onPress={() => void run('google', signInWithGoogle)}
      />

      {error ? (
        <Text
          variant='small'
          color={c.danger}
          center
          accessibilityLiveRegion='polite'>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: spacing.md, marginTop: spacing.xl},
  or: {textAlign: 'center'},
  apple: {
    minHeight: TAP,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  content: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  dim: {opacity: 0.6},
});
