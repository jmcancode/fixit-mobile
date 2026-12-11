import React, {useMemo, useState} from 'react';
import {Alert, Pressable, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {toastSuccess} from '@/lib/toast';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  Input,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import {money} from '@/features/shared/JobDocuments';
import type {DocLineInput, JobPricing} from '@/types/models';

type Line = {key: number; description: string; qty: string; price: string};

let seq = 1;
const blank = (): Line => ({key: seq++, description: '', qty: '1', price: ''});
const num = (s: string) => Number(s.replace(/[^0-9.]/g, ''));

/**
 * Price a job and send it: a quote the customer approves (which sends the
 * invoice), or an invoice they pay. Line by line, with the member discount
 * worked in, then one confirm before it goes. The crew's job screen and the
 * office's request screens both use it; each passes how it loads and sends.
 */
export function DocumentEditor({
  kind,
  pricing,
  loading,
  error: loadError,
  onRetry,
  send: sendDoc,
  onSent,
  noAddress,
}: {
  kind: 'quote' | 'invoice';
  pricing: JobPricing | null | undefined;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  send: (input: {items: DocLineInput[]; note?: string}) => Promise<unknown>;
  onSent: () => void;
  /** What to do when there's no one to send to. */
  noAddress: string;
}) {
  const c = useColors();
  const [lines, setLines] = useState<Line[]>(() => [blank()]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const word = kind === 'quote' ? 'quote' : 'invoice';

  const ready = lines.filter(
    (l) => l.description.trim() && num(l.qty) > 0 && l.price.trim() !== '',
  );
  const totals = useMemo(() => {
    const subtotal = ready.reduce(
      (s, l) => s + Math.round(num(l.qty) * num(l.price) * 100),
      0,
    );
    const pct = pricing?.discountPercent ?? 0;
    const discount = Math.round((subtotal * pct) / 100);
    return {
      subtotal: subtotal / 100,
      discount: discount / 100,
      total: (subtotal - discount) / 100,
    };
  }, [ready, pricing?.discountPercent]);

  if (loading) {
    return (
      <Screen scroll edges={[]}>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!pricing) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load this job'
          message={loadError ?? undefined}
          actionLabel='Try again'
          onAction={onRetry}
        />
      </Screen>
    );
  }

  const set = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? {...l, ...patch} : l)));
  const remove = (key: number) =>
    setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.key !== key) : ls));

  const incomplete = lines.some(
    (l) =>
      (l.description.trim() || l.price.trim()) &&
      !(l.description.trim() && num(l.qty) > 0 && l.price.trim() !== ''),
  );
  const who = pricing.customerName?.split(' ')[0] ?? 'the customer';

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const input = {
        items: ready.map((l) => ({
          description: l.description.trim(),
          qty: num(l.qty),
          unitPrice: num(l.price),
        })),
        note: note.trim() || undefined,
      };
      await sendDoc(input);
      toastSuccess(
        kind === 'quote' ? 'Quote sent' : 'Invoice sent',
        pricing.hasAccount
          ? `${who} can open it now.`
          : `${who} sees it after signing in with the email on the request.`,
      );
      onSent();
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = () =>
    Alert.alert(
      `Send this ${word} to ${who}?`,
      `${money(totals.total)}${
        kind === 'quote'
          ? '. When they approve it, the invoice goes out on its own.'
          : '. They pay it on Stripe’s secure page.'
      }`,
      [
        {text: 'Not yet', style: 'cancel'},
        {text: `Send ${word}`, onPress: send},
      ],
    );

  return (
    <Screen scroll edges={[]}>
      <View style={styles.head}>
        <Text variant='h1'>
          {kind === 'quote' ? 'New quote' : 'New invoice'}
        </Text>
        <Text muted>
          {pricing.title}
          {pricing.customerName ? ` · ${pricing.customerName}` : ''}
        </Text>
      </View>

      {!pricing.canSend ? (
        <Card>
          <Text variant='h3'>No one to send it to</Text>
          <Text muted>{noAddress}</Text>
        </Card>
      ) : (
        <>
          {!pricing.hasAccount ? (
            <Card style={[styles.note, {backgroundColor: c.warningBg}]}>
              <Text variant='small' color={c.textSoft}>
                {who} doesn’t have an account yet. They’ll see this {word} once
                they sign in at xtm-construction.com with the email on the
                request.
              </Text>
            </Card>
          ) : null}

          <SectionHeader title='Lines' />
          {lines.map((l, i) => (
            <Card key={l.key} style={styles.line}>
              <View style={styles.lineHead}>
                <Text variant='smallStrong'>Line {i + 1}</Text>
                {lines.length > 1 ? (
                  <Pressable
                    onPress={() => remove(l.key)}
                    accessibilityRole='button'
                    accessibilityLabel={`Remove line ${i + 1}`}
                    hitSlop={12}>
                    <Icon name='close-circle-outline' size={22} color={c.textMuted} />
                  </Pressable>
                ) : null}
              </View>
              <Input
                label='What'
                placeholder='e.g. Replace kitchen faucet'
                value={l.description}
                onChangeText={(t) => set(l.key, {description: t})}
                maxLength={200}
              />
              <View style={styles.pair}>
                <View style={styles.flex}>
                  <Input
                    label='Qty'
                    keyboardType='decimal-pad'
                    value={l.qty}
                    onChangeText={(t) => set(l.key, {qty: t})}
                  />
                </View>
                <View style={styles.flex2}>
                  <Input
                    label='Price each ($)'
                    keyboardType='decimal-pad'
                    placeholder='0.00'
                    value={l.price}
                    onChangeText={(t) => set(l.key, {price: t})}
                  />
                </View>
              </View>
            </Card>
          ))}
          <Button
            label='Add a line'
            icon='add'
            variant='secondary'
            onPress={() => setLines((ls) => [...ls, blank()])}
            disabled={lines.length >= 40}
          />

          <Input
            label={`Note for ${who} (optional)`}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={1000}
          />

          <Card style={styles.totals}>
            <View style={styles.row}>
              <Text muted style={styles.flex}>
                Subtotal
              </Text>
              <Text>{money(totals.subtotal)}</Text>
            </View>
            {pricing.discountPercent > 0 ? (
              <View style={styles.row}>
                <Text color={c.success} style={styles.flex}>
                  Home Plan discount ({pricing.discountPercent}%)
                </Text>
                <Text color={c.success}>−{money(totals.discount)}</Text>
              </View>
            ) : null}
            <View style={styles.row}>
              <Text variant='h3' style={styles.flex}>
                Total
              </Text>
              <Text variant='h3'>{money(totals.total)}</Text>
            </View>
          </Card>

          {error ? (
            <Text variant='small' color={c.danger} accessibilityLiveRegion='polite'>
              {error}
            </Text>
          ) : null}
          <Button
            label={`Send ${word}`}
            icon='paper-plane-outline'
            onPress={confirm}
            loading={busy}
            disabled={!ready.length || incomplete || totals.total <= 0}
            fullWidth
          />
          {incomplete ? (
            <Text variant='small' muted center>
              Finish or remove the half-filled line first.
            </Text>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {gap: spacing.xs, marginTop: spacing.lg, marginBottom: spacing.md},
  note: {marginBottom: spacing.sm},
  line: {gap: spacing.sm, marginBottom: spacing.md},
  lineHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pair: {flexDirection: 'row', gap: spacing.md},
  flex: {flex: 1},
  flex2: {flex: 2},
  totals: {gap: spacing.sm, marginVertical: spacing.lg},
  row: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
});
