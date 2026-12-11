import React, {useCallback} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import {useAuth} from '@/lib/auth';
import {spacing} from '@/theme';
import {Button, EmptyState, Screen} from '@/components/ui';

/**
 * Guests can check their home and see plans (App Review 5.1.1(v)). Anything
 * tied to a person (a request, an account) asks them to sign in, in context.
 */
export function useRequireAccount() {
  const {user, exitGuestMode} = useAuth();
  return useCallback(
    (reason: string, action: () => void) => {
      if (user) {
        action();
        return;
      }
      Alert.alert('Create a free account', reason, [
        {text: 'Not now', style: 'cancel'},
        {text: 'Sign in', onPress: () => exitGuestMode('SignIn')},
        {text: 'Create account', onPress: () => exitGuestMode('SignUp')},
      ]);
    },
    [user, exitGuestMode],
  );
}

/** Full-screen stand-in for a tab that needs an account. */
export function GuestGate({
  icon,
  title,
  message,
  footer,
}: {
  icon: string;
  title: string;
  message: string;
  /** Settings that don't need an account, under the sign-in buttons. */
  footer?: React.ReactNode;
}) {
  const {exitGuestMode} = useAuth();
  return (
    <Screen>
      <View style={styles.center}>
        <EmptyState icon={icon} title={title} message={message} />
        <View style={styles.actions}>
          <Button
            label='Create account'
            variant='cta'
            size='lg'
            onPress={() => exitGuestMode('SignUp')}
          />
          <Button
            label='Sign in'
            variant='secondary'
            onPress={() => exitGuestMode('SignIn')}
          />
        </View>
      </View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center'},
  actions: {gap: spacing.sm},
  footer: {paddingBottom: spacing.lg},
});
