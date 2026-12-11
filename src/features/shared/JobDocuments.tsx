import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {spacing, useColors} from '@/theme';
import {formatDate, formatPrice} from '@/lib/format';
import {Card, Text} from '@/components/ui';
import type {InvoiceDoc, QuoteDoc} from '@/types/models';

// Quotes and invoices on a job, the same list for the crew, the admins and the
// customer. `onOpen` makes a row tappable (the customer reviews or pays).

export const money = (n: number) => formatPrice(Math.round(n * 100) / 100);

type Doc = QuoteDoc | InvoiceDoc;

const LABEL: Record<string, string> = {
  sent: 'Waiting',
  approved: 'Approved',
  declined: 'Declined',
  void: 'Withdrawn',
  open: 'Due',
  paid: 'Paid',
  refunded: 'Refunded',
  uncollectible: 'Written off',
};

/** What the pill says: a partly refunded invoice says so. */
export function docLabel(doc: Doc): string {
  if (doc.kind === 'invoice' && doc.status === 'void') return 'Void';
  if (doc.kind === 'invoice' && doc.status === 'paid' && doc.refunded > 0)
    return 'Part refunded';
  return LABEL[doc.status] ?? doc.status;
}

export function DocPill({doc}: {doc: Doc}) {
  const c = useColors();
  const tone =
    doc.status === 'approved' || doc.status === 'paid'
      ? {fg: c.success, bg: c.successBg}
      : doc.status === 'sent' || doc.status === 'open'
      ? {fg: c.warning, bg: c.warningBg}
      : {fg: c.textMuted, bg: c.surfaceAlt};
  return (
    <View style={[styles.pill, {backgroundColor: tone.bg}]}>
      <Text variant='caption' color={tone.fg}>
        {docLabel(doc)}
      </Text>
    </View>
  );
}

export function docSubline(doc: Doc): string {
  const who = doc.from ? `from ${doc.from}` : '';
  if (doc.kind === 'invoice') {
    if (doc.status === 'paid' || doc.status === 'refunded') {
      return [
        `Paid ${formatDate(doc.paidAt)}`,
        doc.refunded > 0 ? `${money(doc.refunded)} refunded` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    }
    if (doc.status === 'open' && doc.dueAt)
      return [`Due ${formatDate(doc.dueAt)}`, who].filter(Boolean).join(' · ');
  }
  if (doc.kind === 'quote' && doc.status === 'declined')
    return doc.declineReason ? `Declined: ${doc.declineReason}` : 'Declined';
  return [`Sent ${formatDate(doc.sentAt)}`, who].filter(Boolean).join(' · ');
}

export function DocumentRows({
  quotes,
  invoices,
  onOpen,
}: {
  quotes: QuoteDoc[];
  invoices: InvoiceDoc[];
  onOpen?: (doc: Doc) => void;
}) {
  const c = useColors();
  const docs: Doc[] = [...invoices, ...quotes].sort((a, b) =>
    (b.sentAt ?? '').localeCompare(a.sentAt ?? ''),
  );
  if (!docs.length) return null;
  return (
    <Card padded={false} style={styles.card}>
      {docs.map((d, i) => {
        const row = (
          <View
            style={[
              styles.row,
              i < docs.length - 1 && {
                borderBottomColor: c.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}>
            <View style={styles.main}>
              <Text variant='smallStrong'>
                {d.kind === 'quote' ? 'Quote' : 'Invoice'}
                {d.number ? ` ${d.number}` : ''}
              </Text>
              <Text variant='caption' muted>
                {docSubline(d)}
              </Text>
            </View>
            <View style={styles.side}>
              <Text variant='smallStrong'>{money(d.total)}</Text>
              <DocPill doc={d} />
            </View>
          </View>
        );
        return onOpen ? (
          <Pressable
            key={`${d.kind}-${d.id}`}
            onPress={() => onOpen(d)}
            accessibilityRole='button'
            accessibilityLabel={`${d.kind === 'quote' ? 'Quote' : 'Invoice'}, ${money(
              d.total,
            )}, ${docLabel(d)}`}
            style={({pressed}) => pressed && styles.pressed}>
            {row}
          </Pressable>
        ) : (
          <View key={`${d.kind}-${d.id}`}>{row}</View>
        );
      })}
    </Card>
  );
}

/** The priced lines, the member discount and the total. */
export function DocLines({doc}: {doc: Doc}) {
  const c = useColors();
  return (
    <View style={styles.lines}>
      {doc.items.map((l, i) => (
        <View key={i} style={styles.line}>
          <Text variant='small' style={styles.main}>
            {l.description}
            {l.qty !== 1 ? ` (${l.qty} × ${money(l.unitPrice)})` : ''}
          </Text>
          <Text variant='small'>{money(l.amount)}</Text>
        </View>
      ))}
      {doc.discount > 0 ? (
        <View style={styles.line}>
          <Text variant='small' color={c.success} style={styles.main}>
            Home Plan discount ({doc.discountPercent}%)
          </Text>
          <Text variant='small' color={c.success}>
            −{money(doc.discount)}
          </Text>
        </View>
      ) : null}
      <View style={[styles.line, styles.total, {borderTopColor: c.border}]}>
        <Text variant='smallStrong' style={styles.main}>
          Total
        </Text>
        <Text variant='smallStrong'>{money(doc.total)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {paddingHorizontal: spacing.lg},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  main: {flex: 1},
  side: {alignItems: 'flex-end', gap: spacing.xs},
  pill: {
    borderRadius: 999,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  pressed: {opacity: 0.6},
  lines: {gap: spacing.sm},
  line: {flexDirection: 'row', gap: spacing.md},
  total: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
});
