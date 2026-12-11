import React, {useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {authErrorMessage, useAuth} from '@/lib/auth';
import {Button, Input, Screen, Text} from '@/components/ui';
import type {AuthStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({navigation}: Props) {
  const c = useColors();
  const {signInWithEmail, enterGuestMode} = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signInWithEmail(email, password);
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll edges={[]}>
        <View style={styles.head}>
          <Text variant='h1'>Welcome back</Text>
          <Text muted>Use the same login as xtm-construction.com.</Text>
        </View>
        <View style={styles.form}>
          <Input
            label='Email'
            value={email}
            onChangeText={setEmail}
            autoCapitalize='none'
            autoComplete='email'
            keyboardType='email-address'
            textContentType='username'
            returnKeyType='next'
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <Input
            ref={passwordRef}
            label='Password'
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete='password'
            textContentType='password'
            returnKeyType='go'
            onSubmitEditing={submit}
            error={error}
          />
          <Button label='Sign in' onPress={submit} loading={busy} />
          <Button
            label='Forgot password?'
            variant='ghost'
            onPress={() => navigation.navigate('ForgotPassword')}
          />
        </View>
        <View style={styles.footer}>
          <Text variant='small' muted center>
            New here?
          </Text>
          <Button
            label='Create account'
            variant='secondary'
            onPress={() => navigation.replace('SignUp')}
          />
          <Button
            label='Keep browsing'
            variant='ghost'
            onPress={enterGuestMode}
          />
        </View>
        <Text variant='caption' color={c.textMuted} center>
          Signing in agrees to the plan terms and privacy policy.
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl},
  form: {gap: spacing.md},
  footer: {gap: spacing.sm, marginTop: spacing.xxl, marginBottom: spacing.lg},
});
