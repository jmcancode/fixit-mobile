import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {spacing} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getDocuments} from '@/services/admin';
import {Button, SectionHeader, Text} from '@/components/ui';
import {DocumentRows} from '@/features/shared/JobDocuments';
import type {AdminStackParamList} from '@/navigation/types';

type Nav = NativeStackNavigationProp<AdminStackParamList>;

/**
 * Quotes and invoices on a request. The office sends either one here, booked
 * or not, and taps one to withdraw, void, mark paid or refund it.
 */
export function AdminDocuments({
  source,
  jobId,
  navigation,
}: {
  source: 'xtm' | 'fixit';
  jobId: string;
  navigation: Pick<Nav, 'navigate'>;
}) {
  const docs = useAsync(() => getDocuments(source, jobId), [source, jobId]);
  useRefreshOnFocus(docs.revalidate);
  const d = docs.data;
  if (!d) return null;

  const none = !d.quotes.length && !d.invoices.length;
  const canSend = d.pricing?.canSend === true;
  const compose = (kind: 'quote' | 'invoice') =>
    navigation.navigate('AdminNewDocument', {source, jobId, kind});

  return (
    <>
      <SectionHeader title='Quotes and invoices' />
      {none ? (
        <Text variant='small' muted style={styles.empty}>
          {canSend
            ? 'Nothing sent yet.'
            : 'Nothing sent yet. This request has no customer account or email to send to.'}
        </Text>
      ) : (
        <DocumentRows
          quotes={d.quotes}
          invoices={d.invoices}
          onOpen={(doc) =>
            navigation.navigate('AdminDocument', {source, jobId, kind: doc.kind, id: doc.id})
          }
        />
      )}
      {canSend ? (
        <View style={styles.send}>
          <Button
            label='New quote'
            icon='document-text-outline'
            variant='secondary'
            size='sm'
            fullWidth={false}
            style={styles.flex}
            onPress={() => compose('quote')}
          />
          <Button
            label='New invoice'
            icon='receipt-outline'
            variant='secondary'
            size='sm'
            fullWidth={false}
            style={styles.flex}
            onPress={() => compose('invoice')}
          />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  empty: {marginBottom: spacing.sm},
  send: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm},
  flex: {flex: 1},
});
