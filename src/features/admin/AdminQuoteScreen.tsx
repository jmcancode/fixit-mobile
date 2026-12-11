import React, {useState} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {toApiError} from '@/lib/api';
import {formatDateTime, telHref} from '@/lib/format';
import {toastError, toastSuccess} from '@/lib/toast';
import {QUOTE_STATUSES, quoteLabel} from '@/lib/adminFormat';
import {listQuotes, setQuoteStatus} from '@/services/admin';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import {Option, Pill} from './parts';
import {QUOTE_TONE} from './AdminXtmScreen';
import type {AdminStackParamList} from '@/navigation/types';
import type {QuoteStatus} from '@/types/models';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminQuote'>;

/** One XTM quote request: what they asked for, and where it stands. */
export function AdminQuoteScreen({route}: Props) {
  const {quoteId} = route.params;
  const {data, loading, error, reload, setData} = useAsync(listQuotes);
  const [busy, setBusy] = useState<QuoteStatus | null>(null);
  const q = data?.find((x) => x.id === quoteId);

  if (loading && !data) {
    return (
      <Screen scroll>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!q) {
    return (
      <EmptyState
        icon='document-text-outline'
        title={error ? 'Couldn’t load this quote' : 'Quote not found'}
        message={error ?? 'It may have been deleted on xtm-construction.com.'}
        actionLabel='Try again'
        onAction={reload}
      />
    );
  }

  const move = async (status: QuoteStatus) => {
    if (status === q.status) return;
    setBusy(status);
    try {
      const updated = await setQuoteStatus(q.id, status);
      setData((prev) => (prev ?? []).map((x) => (x.id === q.id ? updated : x)));
      toastSuccess(`Moved to ${quoteLabel(status)}`);
    } catch (e) {
      toastError('Couldn’t update the quote', toApiError(e).message);
    } finally {
      setBusy(null);
    }
  };

  const facts = [
    ['Service', q.serviceType],
    ['Budget', q.budget],
    ['Timeframe', q.timeframe],
    ['Target date', q.targetDate],
    ['Address', q.address],
    ['Submitted', formatDateTime(q.createdAt)],
    ['Account', q.hasAccount ? 'Signed in on the site' : 'No account'],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <Screen scroll>
      <View style={styles.head}>
        <Pill label={quoteLabel(q.status)} tone={QUOTE_TONE[q.status]} />
        <Text variant='h1'>{q.title || q.serviceType || 'Quote request'}</Text>
        <Text muted>{q.name ?? 'Unknown'}</Text>
      </View>

      <Card style={styles.block}>
        <Text>{q.project || 'No description.'}</Text>
      </Card>

      <Card style={styles.block}>
        {facts.map(([k, v]) => (
          <View key={k} style={styles.fact}>
            <Text variant='small' muted style={styles.key}>
              {k}
            </Text>
            <Text variant='small' style={styles.flex}>
              {v}
            </Text>
          </View>
        ))}
      </Card>

      <View style={styles.actions}>
        {q.phone ? (
          <Button
            label='Call'
            icon='call-outline'
            variant='secondary'
            onPress={() => Linking.openURL(telHref(q.phone!))}
          />
        ) : null}
        {q.email ? (
          <Button
            label='Email'
            icon='mail-outline'
            variant='secondary'
            onPress={() =>
              Linking.openURL(
                `mailto:${q.email}?subject=${encodeURIComponent(
                  `Your ${q.serviceType ?? 'project'} quote`,
                )}`,
              )
            }
          />
        ) : null}
      </View>

      <SectionHeader title='Status' />
      <View style={styles.options}>
        {QUOTE_STATUSES.map((s) => (
          <Option
            key={s.id}
            label={s.label}
            sub={busy === s.id ? 'Saving…' : undefined}
            selected={q.status === s.id}
            disabled={!!busy}
            onPress={() => move(s.id)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg},
  block: {marginTop: spacing.lg, gap: spacing.sm},
  fact: {flexDirection: 'row', gap: spacing.md},
  key: {width: 96},
  actions: {flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg},
  options: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
});
