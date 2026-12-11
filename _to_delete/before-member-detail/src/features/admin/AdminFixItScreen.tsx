import React, {useEffect, useMemo, useState} from 'react';
import {
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {listAdminRequests, listMembers} from '@/services/admin';
import {money, since} from '@/lib/adminFormat';
import {formatDate, TIME_WINDOW_LABEL} from '@/lib/format';
import {MEMBER_LABEL} from '@/lib/membership';
import {
  Chip,
  EmptyState,
  Input,
  RowsSkeleton,
  Screen,
  Segmented,
  Text,
} from '@/components/ui';
import {useTabBarScroll} from '@/navigation/tabBarScroll';
import {AdminHead, Pill, Row, type Tone} from './parts';
import type {AdminStackParamList, AdminTabParamList} from '@/navigation/types';
import type {Member, MemberStatus, RequestStatus} from '@/types/models';

type Props = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, 'AdminFixIt'>,
  NativeStackScreenProps<AdminStackParamList>
>;

type Pane = 'requests' | 'members';

const STATUSES: {id: RequestStatus; label: string}[] = [
  {id: 'requested', label: 'Needs a time'},
  {id: 'scheduled', label: 'Scheduled'},
  {id: 'on_the_way', label: 'On the way'},
  {id: 'done', label: 'Done'},
  {id: 'canceled', label: 'Canceled'},
];

const MEMBER_TONE: Partial<Record<MemberStatus, Tone>> = {
  active: 'ok',
  trialing: 'ok',
  past_due: 'warn',
  unpaid: 'danger',
};

/** Fix It requests by status, and members from Stripe. */
export function AdminFixItScreen({route, navigation}: Props) {
  const [view, setView] = useState<Pane>(route.params?.view ?? 'requests');
  useEffect(() => {
    if (route.params?.view) setView(route.params.view);
  }, [route.params?.view]);

  return (
    <Screen padded={false} clearTabBar={false}>
      <View style={styles.pad}>
        <AdminHead title='Fix It' />
        <Segmented<Pane>
          value={view}
          onChange={setView}
          options={[
            {value: 'requests', label: 'Requests'},
            {value: 'members', label: 'Members'},
          ]}
        />
      </View>
      {view === 'requests' ? (
        <Requests
          onOpen={(id) => navigation.navigate('AdminRequest', {requestId: id})}
        />
      ) : (
        <Members />
      )}
    </Screen>
  );
}

function Requests({onOpen}: {onOpen: (id: string) => void}) {
  const c = useColors();
  const [status, setStatus] = useState<RequestStatus>('requested');
  const {data, loading, refreshing, error, refresh, reload, revalidate} =
    useAsync(() => listAdminRequests(status), [status]);
  useRefreshOnFocus(revalidate);
  const bar = useTabBarScroll();

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(r) => r.id}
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
          {STATUSES.map((s) => (
            <Chip
              key={s.id}
              label={s.label}
              selected={status === s.id}
              onPress={() => setStatus(s.id)}
            />
          ))}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <RowsSkeleton flat count={6} />
        ) : (
          <EmptyState
            icon={error ? 'cloud-offline-outline' : 'construct-outline'}
            title={
              error
                ? 'Couldn’t load requests'
                : status === 'requested'
                ? 'Nothing needs a visit time'
                : 'Nothing here'
            }
            message={
              error ??
              (status === 'requested'
                ? 'New requests from members show up here to schedule.'
                : undefined)
            }
            actionLabel={error ? 'Try again' : undefined}
            onAction={error ? reload : undefined}
          />
        )
      }
      renderItem={({item: r, index}) => (
        <Row
          title={r.title}
          sub={[
            r.customer?.name ?? 'Account removed',
            r.room,
            status === 'requested'
              ? TIME_WINDOW_LABEL[r.timeWindow]?.toLowerCase()
              : r.techName,
          ]
            .filter(Boolean)
            .join(' · ')}
          right={
            <Text variant='caption' muted>
              {status === 'requested'
                ? since(r.createdAt)
                : status === 'done'
                ? formatDate(r.completedAt)
                : formatDate(r.scheduledStart)}
            </Text>
          }
          last={index === (data?.length ?? 0) - 1}
          onPress={() => onOpen(r.id)}
        />
      )}
    />
  );
}

