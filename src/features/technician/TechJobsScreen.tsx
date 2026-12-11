import React from 'react';
import {FlatList, RefreshControl, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {formatDateTime, TIME_WINDOW_LABEL} from '@/lib/format';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {listJobs} from '@/services/tech';
import {
  Card,
  EmptyState,
  ListSkeleton,
  MemberBadge,
  Screen,
  StatusPill,
  Text,
} from '@/components/ui';
import {useTabBarScroll} from '@/navigation/tabBarScroll';
import type {TechStackParamList, TechTabParamList} from '@/navigation/types';
import {NEXT_LABEL, nextStep, readyToStart} from './visitSteps';
import {PaidPill} from './VisitStepsCard';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TechTabParamList, 'TechJobs'>,
  NativeStackScreenProps<TechStackParamList>
>;

/** Open jobs assigned to me, soonest first, each with its next step. */
export function TechJobsScreen({navigation}: Props) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, revalidate} =
    useAsync(listJobs);
  useRefreshOnFocus(revalidate);
  const bar = useTabBarScroll();

  return (
    <Screen padded={false} clearTabBar={false}>
      <View style={styles.head}>
        <Text variant='h1'>Jobs</Text>
      </View>
      <FlatList
        data={data ?? []}
        keyExtractor={(j) => j.id}
        {...bar.scrollProps}
        contentContainerStyle={[
          styles.list,
          {paddingBottom: spacing.lg + bar.inset},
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
            <ListSkeleton count={3} />
          ) : (
            <EmptyState
              icon={error ? 'cloud-offline-outline' : 'hammer-outline'}
              title={error ? 'Couldn’t load jobs' : 'No open jobs'}
              message={
                error ??
                'New jobs show here once the office schedules them to you.'
              }
              actionLabel={error ? 'Try again' : undefined}
              onAction={error ? refresh : undefined}
            />
          )
        }
        renderItem={({item: j}) => {
          const next = nextStep(j);
          const paid = j.payment?.status === 'paid';
          // A paid job waiting on its before photos stands out.
          const tone = readyToStart(j)
            ? {fg: c.success, bg: c.successBg}
            : {fg: c.brandInk, bg: c.brandSoft};
          return (
            <Card
              onPress={() =>
                navigation.navigate('TechJobDetail', {jobId: j.id})
              }
              accessibilityLabel={`${j.title} for ${
                j.customer?.name ?? 'customer'
              }${j.customer?.member ? ', priority customer' : ''}${
                paid ? ', paid' : ''
              }${next ? `. Next: ${NEXT_LABEL[next.key]}` : ''}`}>
              <View style={styles.rowTop}>
                <View style={styles.pills}>
                  <StatusPill status={j.status} />
                  {paid ? <PaidPill /> : null}
                  <MemberBadge member={j.customer?.member} compact />
                </View>
                <Text variant='caption' color={c.textSoft}>
                  {j.scheduledStart
                    ? formatDateTime(j.scheduledStart)
                    : TIME_WINDOW_LABEL[j.timeWindow]}
                </Text>
              </View>
              <Text variant='h3' style={styles.title}>
                {j.title}
              </Text>
              <Text variant='small' muted>
                {[j.customer?.name, j.room].filter(Boolean).join(' · ')}
              </Text>
              {j.customer?.address ? (
                <View style={styles.address}>
                  <Icon name='location-outline' size={16} color={c.brandInk} />
                  <Text
                    variant='small'
                    color={c.textSoft}
                    numberOfLines={1}
                    style={styles.flex}>
                    {j.customer.address}
                  </Text>
                </View>
              ) : null}
              {next ? (
                <View style={[styles.next, {backgroundColor: tone.bg}]}>
                  <Icon
                    name={
                      next.key === 'before'
                        ? 'camera-outline'
                        : 'arrow-forward-circle-outline'
                    }
                    size={18}
                    color={tone.fg}
                  />
                  <Text variant='smallStrong' color={tone.fg}>
                    Next: {NEXT_LABEL[next.key]}
                  </Text>
                </View>
              ) : null}
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  list: {padding: spacing.lg, paddingTop: 0, gap: spacing.md, flexGrow: 1},
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  title: {marginTop: spacing.md},
  address: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
});
