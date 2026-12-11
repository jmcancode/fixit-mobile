import React, {useEffect, useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {authErrorMessage, linkMessage, useAuth} from '@/lib/auth';
import {Button, Card, Input, Screen, Text} from '@/components/ui';
import type {AuthStackParamList} from '@/navigation/types';
import {SocialAuthButtons} from './SocialAuthButtons';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({navigation}: Props) {
  const c = useColors();
  const {signInWithEmail, enterGuestMode, pendingLink, cancelPendingLink} =
    useAuth();
  const [email, setEmail] = useState(pendingLink?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  // Apple or Google found an existing account: fill in its email and put the
  // cursor in the password, the one thing left to type.
  const linkEmail = pendingLink?.email;
  useEffect(() => {
    if (!linkEmail) return;
    setEmail(linkEmail);
    setError(null);
    passwordRef.current?.focus();
  }, [linkEmail]);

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
        {pendingLink ? (
          <Card style={styles.notice}>
            <Text variant='small'>{linkMessage(pendingLink)}</Text>
            <Button
              label='Not now'
              variant='ghost'
              size='sm'
              fullWidth={false}
              onPress={cancelPendingLink}
            />
          </Card>
        ) : null}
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
        <SocialAuthButtons />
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
  notice: {gap: spacing.sm, marginBottom: spacing.lg},
  footer: {gap: spacing.sm, marginTop: spacing.xxl, marginBottom: spacing.lg},
});
