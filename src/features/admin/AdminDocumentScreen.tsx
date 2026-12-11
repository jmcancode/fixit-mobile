import React, {useState} from 'react';
import {Alert, Linking, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {toApiError} from '@/lib/api';
import {formatDate} from '@/lib/format';
import {toastError, toastSuccess} from '@/lib/toast';
import {
  getDocuments,
  markInvoicePaid,
  refundInvoice,
  voidInvoice,
  withdrawQuote,
} from '@/services/admin';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  Input,
  Screen,
  SectionHeader,
  Segmented,
  Text,
} from '@/components/ui';
import {DocLines, DocPill, money} from '@/features/shared/JobDocuments';
import type {AdminStackParamList} from '@/navigation/types';
import type {InvoiceDoc, PaidMethod, QuoteDoc} from '@/types/models';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminDocument'>;

const PAID_HOW: Record<PaidMethod, string> = {
  cash: 'in cash',
  check: 'by check',
  other: 'outside Stripe',
};
const METHODS: {value: PaidMethod; label: string}[] = [
  {value: 'cash', label: 'Cash'},
  {value: 'check', label: 'Check'},
  {value: 'other', label: 'Other'},
];
const toCents = (n: number) => Math.round(n * 100);
const parse = (s: string) => Number(s.replace(/[^0-9.]/g, ''));

/**
 * One quote or invoice, for the office: its lines and where it stands, and
 * what can be done with it. A quote waiting can be withdrawn. An open invoice
 * can be opened in Stripe, marked paid (cash or check) or voided. A paid one
 * can be refunded, in part or in full, back to how the customer paid.
 */
export function AdminDocumentScreen({navigation, route}: Props) {
  const {source, jobId, kind, id} = route.params;
  const docs = useAsync(() => getDocuments(source, jobId), [source, jobId]);
  useRefreshOnFocus(docs.revalidate);
  const doc =
    kind === 'quote'
      ? docs.data?.quotes.find((q) => q.id === id)
      : docs.data?.invoices.find((i) => i.id === id);

  if (docs.loading && !docs.data) {
    return (
      <Screen scroll edges={[]}>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!doc) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon='document-text-outline'
          title={docs.error ? 'Couldn’t load this' : 'Not found'}
          message={docs.error ?? 'It may have been removed.'}
          actionLabel='Try again'
          onAction={docs.reload}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant='h1'>
            {doc.kind === 'quote' ? 'Quote' : 'Invoice'}
            {doc.number ? ` ${doc.number}` : ''}
          </Text>
          <Text muted>
            {doc.title}
            {doc.customerName ? ` · ${doc.customerName}` : ''}
          </Text>
        </View>
        <DocPill doc={doc} />
      </View>

      <Card style={styles.card}>
        <DocLines doc={doc} />
        {doc.note ? (
          <Text variant='small' muted>
            {doc.note}
          </Text>
        ) : null}
      </Card>

      <Facts doc={doc} />

      {doc.kind === 'invoice' && doc.refunds.length > 0 ? (
        <Refunds inv={doc} />
      ) : null}

      {doc.kind === 'quote' ? (
        <QuoteActions q={doc} onChanged={docs.revalidate} />
      ) : (
        <InvoiceActions
          inv={doc}
          onChanged={docs.revalidate}
          onGone={() => navigation.goBack()}
        />
      )}
    </Screen>
  );
}

