import React from 'react';
import {FlatList, RefreshControl, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {formatDate, formatDateTime} from '@/lib/format';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {listMyRequests} from '@/services/requests';
import {GuestGate} from '@/features/auth/GuestPrompt';
import {
  Button,
  Card,
  EmptyState,
  ListSkeleton,
  Screen,
  StatusPill,
  Text,
} from '@/components/ui';
import {useTabBarScroll} from '@/navigation/tabBarScroll';
import type {FixRequest} from '@/types/models';
import type {
  CustomerStackParamList,
  CustomerTabParamList,
} from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Requests'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export function RequestsScreen(props: Props) {
  const {user} = useAuth();
  if (!user) {
    return (
      <GuestGate
        icon='construct-outline'
        title='Your requests live here'
        message='Create a free account to send a request with photos and see the crew’s visit report when it’s done.'
      />
    );
  }
  return <RequestsList {...props} />;
}

function RequestsList({navigation}: Props) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, revalidate} =
    useAsync(listMyRequests);
  useRefreshOnFocus(revalidate);

  const bar = useTabBarScroll();
  const newRequest = () => navigation.navigate('NewRequest');

  return (
    <Screen padded={false} clearTabBar={false}>
      <View style={styles.head}>
        <Text variant='h1'>Requests</Text>
        <Button
          label='New'
          icon='add'
          size='sm'
          fullWidth={false}
          onPress={newRequest}
        />
      </View>
      <FlatList
        data={data ?? []}
        keyExtractor={(r) => r.id}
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
              icon={error ? 'cloud-offline-outline' : 'construct-outline'}
              title={
                error ? 'Couldn’t load your requests' : 'Nothing requested yet'
              }
              message={
                error ??
                'Tell us what needs fixing. Add photos so the crew comes ready.'
              }
              actionLabel={error ? 'Try again' : 'Request a fix'}
              onAction={error ? refresh : newRequest}
            />
          )
        }
        renderItem={({item}) => (
          <RequestRow
            item={item}
            onPress={() =>
              navigation.navigate('RequestDetail', {requestId: item.id})
            }
          />
        )}
      />
    </Screen>
  );
}

function RequestRow({item, onPress}: {item: FixRequest; onPress: () => void}) {
  const c = useColors();
  const when =
    item.status === 'done'
      ? `Done ${formatDate(item.completedAt)}`
      : item.scheduledStart
      ? formatDateTime(item.scheduledStart)
      : `Sent ${formatDate(item.createdAt)}`;
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${item.title}, ${item.status}`}>
      <View style={styles.rowTop}>
        <StatusPill status={item.status} />
        <Icon name='chevron-forward' size={18} color={c.textMuted} />
      </View>
      <Text variant='h3' style={styles.title}>
        {item.title}
      </Text>
      <Text variant='small' muted>
        {[item.categoryName, item.room].filter(Boolean).join(' · ')}
      </Text>
      <Text variant='caption' color={c.textSoft} style={styles.when}>
        {when}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  list: {padding: spacing.lg, paddingTop: 0, gap: spacing.md, flexGrow: 1},
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {marginTop: spacing.md},
  when: {marginTop: spacing.sm},
});
