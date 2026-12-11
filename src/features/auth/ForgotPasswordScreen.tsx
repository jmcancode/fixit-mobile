import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing} from '@/theme';
import {authErrorMessage, useAuth} from '@/lib/auth';
import {toastSuccess} from '@/lib/toast';
import {Button, Input, Screen, Text} from '@/components/ui';
import type {AuthStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({navigation}: Props) {
  const {sendPasswordReset} = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendPasswordReset(email);
      toastSuccess(
        'Check your email',
        'We sent a link to reset your password.',
      );
      navigation.goBack();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll edges={[]}>
      <View style={styles.head}>
        <Text variant='h1'>Reset your password</Text>
        <Text muted>
          We’ll email you a link. It works for xtm-construction.com too.
        </Text>
      </View>
      <View style={styles.form}>
        <Input
          label='Email'
          value={email}
          onChangeText={setEmail}
          autoCapitalize='none'
          autoComplete='email'
          keyboardType='email-address'
          error={error}
          returnKeyType='send'
          onSubmitEditing={submit}
        />
        <Button
          label='Send reset link'
          onPress={submit}
          loading={busy}
          disabled={!email.trim()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl},
  form: {gap: spacing.md},
});
