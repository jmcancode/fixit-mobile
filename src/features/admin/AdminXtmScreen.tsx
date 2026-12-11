import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, RefreshControl, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {listMessages, listQuotes} from '@/services/admin';
import {ago, QUOTE_STATUSES, quoteLabel} from '@/lib/adminFormat';
import {
  Chip,
  EmptyState,
  MemberBadge,
  RowsSkeleton,
  Screen,
  Segmented,
} from '@/components/ui';
import {useTabBarScroll} from '@/navigation/tabBarScroll';
import {AdminHead, Pill, Row, type Tone} from './parts';
import type {AdminStackParamList, AdminTabParamList} from '@/navigation/types';
import type {QuoteStatus, XtmMessage} from '@/types/models';

type Props = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, 'AdminXtm'>,
  NativeStackScreenProps<AdminStackParamList>
>;

type Pane = 'quotes' | 'messages';

export const QUOTE_TONE: Record<QuoteStatus, Tone> = {
  new: 'warn',
  in_review: 'info',
  scheduled: 'info',
  in_progress: 'info',
  completed: 'ok',
  cancelled: 'muted',
};

const waiting = (m: XtmMessage) =>
  !m.lastReplyRole || m.lastReplyRole === 'customer';

/** XTM Construction's quote requests and messages from xtm-construction.com. */
export function AdminXtmScreen({route, navigation}: Props) {
  const [pane, setPane] = useState<Pane>(route.params?.view ?? 'quotes');
  useEffect(() => {
    if (route.params?.view) setPane(route.params.view);
  }, [route.params?.view]);

  return (
    <Screen padded={false} clearTabBar={false}>
      <View style={styles.pad}>
        <AdminHead title='XTM Construction' />
        <Segmented<Pane>
          value={pane}
          onChange={setPane}
          options={[
            {value: 'quotes', label: 'Quotes'},
            {value: 'messages', label: 'Messages'},
          ]}
        />
      </View>
      {pane === 'quotes' ? (
        <Quotes
          onOpen={(id) => navigation.navigate('AdminQuote', {quoteId: id})}
        />
      ) : (
        <Messages
          onOpen={(m) =>
            navigation.navigate('AdminThread', {messageId: m.id, name: m.name})
          }
        />
      )}
    </Screen>
  );
}

function Quotes({onOpen}: {onOpen: (id: string) => void}) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, reload, revalidate} =
    useAsync(listQuotes);
  useRefreshOnFocus(revalidate);
  const bar = useTabBarScroll();
  const [filter, setFilter] = useState<'open' | QuoteStatus | 'all'>('open');
  const rows = useMemo(
    () =>
      (data ?? []).filter((q) =>
        filter === 'all'
          ? true
          : filter === 'open'
          ? !['completed', 'cancelled'].includes(q.status)
          : q.status === filter,
      ),
    [data, filter],
  );
  const count = (id: string) =>
    (data ?? []).filter((q) =>
      id === 'open'
        ? !['completed', 'cancelled'].includes(q.status)
        : q.status === id,
    ).length;

  return (
    <FlatList
      data={rows}
      keyExtractor={(q) => q.id}
      {...bar.scrollProps}
      contentContainerStyle={[
        styles.list,
        {paddingBottom: spacing.xxxl + bar.inset},
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={c.brandInk}
        />
      }
      ListHeaderComponent={
        <View style={styles.chips}>
          {[
            {id: 'open', label: 'Open'},
            ...QUOTE_STATUSES.slice(0, 5),
            {id: 'all', label: 'All'},
          ].map((f) => (
            <Chip
              key={f.id}
              label={f.label}
              count={f.id === 'all' ? undefined : count(f.id) || undefined}
              selected={filter === f.id}
              onPress={() => setFilter(f.id as typeof filter)}
            />
          ))}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <RowsSkeleton flat count={6} />
        ) : (
          <EmptyState
            icon={error ? 'cloud-offline-outline' : 'document-text-outline'}
            title={
              error
                ? 'Couldn’t load quotes'
                : data?.length
                ? 'Nothing here'
                : 'No quote requests yet'
            }
            message={
              error ??
              (data?.length
                ? undefined
                : 'Requests from the quote form on xtm-construction.com show here.')
            }
            actionLabel={error ? 'Try again' : undefined}
            onAction={error ? reload : undefined}
          />
        )
      }
      renderItem={({item: q, index}) => (
        <Row
          title={q.title || q.serviceType || 'Quote request'}
          badge={<MemberBadge member={q.member} compact />}
          sub={[
            q.name,
            q.visit?.when
              ? `Visit ${q.visit.when}${
                  q.visit.techName ? ` with ${q.visit.techName}` : ''
                }`
              : q.serviceType,
            ago(q.createdAt),
          ]
            .filter(Boolean)
            .join(' · ')}
          right={
            <Pill label={quoteLabel(q.status)} tone={QUOTE_TONE[q.status]} />
          }
          last={index === rows.length - 1}
          onPress={() => onOpen(q.id)}
        />
      )}
    />
  );
}

function Messages({onOpen}: {onOpen: (m: XtmMessage) => void}) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, reload, revalidate} =
    useAsync(listMessages);
  useRefreshOnFocus(revalidate);
  const bar = useTabBarScroll();
  const rows = useMemo(
    () =>
      [...(data ?? [])].sort((a, b) => Number(waiting(b)) - Number(waiting(a))),
    [data],
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(m) => m.id}
      {...bar.scrollProps}
      contentContainerStyle={[
        styles.list,
        {paddingBottom: spacing.xxxl + bar.inset},
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={c.brandInk}
        />
      }
      ListEmptyComponent={
        loading ? (
          <RowsSkeleton flat count={6} />
        ) : (
          <EmptyState
            icon={error ? 'cloud-offline-outline' : 'chatbubbles-outline'}
            title={error ? 'Couldn’t load messages' : 'No messages yet'}
            message={
              error ??
              'Messages from the contact form on xtm-construction.com show here.'
            }
            actionLabel={error ? 'Try again' : undefined}
            onAction={error ? reload : undefined}
          />
        )
      }
      renderItem={({item: m, index}) => (
        <Row
          title={m.name ?? 'Unknown sender'}
          badge={<MemberBadge member={m.member} compact />}
          sub={[m.service, m.preview].filter(Boolean).join(' · ')}
          right={
            <Pill
              label={
                m.lastReplyRole === 'customer'
                  ? 'They replied'
                  : m.lastReplyRole === 'admin'
                  ? 'Replied'
                  : 'No reply yet'
              }
              tone={waiting(m) ? 'warn' : 'ok'}
            />
          }
          last={index === rows.length - 1}
          onPress={() => onOpen(m)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  pad: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    flexGrow: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
});
