import React, {useState} from 'react';
import {RefreshControl, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getCrewBoard, listAdminRequests, listQuotes} from '@/services/admin';
import {clock, dayLabel, dayLong, openCount, zonedDay} from '@/lib/adminFormat';
import {
  Card,
  EmptyState,
  MemberBadge,
  ScheduleSkeleton,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
} from '@/components/ui';
import {AdminHead, Option, Pill, Row} from './parts';
import type {AdminStackParamList, AdminTabParamList} from '@/navigation/types';
import type {MemberTag, XtmQuote} from '@/types/models';

type Props = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, 'AdminSchedule'>,
  NativeStackScreenProps<AdminStackParamList>
>;

// One booked visit on the day list, from either business.
type Booked = {
  key: string;
  start: string;
  title: string;
  sub: string;
  member?: MemberTag | null;
  right: React.ReactNode;
  open: () => void;
};

async function load() {
  const [board, scheduled, onTheWay, quotes] = await Promise.all([
    getCrewBoard(),
    listAdminRequests('scheduled'),
    listAdminRequests('on_the_way'),
    // XTM site visits share the crew calendar; the day still loads without them.
    listQuotes().catch(() => [] as XtmQuote[]),
  ]);
  return {
    board,
    visits: [...onTheWay, ...scheduled],
    quotes: quotes.filter((q) => q.visit?.start),
  };
}

/** Each work day: who's free, and the visits already booked (Fix It and XTM). */
export function AdminScheduleScreen({navigation}: Props) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, reload, revalidate} =
    useAsync(load);
  useRefreshOnFocus(revalidate);
  const [picked, setPicked] = useState<string | null>(null);

  const board = data?.board;
  const day = picked ?? board?.days[0] ?? null;
  const now = new Date();
  const today = board ? zonedDay(now, board.timezone) : null;
  const onDay = (start: string | null | undefined) =>
    !!start && !!board && zonedDay(start, board.timezone) === day;
  const booked: Booked[] = board
    ? [
        ...(data?.visits ?? [])
          .filter((v) => onDay(v.scheduledStart))
          .map((v) => ({
            key: `r-${v.id}`,
            start: v.scheduledStart!,
            title: v.title,
            sub: `${clock(v.scheduledStart, board.timezone)} · ${[
              v.customer?.name,
              v.techName,
            ]
              .filter(Boolean)
              .join(' · ')}`,
            member: v.customer?.member,
            right: <StatusPill status={v.status} />,
            open: () =>
              navigation.navigate('AdminRequest', {requestId: v.id}),
          })),
        ...(data?.quotes ?? [])
          .filter((q) => onDay(q.visit?.start))
          .map((q) => ({
            key: `q-${q.id}`,
            start: q.visit!.start!,
            title: q.title || q.serviceType || 'XTM project',
            sub: `${clock(q.visit!.start, board.timezone)} · ${[
              'XTM',
              q.name,
              q.visit!.techName,
            ]
              .filter(Boolean)
              .join(' · ')}`,
            member: q.member,
            right: (
              <Pill
                label={
                  q.visit!.status === 'on_the_way' ? 'On the way' : 'Site visit'
                }
                tone='info'
              />
            ),
            open: () => navigation.navigate('AdminQuote', {quoteId: q.id}),
          })),
      ].sort((a, b) => a.start.localeCompare(b.start))
    : [];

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
        overline='Crew'
        title='Schedule'
        sub='Who’s free, and what’s booked, day by day.'
      />

      {error && !data ? (
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load the schedule'
          message={error}
          actionLabel='Try again'
          onAction={reload}
        />
      ) : loading && !data ? (
        <ScheduleSkeleton />
      ) : board && day ? (
        <>
          <View style={styles.days}>
            {board.days.map((d) => (
              <Option
                key={d}
                label={d === today ? 'Today' : dayLabel(d)}
                selected={d === day}
                onPress={() => setPicked(d)}
              />
            ))}
          </View>

          <SectionHeader title={dayLong(day)} />
          {board.crew.length === 0 ? (
            <Card>
              <Text variant='h3'>No one is on the crew yet.</Text>
              <Text muted>
                Add crew in Team + roles on xtm-construction.com/dashboard.
              </Text>
            </Card>
          ) : (
            <Card padded={false} style={styles.group}>
              {board.crew.map((m, i, arr) => {
                const open = openCount(board, m.uid, day, now);
                const booked = (m.booked[day] ?? []).length;
                return (
                  <Row
                    key={m.uid}
                    title={m.firstName ?? m.name ?? 'Crew'}
                    sub={`${booked} booked of ${board.windows.length}`}
                    right={
                      <Pill
                        label={
                          open > 0
                            ? `${open} open`
                            : day === today && booked < board.windows.length
                            ? 'Day’s done'
                            : 'Full'
                        }
                        tone={
                          open === 0
                            ? 'muted'
                            : open === board.windows.length
                            ? 'ok'
                            : 'info'
                        }
                      />
                    }
                    last={i === arr.length - 1}
                  />
                );
              })}
            </Card>
          )}

          <SectionHeader title='Visits' />
          {booked.length ? (
            <Card padded={false} style={styles.group}>
              {booked.map((v, i, arr) => (
                <Row
                  key={v.key}
                  title={v.title}
                  sub={v.sub}
                  badge={<MemberBadge member={v.member} compact />}
                  right={v.right}
                  last={i === arr.length - 1}
                  onPress={v.open}
                />
              ))}
            </Card>
          ) : (
            <Text muted>No visits booked for this day.</Text>
          )}
        </>
      ) : (
        <EmptyState
          icon='calendar-outline'
          title='No work days to show'
          message='Set work days in Plans + content, Scheduling, on xtm-construction.com/dashboard.'
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  group: {paddingHorizontal: spacing.lg},
});
