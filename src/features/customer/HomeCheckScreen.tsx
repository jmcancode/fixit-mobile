import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing} from '@/theme';
import {eligibility} from '@/lib/eligibility';
import {useContent} from '@/providers/ContentProvider';
import {useRequireAccount} from '@/features/auth/GuestPrompt';
import {Button, Screen} from '@/components/ui';
import type {CustomerStackParamList} from '@/navigation/types';
import {ChecklistCard} from './ChecklistCard';

type Props = NativeStackScreenProps<CustomerStackParamList, 'HomeCheck'>;

/**
 * The plan check, opened from the plan card on Home: tick what keeps coming
 * back and the meter says whether a plan makes sense. This is the checklist
 * that used to fill Home, with the same buttons. Items and messages come
 * from fixitContent/checklist.
 */
export function HomeCheckScreen({navigation}: Props) {
  const {checklist} = useContent();
  const requireAccount = useRequireAccount();
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const result = useMemo(
    () => eligibility(checklist, checked),
    [checklist, checked],
  );

  const seePlans = () => navigation.navigate('CustomerTabs', {screen: 'Plans'});

  // Prefill the request with the first thing they checked.
  const requestFix = () =>
    requireAccount('Sign in to send a request to the crew.', () => {
      const first = [...checked][0];
      const [categoryId, itemId] = first ? first.split('.') : [];
      navigation.navigate(
        'NewRequest',
        categoryId ? {categoryId, itemId} : undefined,
      );
    });

  return (
    <Screen scroll edges={[]}>
      <View style={styles.body}>
        <ChecklistCard checked={checked} onChange={setChecked} />
        {/* Same order as the checklist always had on Home. */}
        <View style={styles.actions}>
          {result.met ? (
            <>
              <Button
                label='Request a fix'
                icon='construct-outline'
                onPress={requestFix}
              />
              <Button
                label='See plans'
                variant='secondary'
                onPress={seePlans}
              />
            </>
          ) : (
            <>
              <Button label='See plans' onPress={seePlans} />
              <Button
                label='Request a fix'
                variant='secondary'
                onPress={requestFix}
              />
            </>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {paddingVertical: spacing.lg, gap: spacing.lg},
  actions: {gap: spacing.sm},
});
