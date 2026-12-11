import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {authErrorMessage, useAuth} from '@/lib/auth';
import {useContent} from '@/providers/ContentProvider';
import {Button, Input, Screen, Text} from '@/components/ui';
import type {AuthStackParamList} from '@/navigation/types';
import {SocialAuthButtons} from './SocialAuthButtons';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export function SignUpScreen({navigation}: Props) {
  const c = useColors();
  const {signUpWithEmail, enterGuestMode} = useAuth();
  const {config} = useContent();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!firstName.trim() || !email.trim() || password.length < 6) {
      setError(
        'Add your first name, email and a password of 6 or more characters.',
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signUpWithEmail(email, password, firstName, lastName);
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
          <Text variant='h1'>Create your account</Text>
          <Text muted>
            Request fixes, send photos and see every visit report.
          </Text>
        </View>
        <View style={styles.form}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Input
                label='First name'
                value={firstName}
                onChangeText={setFirstName}
                autoComplete='given-name'
                textContentType='givenName'
              />
            </View>
            <View style={styles.flex}>
              <Input
                label='Last name'
                value={lastName}
                onChangeText={setLastName}
                autoComplete='family-name'
                textContentType='familyName'
              />
            </View>
          </View>
          <Input
            label='Email'
            value={email}
            onChangeText={setEmail}
            autoCapitalize='none'
            autoComplete='email'
            keyboardType='email-address'
            textContentType='emailAddress'
          />
          <Input
            label='Password'
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete='new-password'
            textContentType='newPassword'
            hint='6 or more characters'
            error={error}
          />
          <Button label='Create account' onPress={submit} loading={busy} />
          <Text variant='caption' color={c.textMuted} center>
            By creating an account you agree to the{' '}
            <Text
              variant='caption'
              color={c.brandInk}
              onPress={() => Linking.openURL(config.links.terms)}>
              plan terms
            </Text>{' '}
            and{' '}
            <Text
              variant='caption'
              color={c.brandInk}
              onPress={() => Linking.openURL(config.links.privacy)}>
              privacy policy
            </Text>
            .
          </Text>
        </View>
        {/* An email that already has an account goes to Sign in, which
            explains how to connect Apple or Google to it. */}
        <SocialAuthButtons onLinkNeeded={() => navigation.replace('SignIn')} />
        <View style={styles.footer}>
          <Button
            label='I already have an account'
            variant='secondary'
            onPress={() => navigation.replace('SignIn')}
          />
          <Button
            label='Keep browsing'
            variant='ghost'
            onPress={enterGuestMode}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl},
  form: {gap: spacing.md},
  row: {flexDirection: 'row', gap: spacing.md},
  footer: {gap: spacing.sm, marginTop: spacing.xxl},
});