function Facts({doc}: {doc: QuoteDoc | InvoiceDoc}) {
  const lines = [
    doc.sentAt
      ? `Sent ${formatDate(doc.sentAt)}${doc.from ? ` by ${doc.from}` : ''}`
      : null,
    doc.kind === 'quote' && doc.decidedAt
      ? `${doc.status === 'approved' ? 'Approved' : 'Declined'} ${formatDate(doc.decidedAt)}`
      : null,
    doc.kind === 'quote' && doc.declineReason ? `“${doc.declineReason}”` : null,
    doc.kind === 'invoice' && doc.status === 'open' && doc.dueAt
      ? `Due ${formatDate(doc.dueAt)}`
      : null,
    doc.kind === 'invoice' && doc.paidAt
      ? `Paid ${formatDate(doc.paidAt)}${doc.paidOutside ? ` ${PAID_HOW[doc.paidOutside]}` : ''}`
      : null,
    doc.kind === 'invoice' && doc.paidNote ? doc.paidNote : null,
  ].filter(Boolean);
  if (!lines.length) return null;
  return (
    <View style={styles.facts}>
      {lines.map((l) => (
        <Text key={l} variant='small' muted>
          {l}
        </Text>
      ))}
    </View>
  );
}

function Refunds({inv}: {inv: InvoiceDoc}) {
  const c = useColors();
  return (
    <>
      <SectionHeader title='Refunds' />
      <Card style={styles.card}>
        {inv.refunds.map((r) => {
          const failed = r.status === 'failed' || r.status === 'canceled';
          return (
            <View key={r.id} style={styles.refund}>
              <View style={styles.flex}>
                <Text variant='smallStrong' color={failed ? c.danger : undefined}>
                  {failed ? `Failed: ${money(r.amount)}` : money(r.amount)}
                  {r.status === 'pending' ? ' (processing)' : ''}
                </Text>
                <Text variant='caption' muted>
                  {[formatDate(r.at), r.by ? `by ${r.by}` : null, r.note || null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>
          );
        })}
      </Card>
    </>
  );
}

function QuoteActions({q, onChanged}: {q: QuoteDoc; onChanged: () => void}) {
  const [busy, setBusy] = useState(false);
  if (q.status !== 'sent') return null;
  const withdraw = () =>
    Alert.alert(
      'Withdraw this quote?',
      'The customer can no longer approve it. You or the crew can send a new one.',
      [
        {text: 'Keep it', style: 'cancel'},
        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await withdrawQuote(q.id);
              toastSuccess('Quote withdrawn');
              onChanged();
            } catch (e) {
              toastError('Couldn’t withdraw it', toApiError(e).message);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  return (
    <View style={styles.actions}>
      <Button label='Withdraw quote' variant='danger' onPress={withdraw} loading={busy} />
    </View>
  );
}

function InvoiceActions({
  inv,
  onChanged,
  onGone,
}: {
  inv: InvoiceDoc;
  onChanged: () => void;
  onGone: () => void;
}) {
  const [mode, setMode] = useState<'refund' | 'paid' | null>(null);
  const [busy, setBusy] = useState(false);
  const done = () => {
    setMode(null);
    onChanged();
  };
  const url = inv.payUrl ?? inv.receiptUrl;
  const refundable = inv.refundable ?? 0;

  const voidIt = () =>
    Alert.alert(
      'Void this invoice?',
      'It’s voided in Stripe too, and the customer can no longer pay it.',
      [
        {text: 'Keep it', style: 'cancel'},
        {
          text: 'Void',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await voidInvoice(inv.id);
              toastSuccess('Invoice voided');
              onChanged();
              onGone();
            } catch (e) {
              toastError('Couldn’t void it', toApiError(e).message);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <View style={styles.actions}>
      {url ? (
        <Button
          label={inv.payUrl ? 'Open in Stripe' : 'View receipt'}
          icon={inv.payUrl ? 'open-outline' : 'receipt-outline'}
          variant='secondary'
          onPress={() => Linking.openURL(url)}
        />
      ) : null}

      {inv.status === 'open' && mode !== 'paid' ? (
        <>
          <Button
            label='Mark paid'
            icon='cash-outline'
            variant='secondary'
            onPress={() => setMode('paid')}
            disabled={busy}
          />
          <Button label='Void invoice' variant='ghost' onPress={voidIt} loading={busy} />
        </>
      ) : null}
      {inv.status === 'open' && mode === 'paid' ? (
        <MarkPaid inv={inv} onCancel={() => setMode(null)} onDone={done} />
      ) : null}

      {refundable > 0 && mode !== 'refund' ? (
        <Button
          label='Refund'
          icon='return-down-back-outline'
          variant='secondary'
          onPress={() => setMode('refund')}
        />
      ) : null}
      {refundable > 0 && mode === 'refund' ? (
        <Refund inv={inv} onCancel={() => setMode(null)} onDone={done} />
      ) : null}

      {inv.status === 'paid' && inv.paidOutside ? (
        <Text variant='caption' muted center>
          Paid {PAID_HOW[inv.paidOutside]}, so refund it the same way.
        </Text>
      ) : null}
    </View>
  );
}

function MarkPaid({
  inv,
  onCancel,
  onDone,
}: {
  inv: InvoiceDoc;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [method, setMethod] = useState<PaidMethod>('check');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = useColors();

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await markInvoicePaid(inv.id, method, note);
      toastSuccess('Marked paid', `${money(inv.total)} ${PAID_HOW[method]}.`);
      onDone();
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Text variant='h3'>Mark {money(inv.total)} paid</Text>
      <Segmented
        value={method}
        options={METHODS}
        onChange={setMethod}
        accessibilityLabel='How they paid'
      />
      <Input
        label={method === 'check' ? 'Check number (optional)' : 'Note (optional)'}
        value={note}
        onChangeText={setNote}
        maxLength={500}
      />
      <Text variant='caption' muted>
        Stripe marks it paid with no charge, and the customer can no longer pay
        it online.
      </Text>
      {error ? (
        <Text variant='small' color={c.danger} accessibilityLiveRegion='polite'>
          {error}
        </Text>
      ) : null}
      <Button label='Mark paid' onPress={save} loading={busy} />
      <Button label='Cancel' variant='ghost' onPress={onCancel} disabled={busy} />
    </Card>
  );
}

function Refund({
  inv,
  onCancel,
  onDone,
}: {
  inv: InvoiceDoc;
  onCancel: () => void;
  onDone: () => void;
}) {
  const max = inv.refundable ?? 0;
  const [amount, setAmount] = useState(String(max));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = useColors();
  const n = parse(amount);
  const ok = amount.trim() !== '' && n > 0 && toCents(n) <= toCents(max);
  const full = ok && toCents(n) === toCents(max);
  const who = inv.customerName?.split(' ')[0] ?? 'the customer';

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await refundInvoice(inv.id, {amount: full ? undefined : n, note});
      toastSuccess('Refund sent', `${money(n)} back to ${who}. They get a notification.`);
      onDone();
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = () =>
    Alert.alert(
      `Refund ${money(n)} to ${who}?`,
      'It goes back to the card or bank they paid with and can take 5 to 10 business days to show. This can’t be undone.',
      [
        {text: 'Not yet', style: 'cancel'},
        {text: 'Refund', style: 'destructive', onPress: run},
      ],
    );

  return (
    <Card style={styles.card}>
      <Text variant='h3'>Refund</Text>
      <Input
        label='Amount ($)'
        hint={`Up to ${money(max)}`}
        keyboardType='decimal-pad'
        value={amount}
        onChangeText={setAmount}
        error={amount.trim() !== '' && !ok ? `Up to ${money(max)}` : null}
      />
      <Input
        label='Reason (only the office sees this)'
        value={note}
        onChangeText={setNote}
        maxLength={500}
      />
      {error ? (
        <Text variant='small' color={c.danger} accessibilityLiveRegion='polite'>
          {error}
        </Text>
      ) : null}
      <Button
        label={ok ? `Refund ${money(n)}` : 'Refund'}
        variant='danger'
        onPress={confirm}
        loading={busy}
        disabled={!ok}
      />
      <Button label='Cancel' variant='ghost' onPress={onCancel} disabled={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  flex: {flex: 1, gap: spacing.xs},
  card: {gap: spacing.md},
  facts: {gap: spacing.xs, marginTop: spacing.md},
  refund: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  actions: {gap: spacing.sm, marginTop: spacing.xl},
});
