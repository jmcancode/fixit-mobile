import React, {useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {deleteAccount} from '@/services/account';
import {Button, Card, Screen, Text} from '@/components/ui';

const GONE = [
  'Your name, email and phone number',
  'Your home details and access notes',
  'Every request, its photos and the crew’s visit reports',
  'Your login, which you also use on xtm-construction.com',
];

/** In-app account deletion (App Store 5.1.1(v), Google Play data deletion). */
export function DeleteAccountScreen() {
  const c = useColors();
  const {signOut} = useAuth();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      toastSuccess('Account deleted');
      await signOut().catch(() => {}); // the login is already gone server-side
    } catch (e) {
      toastError('Couldn’t delete your account', toApiError(e).message);
      setBusy(false);
    }
  };

  const confirm = () =>
    Alert.alert(
      'Delete your account?',
      'This deletes everything listed and can’t be undone.',
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Delete', style: 'destructive', onPress: () => void run()},
      ],
    );

  return (
    <Screen scroll edges={[]}>
      <Text variant='h2' style={styles.title}>
        This deletes your account and its data
      </Text>
      <Card>
        {GONE.map((line) => (
          <View key={line} style={styles.line}>
            <Icon name='close-circle-outline' size={18} color={c.danger} />
            <Text variant='small' color={c.textSoft} style={styles.flex}>
              {line}
            </Text>
          </View>
        ))}
      </Card>
      <Text variant='small' muted style={styles.note}>
        It happens right away. If you want to come back later, you’ll create a
        new account.
      </Text>
      <Button
        label='Delete my account'
        variant='danger'
        onPress={confirm}
        loading={busy}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  title: {marginTop: spacing.lg, marginBottom: spacing.lg},
  line: {flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xs},
  note: {marginVertical: spacing.lg},
});