const FILTERS: {id: string; label: string; test: (m: Member) => boolean}[] = [
  {id: 'all', label: 'All', test: () => true},
  {
    id: 'active',
    label: 'Active',
    test: (m) => m.status === 'active' || m.status === 'trialing',
  },
  {
    id: 'past_due',
    label: 'Past due',
    test: (m) => m.status === 'past_due' || m.status === 'unpaid',
  },
  {id: 'canceled', label: 'Canceled', test: (m) => m.status === 'canceled'},
];

function Members() {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, reload, revalidate} =
    useAsync(listMembers);
  useRefreshOnFocus(revalidate);
  const bar = useTabBarScroll();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const f = FILTERS.find((x) => x.id === filter)!;
    return (data ?? []).filter(
      (m) =>
        f.test(m) &&
        (!needle ||
          [m.name, m.email, m.phone].some((v) =>
            v?.toLowerCase().includes(needle),
          )),
    );
  }, [data, q, filter]);
  const active = (data ?? []).filter(
    (m) => m.status === 'active' || m.status === 'trialing',
  );
  const mrr = active.reduce((sum, m) => sum + (m.amountMonthly ?? 0), 0);

  return (
    <FlatList
      data={rows}
      keyExtractor={(m) => m.uid}
      {...bar.scrollProps}
      contentContainerStyle={[
        styles.list,
        {paddingBottom: spacing.xxxl + bar.inset},
      ]}
      keyboardShouldPersistTaps='handled'
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={c.brandInk}
        />
      }
      ListHeaderComponent={
        <View style={styles.memberHead}>
          <Input
            placeholder='Name, email or phone'
            value={q}
            onChangeText={setQ}
            accessibilityLabel='Search members'
            autoCapitalize='none'
          />
          <View style={styles.chips}>
            {FILTERS.map((f) => (
              <Chip
                key={f.id}
                label={f.label}
                selected={filter === f.id}
                onPress={() => setFilter(f.id)}
              />
            ))}
          </View>
          {data?.length ? (
            <Text variant='small' muted>
              {money(mrr)} a month from {active.length} active{' '}
              {active.length === 1 ? 'member' : 'members'}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <RowsSkeleton flat count={6} />
        ) : (
          <EmptyState
            icon={error ? 'cloud-offline-outline' : 'people-outline'}
            title={
              error
                ? 'Couldn’t load members'
                : data?.length
                ? 'No members match'
                : 'No members yet'
            }
            message={
              error ??
              (data?.length
                ? undefined
                : 'Members show here the moment someone subscribes to a plan.')
            }
            actionLabel={error ? 'Try again' : undefined}
            onAction={error ? reload : undefined}
          />
        )
      }
      renderItem={({item: m, index}) => (
        <Row
          title={m.name ?? m.email ?? 'Member'}
          sub={[
            m.cancelAtPeriodEnd && m.currentPeriodEnd
              ? `Ends ${formatDate(m.currentPeriodEnd)}`
              : null,
            `${m.visitsThisYear} ${
              m.visitsThisYear === 1 ? 'visit' : 'visits'
            } this year`,
            m.email,
          ]
            .filter(Boolean)
            .join(' · ')}
          right={
            <Pill
              label={MEMBER_LABEL[m.status] ?? m.status}
              tone={MEMBER_TONE[m.status] ?? 'muted'}
            />
          }
          last={index === rows.length - 1}
          onPress={
            m.phone
              ? () => Linking.openURL(`tel:${m.phone!.replace(/\D/g, '')}`)
              : m.email
              ? () => Linking.openURL(`mailto:${m.email}`)
              : undefined
          }
          accessibilityLabel={`${m.name ?? 'Member'}, ${
            MEMBER_LABEL[m.status]
          }. ${m.phone ? 'Call' : 'Email'}`}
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
  memberHead: {gap: spacing.sm, paddingBottom: spacing.sm},
});
