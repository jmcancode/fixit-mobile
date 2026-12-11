import React, {useState} from 'react';
import {Pressable, RefreshControl, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, TAP, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getSummary} from '@/services/admin';
import {BUSINESS_TZ, clock, money, since} from '@/lib/adminFormat';
import {
  Card,
  DashboardSkeleton,
  EmptyState,
  MemberBadge,
  Screen,
  SectionHeader,
  Segmented,
  StatusPill,
  Text,
} from '@/components/ui';
import {AdminHead, Biz, Row, Tile} from './parts';
import type {AdminStackParamList, AdminTabParamList} from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, 'AdminToday'>,
  NativeStackScreenProps<AdminStackParamList>
>;

type Show = 'both' | 'fix' | 'xtm';

/** What's waiting across both businesses, and today's visits. */
export function AdminTodayScreen({navigation}: Props) {
  const c = useColors();
  const [biz, setBiz] = useState<Show>('both');
  const {
    data: s,
    loading,
    refreshing,
    error,
    refresh,
    reload,
    revalidate,
  } = useAsync(getSummary);
  useRefreshOnFocus(revalidate);

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: s?.timezone ?? BUSINESS_TZ,
  });
  const showFix = biz !== 'xtm';
  const showXtm = biz !== 'fix';
  const waiting = s?.waiting ?? [];
  const requests = waiting.filter((w) => w.type === 'request');
  const payments = waiting.filter((w) => w.type === 'payment');
  const leads = waiting.filter(
    (w) => w.type === 'quote' || w.type === 'message',
  );
  const count =
    (showFix ? requests.length + payments.length : 0) +
    (showXtm ? leads.length : 0);

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={c.brandInk}
        />
      }>
      <AdminHead
        overline='Admin'
        title='Today'
        sub={
          s
            ? `${today} · ${
                count ? `${count} waiting on you` : 'Nothing waiting'
              }`
            : today
        }
        right={
          <Pressable
            onPress={() =>
              navigation.navigate('AdminTabs', {screen: 'AdminMore'})
            }
            accessibilityRole='button'
            accessibilityLabel='Switch mode'
            hitSlop={8}
            style={styles.modeBtn}>
            <Icon name='swap-horizontal' size={22} color={c.brandInk} />
          </Pressable>
        }
      />

      {error && !s ? (
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load today'
          message={error}
          actionLabel='Try again'
          onAction={reload}
        />
      ) : loading && !s ? (
        <DashboardSkeleton />
      ) : s ? (
        <>
          <Segmented<Show>
            value={biz}
            onChange={setBiz}
            options={[
              {value: 'both', label: 'Both'},
              {value: 'fix', label: 'Fix It'},
              {value: 'xtm', label: 'XTM'},
            ]}
          />

          <View style={styles.tiles}>
            {showFix ? (
              <>
                <Tile
                  label='Need a visit time'
                  value={s.fixit.needsTime}
                  sub={`${s.fixit.visitsToday} visits today`}
                  tag={biz === 'both' ? 'fix' : undefined}
                  onPress={() =>
                    navigation.navigate('AdminTabs', {
                      screen: 'AdminFixIt',
                      params: {view: 'requests'},
                    })
                  }
                />
                <Tile
                  label='Members'
                  value={s.fixit.members.active}
                  sub={`${money(s.fixit.members.monthlyRecurring)} a month`}
                  tag={biz === 'both' ? 'fix' : undefined}
                  onPress={() =>
                    navigation.navigate('AdminTabs', {
                      screen: 'AdminFixIt',
                      params: {view: 'members'},
                    })
                  }
                />
              </>
            ) : null}
            {showXtm ? (
              <>
                <Tile
                  label='New quotes'
                  value={s.xtm.newQuotes}
                  sub={`${s.xtm.openQuotes} open`}
                  tag={biz === 'both' ? 'xtm' : undefined}
                  onPress={() =>
                    navigation.navigate('AdminTabs', {
                      screen: 'AdminXtm',
                      params: {view: 'quotes'},
                    })
                  }
                />
                <Tile
                  label='Messages'
                  value={s.xtm.waitingMessages}
                  sub='waiting on a reply'
                  tag={biz === 'both' ? 'xtm' : undefined}
                  onPress={() =>
                    navigation.navigate('AdminTabs', {
                      screen: 'AdminXtm',
                      params: {view: 'messages'},
                    })
                  }
                />
              </>
            ) : null}
          </View>

          {count === 0 ? (
            <Card>
              <Text variant='h3'>You’re all caught up.</Text>
              <Text muted>
                New requests, quotes, messages and failed payments show up here
                as they come in.
              </Text>
            </Card>
          ) : null}

          {showFix && requests.length ? (
            <>
              <SectionHeader
                title={`Needs a visit time · ${requests.length}`}
                actionLabel='All requests'
                onAction={() =>
                  navigation.navigate('AdminTabs', {
                    screen: 'AdminFixIt',
                    params: {view: 'requests'},
                  })
                }
              />
              <Card padded={false} style={styles.group}>
                {requests.slice(0, 5).map((w, i, arr) => (
                  <Row
                    key={w.id}
                    title={w.title}
                    badge={<MemberBadge member={w.member} compact />}
                    sub={[w.who, w.detail].filter(Boolean).join(' · ')}
                    right={
                      <Text variant='caption' muted>
                        {since(w.since)}
                      </Text>
                    }
                    last={i === arr.length - 1}
                    onPress={() =>
                      navigation.navigate('AdminRequest', {requestId: w.id})
                    }
                  />
                ))}
              </Card>
            </>
          ) : null}

          {showFix && payments.length ? (
            <>
              <SectionHeader title='Payments that didn’t go through' />
              <Card padded={false} style={styles.group}>
                {payments.map((w, i, arr) => (
                  <Row
                    key={w.id}
                    title={w.who ?? 'Member'}
                    sub='Stripe is retrying the payment'
                    last={i === arr.length - 1}
                    onPress={() =>
                      navigation.navigate('AdminTabs', {
                        screen: 'AdminFixIt',
                        params: {view: 'members'},
                      })
                    }
                  />
                ))}
              </Card>
            </>
          ) : null}

          {showFix ? (
            <>
              <SectionHeader title='Visits today' />
              {s.today.length ? (
                <Card padded={false} style={styles.group}>
                  {s.today.map((r, i, arr) => (
                    <Row
                      key={r.id}
                      title={r.title}
                      badge={
                        <MemberBadge member={r.customer?.member} compact />
                      }
                      sub={`${clock(r.scheduledStart, s.timezone)}${
                        r.scheduledEnd
                          ? ` to ${clock(r.scheduledEnd, s.timezone)}`
                          : ''
                      } · ${[r.customer?.name, r.techName]
                        .filter(Boolean)
                        .join(' · ')}`}
                      right={<StatusPill status={r.status} />}
                      last={i === arr.length - 1}
                      onPress={() =>
                        navigation.navigate('AdminRequest', {requestId: r.id})
                      }
                    />
                  ))}
                </Card>
              ) : (
                <Text muted style={styles.note}>
                  No visits booked today.
                </Text>
              )}
            </>
          ) : null}

          {showXtm && leads.length ? (
            <>
              <SectionHeader
                title='XTM · Waiting on you'
                actionLabel='All quotes'
                onAction={() =>
                  navigation.navigate('AdminTabs', {
                    screen: 'AdminXtm',
                    params: {view: 'quotes'},
                  })
                }
              />
              <Card padded={false} style={styles.group}>
                {leads.slice(0, 6).map((w, i, arr) => (
                  <Row
                    key={`${w.type}-${w.id}`}
                    title={w.title}
                    badge={<MemberBadge member={w.member} compact />}
                    sub={[
                      w.who,
                      w.type === 'message' ? 'Message' : w.detail,
                      since(w.since),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    right={<Biz business='xtm' />}
                    last={i === arr.length - 1}
                    onPress={() =>
                      w.type === 'quote'
                        ? navigation.navigate('AdminQuote', {quoteId: w.id})
                        : navigation.navigate('AdminThread', {
                            messageId: w.id,
                            name: w.who,
                          })
                    }
                  />
                ))}
              </Card>
            </>
          ) : null}

          {showFix &&
          requests.length === 0 &&
          s.today.length === 0 &&
          s.fixit.members.active === 0 ? (
            <Text variant='small' muted style={styles.note}>
              Fix It requests from the app show here to schedule. Members show
              once someone subscribes to a plan.
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  modeBtn: {
    width: TAP,
    height: TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginVertical: spacing.lg,
  },
  group: {paddingHorizontal: spacing.lg},
  note: {marginTop: spacing.sm},
});
