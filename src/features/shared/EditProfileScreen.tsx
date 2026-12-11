import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {spacing} from '@/theme';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {updateMe} from '@/services/account';
import {Button, Input, Screen, Text} from '@/components/ui';

export function EditProfileScreen() {
  const navigation = useNavigation();
  const {profile, setProfile} = useAuth();
  const [firstName, setFirstName] = useState(profile?.firstName ?? '');
  const [lastName, setLastName] = useState(profile?.lastName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      setProfile(await updateMe({firstName, lastName, phone}));
      toastSuccess('Saved');
      navigation.goBack();
    } catch (e) {
      toastError('Couldn’t save', toApiError(e).message);
      setBusy(false);
    }
  };

  return (
    <Screen scroll edges={[]}>
      <Text muted style={styles.lead}>
        Your name and phone also show on xtm-construction.com.
      </Text>
      <View style={styles.form}>
        <Input
          label='First name'
          value={firstName}
          onChangeText={setFirstName}
          textContentType='givenName'
        />
        <Input
          label='Last name'
          value={lastName}
          onChangeText={setLastName}
          textContentType='familyName'
        />
        <Input
          label='Phone'
          value={phone}
          onChangeText={setPhone}
          keyboardType='phone-pad'
          textContentType='telephoneNumber'
          hint='So the crew can call when they’re on the way'
        />
        <Input
          label='Email'
          value={profile?.email ?? ''}
          editable={false}
          hint='Email changes go through support.'
        />
        <Button label='Save' onPress={save} loading={busy} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: {marginTop: spacing.lg, marginBottom: spacing.lg},
  form: {gap: spacing.md},
});
