import React, {useState} from 'react';
import {RefreshControl, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getCrewBoard, listAdminRequests} from '@/services/admin';
import {clock, dayLabel, dayLong, openCount, zonedDay} from '@/lib/adminFormat';
import {
  Card,
  EmptyState,
  ScheduleSkeleton,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
} from '@/components/ui';
import {AdminHead, Option, Pill, Row} from './parts';
import type {AdminStackParamList, AdminTabParamList} from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, 'AdminSchedule'>,
  NativeStackScreenProps<AdminStackParamList>
>;

async function load() {
  const [board, scheduled, onTheWay] = await Promise.all([
    getCrewBoard(),
    listAdminRequests('scheduled'),
    listAdminRequests('on_the_way'),
  ]);
  return {board, visits: [...onTheWay, ...scheduled]};
}

/** Each work day: who's free, and the visits already booked. */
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
  const visits = (data?.visits ?? [])
    .filter(
      (v) =>
        v.scheduledStart &&
        board &&
        zonedDay(v.scheduledStart, board.timezone) === day,
    )
    .sort((a, b) =>
      (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? ''),
    );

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
        overline='Fix It San Antonio'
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
          {visits.length ? (
            <Card padded={false} style={styles.group}>
              {visits.map((v, i, arr) => (
                <Row
                  key={v.id}
                  title={v.title}
                  sub={`${clock(v.scheduledStart, board.timezone)} · ${[
                    v.customer?.name,
                    v.techName,
                  ]
                    .filter(Boolean)
                    .join(' · ')}`}
                  right={<StatusPill status={v.status} />}
                  last={i === arr.length - 1}
                  onPress={() =>
                    navigation.navigate('AdminRequest', {requestId: v.id})
                  }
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
