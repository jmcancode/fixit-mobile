import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing} from '@/theme';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {updateMe} from '@/services/account';
import {Button, Input, Screen, Text} from '@/components/ui';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'HomeDetails'>;

/** Where the crew goes and what they should know before they knock. */
export function HomeDetailsScreen({navigation}: Props) {
  const {profile, setProfile} = useAuth();
  const h = profile?.home ?? {};
  const [line1, setLine1] = useState(h.line1 ?? '');
  const [line2, setLine2] = useState(h.line2 ?? '');
  const [city, setCity] = useState(h.city ?? 'San Antonio');
  const [state, setState] = useState(h.state ?? 'TX');
  const [zip, setZip] = useState(h.zip ?? '');
  const [accessNotes, setAccessNotes] = useState(h.accessNotes ?? '');
  const [details, setDetails] = useState(h.details ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const updated = await updateMe({
        home: {line1, line2, city, state, zip, accessNotes, details},
      });
      setProfile(updated);
      toastSuccess('Home saved');
      navigation.goBack();
    } catch (e) {
      toastError('Couldn’t save', toApiError(e).message);
      setBusy(false);
    }
  };

  return (
    <Screen scroll edges={[]}>
      <Text muted style={styles.lead}>
        Only you and the crew assigned to your visit can see this.
      </Text>
      <View style={styles.form}>
        <Input
          label='Street address'
          value={line1}
          onChangeText={setLine1}
          autoComplete='street-address'
          textContentType='streetAddressLine1'
        />
        <Input
          label='Apt, suite, gate (optional)'
          value={line2}
          onChangeText={setLine2}
          textContentType='streetAddressLine2'
        />
        <View style={styles.row}>
          <View style={styles.city}>
            <Input
              label='City'
              value={city}
              onChangeText={setCity}
              textContentType='addressCity'
            />
          </View>
          <View style={styles.state}>
            <Input
              label='State'
              value={state}
              onChangeText={setState}
              autoCapitalize='characters'
              maxLength={2}
            />
          </View>
          <View style={styles.zip}>
            <Input
              label='ZIP'
              value={zip}
              onChangeText={setZip}
              keyboardType='number-pad'
              maxLength={5}
              textContentType='postalCode'
            />
          </View>
        </View>
        <Input
          label='Access notes'
          placeholder='Gate code, pets, where to park'
          value={accessNotes}
          onChangeText={setAccessNotes}
          multiline
          maxLength={500}
        />
        <Input
          label='About the home'
          placeholder='Year built, two story, anything the crew should know'
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={1000}
        />
        <Button label='Save' onPress={save} loading={busy} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: {marginTop: spacing.lg, marginBottom: spacing.lg},
  form: {gap: spacing.md},
  row: {flexDirection: 'row', gap: spacing.sm},
  city: {flex: 2},
  state: {flex: 1},
  zip: {flex: 1.3},
});
