import React, {useState} from 'react';
import {Alert, Linking, StyleSheet, View} from 'react-native';
import {spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {formatDate} from '@/lib/format';
import {toastError, toastSuccess} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {approveQuote, declineQuote, getMyDocuments} from '@/services/requests';
import {Button, Card, Input, SectionHeader, Text} from '@/components/ui';
import {
  DocLines,
  DocPill,
  docSubline,
  money,
} from '@/features/shared/JobDocuments';
import type {InvoiceDoc, QuoteDoc} from '@/types/models';

/**
 * The quotes and invoices the crew sent for one job: a Fix It request, or an
 * XTM project (`source='xtm'`, `requestId` the project's id). A quote waiting
 * on the customer can be approved (its invoice comes right back, ready to pay)
 * or declined; an invoice opens Stripe's secure page to pay, or the receipt.
 */
export function RequestDocuments({
  requestId,
  source = 'fixit',
}: {
  requestId: string;
  source?: 'fixit' | 'xtm';
}) {
  const all = useAsync(getMyDocuments);
  useRefreshOnFocus(all.revalidate);
  const quotes = (all.data?.quotes ?? []).filter(
    (q) => q.source === source && q.jobId === requestId,
  );
  const invoices = (all.data?.invoices ?? []).filter(
    (i) => i.source === source && i.jobId === requestId,
  );
  if (!quotes.length && !invoices.length) return null;
  return (
    <>
      <SectionHeader title='Quote and invoice' />
      <View style={styles.stack}>
        {invoices.map((i) => (
          <InvoiceCard key={i.id} inv={i} />
        ))}
        {quotes
          .filter((q) => q.status !== 'approved')
          .map((q) => (
            <QuoteCard key={q.id} q={q} onChanged={all.revalidate} />
          ))}
      </View>
    </>
  );
}

function Head({doc, label}: {doc: QuoteDoc | InvoiceDoc; label: string}) {
  return (
    <View style={styles.head}>
      <View style={styles.flex}>
        <Text variant='h3'>{label}</Text>
        <Text variant='caption' muted>
          {docSubline(doc)}
        </Text>
      </View>
      <DocPill doc={doc} />
    </View>
  );
}

function InvoiceCard({inv}: {inv: InvoiceDoc}) {
  const url = inv.payUrl ?? inv.receiptUrl;
  return (
    <Card style={styles.card}>
      <Head doc={inv} label={`Invoice${inv.number ? ` ${inv.number}` : ''}`} />
      <DocLines doc={inv} />
      {inv.note ? (
        <Text variant='small' muted>
          {inv.note}
        </Text>
      ) : null}
      {inv.refunded > 0 ? (
        <Text variant='small' muted>
          {money(inv.refunded)} refunded
          {inv.refunds.length ? ` ${formatDate(inv.refunds[inv.refunds.length - 1].at)}` : ''}.
          It goes back the way you paid and can take 5 to 10 business days to
          show.
        </Text>
      ) : null}
      {url ? (
        <Button
          label={inv.payUrl ? `Pay ${money(inv.total)}` : 'View receipt'}
          icon={inv.payUrl ? 'card-outline' : 'receipt-outline'}
          variant={inv.payUrl ? 'primary' : 'secondary'}
          onPress={() => Linking.openURL(url)}
          fullWidth
        />
      ) : null}
      {inv.payUrl ? (
        <Text variant='caption' muted center>
          Card, Apple Pay, Google Pay or bank, on Stripe’s secure page.
        </Text>
      ) : null}
    </Card>
  );
}

function QuoteCard({q, onChanged}: {q: QuoteDoc; onChanged: () => void}) {
  const c = useColors();
  const [busy, setBusy] = useState<'approve' | 'decline' | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');

  const approve = () =>
    Alert.alert(
      `Approve ${money(q.total)}?`,
      'Your invoice comes right after, and you can pay it here.',
      [
        {text: 'Not yet', style: 'cancel'},
        {
          text: 'Approve',
          onPress: async () => {
            setBusy('approve');
            try {
              const {invoice} = await approveQuote(q.id);
              toastSuccess('Quote approved', 'Your invoice is ready below.');
              onChanged();
              if (invoice?.payUrl) Linking.openURL(invoice.payUrl);
            } catch (e) {
              toastError('Couldn’t approve it', toApiError(e).message);
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );

  const decline = async () => {
    setBusy('decline');
    try {
      await declineQuote(q.id, reason);
      toastSuccess('Quote declined', 'We let the crew know.');
      onChanged();
    } catch (e) {
      toastError('Couldn’t decline it', toApiError(e).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card style={styles.card}>
      <Head doc={q} label={`Quote ${q.number}`} />
      <DocLines doc={q} />
      {q.note ? (
        <Text variant='small' color={c.textSoft}>
          {q.note}
        </Text>
      ) : null}
      {q.status === 'sent' ? (
        declining ? (
          <View style={styles.stack}>
            <Input
              label='Anything we should know? (optional)'
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={500}
            />
            <Button
              label='Decline quote'
              variant='danger'
              onPress={decline}
              loading={busy === 'decline'}
              fullWidth
            />
            <Button
              label='Keep it open'
              variant='ghost'
              onPress={() => setDeclining(false)}
              fullWidth
            />
          </View>
        ) : (
          <View style={styles.stack}>
            <Button
              label='Approve quote'
              icon='checkmark-circle-outline'
              onPress={approve}
              loading={busy === 'approve'}
              fullWidth
            />
            <Button
              label='Decline'
              variant='ghost'
              onPress={() => setDeclining(true)}
              fullWidth
            />
          </View>
        )
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: {gap: spacing.md},
  card: {gap: spacing.md},
  head: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md},
  flex: {flex: 1},
});
