import React from 'react';
import {FlatList, RefreshControl, StyleSheet} from 'react-native';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {getAuditLog} from '@/services/admin';
import {ago} from '@/lib/adminFormat';
import {EmptyState, RowsSkeleton} from '@/components/ui';
import {Biz, Row} from './parts';
import type {AuditEntry} from '@/types/models';

const KEY_NAME: Record<string, string> = {
  config: 'business info and scheduling',
  plans: 'plans',
  checklist: 'the checklist',
  faq: 'the FAQ',
  landing: 'the Fix It landing page',
};

/** One admin change in plain words: "booked a visit for 2026-12-10". */
export function describeAudit(a: AuditEntry): string {
  const d = a.details as Record<string, unknown>;
  switch (a.action) {
    case 'content.publish': {
      const key = a.target.split('/').pop() ?? '';
      return `published ${KEY_NAME[key] ?? key}`;
    }
    case 'roles.set': {
      const parts: string[] = [];
      if (typeof d.isTechnician === 'boolean')
        parts.push(
          d.isTechnician
            ? 'added someone to the crew'
            : 'took someone off the crew',
        );
      if (typeof d.isAdmin === 'boolean')
        parts.push(d.isAdmin ? 'made someone an admin' : 'removed an admin');
      return parts.join(' and ') || 'changed someone’s access';
    }
    case 'request.schedule':
      return `booked a visit${d.date ? ` for ${d.date}` : ''}`;
    case 'request.reschedule':
      return `moved a visit${d.date ? ` to ${d.date}` : ''}`;
    case 'request.cancel':
      return 'canceled a request';
    case 'xtm.quote.status':
      return `moved a quote to ${String(d.after ?? '').replace('_', ' ')}`;
    case 'outreach.send':
      return `sent a push${d.title ? `: “${String(d.title)}”` : ''}`;
    default:
      return a.label;
  }
}

/** Every admin change, newest first. */
export function AdminActivityScreen() {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, reload} =
    useAsync(getAuditLog);
  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(a) => a.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={c.brandInk}
        />
      }
      ListEmptyComponent={
        loading ? (
          <RowsSkeleton flat count={8} />
        ) : (
          <EmptyState
            icon={error ? 'cloud-offline-outline' : 'time-outline'}
            title={error ? 'Couldn’t load activity' : 'No admin changes yet'}
            message={
              error ??
              'Bookings, cancellations, role changes and publishes are recorded here.'
            }
            actionLabel={error ? 'Try again' : undefined}
            onAction={error ? reload : undefined}
          />
        )
      }
      renderItem={({item: a, index}) => (
        <Row
          title={`${a.actor.name ?? 'An admin'} ${describeAudit(a)}`}
          sub={ago(a.at)}
          right={<Biz business={a.action.startsWith('xtm.') ? 'xtm' : 'fix'} />}
          last={index === (data?.length ?? 0) - 1}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    flexGrow: 1,
  },
});
