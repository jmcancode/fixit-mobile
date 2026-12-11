import React, {useCallback, useEffect, useLayoutEffect, useMemo} from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
} from 'react-native';
import {CommonActions} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {recency, timeAgo} from '@/lib/format';
import {haptic} from '@/lib/haptics';
import {markRead, setUnread} from '@/lib/inbox';
import {pushTarget} from '@/lib/pushRouting';
import {toastError} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {
  listNotifications,
  markNotificationsRead,
} from '@/services/notifications';
import {EmptyState, RowsSkeleton, Screen, Text} from '@/components/ui';
import type {AppNotification} from '@/types/models';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'Notifications'>;

const GROUPS = ['Today', 'This week', 'Earlier'] as const;

/**
 * Every push the customer has been sent, newest first, whether or not it
 * reached a phone. Unread ones carry a dot until they're opened. A row opens
 * the same screen its push does, on top of this list, so Back comes here.
 */
export function NotificationsScreen({navigation}: Props) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, revalidate, setData} =
    useAsync(listNotifications);
  useRefreshOnFocus(revalidate);

  const unread = data?.unread ?? 0;
  useEffect(() => {
    if (data) setUnread(data.unread);
  }, [data]);

  const sections = useMemo(() => {
    const list = data?.notifications ?? [];
    return GROUPS.map((title) => ({
      title,
      data: list.filter((n) => recency(n.createdAt) === title),
    })).filter((s) => s.data.length);
  }, [data]);

  const markAll = useCallback(async () => {
    haptic('selection');
    setData((prev) => ({
      unread: 0,
      notifications: (prev?.notifications ?? []).map((n) => ({
        ...n,
        read: true,
      })),
    }));
    setUnread(0);
    try {
      setUnread(await markNotificationsRead());
    } catch (e) {
      toastError('Couldn’t mark them read', toApiError(e).message);
      revalidate();
    }
  }, [setData, revalidate]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: unread
        ? () => (
            <Pressable
              onPress={markAll}
              hitSlop={12}
              accessibilityRole='button'
              accessibilityLabel='Mark all as read'>
              <Text variant='bodyStrong' color={c.brandInk}>
                Mark all read
              </Text>
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, unread, markAll, c.brandInk]);

  const open = (n: AppNotification) => {
    if (!n.read) {
      setData((prev) => ({
        unread: Math.max(0, (prev?.unread ?? 1) - 1),
        notifications: (prev?.notifications ?? []).map((x) =>
          x.id === n.id ? {...x, read: true} : x,
        ),
      }));
      markRead(n.id);
    }
    const target = pushTarget({...n.data, type: n.type ?? n.data.type});
    if (!target) return;
    if (target.kind === 'link') {
      Linking.openURL(target.url).catch(() => {});
      return;
    }
    if (target.role !== 'customer') return;
    // The ticket itself, on top of this list. A target with no ticket (billing
    // opens Account) goes to its tab.
    const to = target.screen
      ? {name: target.screen, params: target.params}
      : {name: target.tab.screen, params: target.tab.params};
    navigation.dispatch(CommonActions.navigate(to));
  };

  if (loading && !data) {
    return (
      <Screen scroll edges={[]}>
        <RowsSkeleton count={6} flat style={styles.skeleton} />
      </Screen>
    );
  }

  return (
    <Screen padded={false} edges={[]}>
      <SectionList
        sections={sections}
        keyExtractor={(n) => n.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={c.brandInk}
          />
        }
        renderSectionHeader={({section}) => (
          <Text variant='smallStrong' muted style={styles.group}>
            {section.title}
          </Text>
        )}
        ItemSeparatorComponent={Separator}
        renderItem={({item}) => (
          <NotificationRow item={item} onPress={() => open(item)} />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            {error ? (
              <EmptyState
                icon='cloud-offline-outline'
                title='Couldn’t load notifications'
                message={error}
                actionLabel='Try again'
                onAction={refresh}
              />
            ) : (
              <EmptyState
                icon='notifications-outline'
                title='You’re all caught up'
                message='Visit times, project updates, quotes, invoices and replies from the crew land here.'
              />
            )}
          </View>
        }
      />
    </Screen>
  );
}

function Separator() {
  const c = useColors();
  return <View style={[styles.separator, {backgroundColor: c.border}]} />;
}

// What the row's icon says it's about.
function iconFor(n: AppNotification): string {
  switch (n.type ?? n.data.type) {
    case 'request':
      return 'construct-outline';
    case 'billing':
      return 'card-outline';
    case 'xtm-update':
      return n.data.messageId
        ? 'chatbubble-ellipses-outline'
        : 'hammer-outline';
    case 'outreach':
      return 'megaphone-outline';
    default:
      return 'notifications-outline';
  }
}

function NotificationRow({
  item,
  onPress,
}: {
  item: AppNotification;
  onPress: () => void;
}) {
  const c = useColors();
  const when = timeAgo(item.createdAt);
  return (
    <Pressable
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      accessibilityRole='button'
      accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${
        item.body
      }. ${when}`}
      style={({pressed}) => [
        styles.row,
        pressed && {backgroundColor: c.surfaceAlt},
      ]}>
      <View style={styles.dotSlot}>
        {item.read ? null : (
          <View style={[styles.dot, {backgroundColor: c.brandAlt}]} />
        )}
      </View>
      <View style={[styles.icon, {backgroundColor: c.brandSoft}]}>
        <Icon name={iconFor(item) as never} size={20} color={c.brandInk} />
      </View>
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text
            variant='bodyStrong'
            numberOfLines={1}
            style={styles.flex}
            color={item.read ? c.textSoft : c.text}>
            {item.title}
          </Text>
          <Text variant='caption' muted>
            {when}
          </Text>
        </View>
        {item.body ? (
          <Text
            variant='small'
            numberOfLines={2}
            color={item.read ? c.textMuted : c.textSoft}>
            {item.body}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const ICON = 40;

const styles = StyleSheet.create({
  flex: {flex: 1},
  list: {paddingBottom: spacing.xxl, flexGrow: 1},
  // The list runs edge to edge for its rows; the empty state keeps the
  // screen's side margin like every other tab.
  empty: {paddingHorizontal: spacing.lg},
  skeleton: {paddingTop: spacing.lg},
  group: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: TAP + spacing.lg,
    paddingVertical: spacing.md,
    paddingRight: spacing.lg,
  },
  dotSlot: {
    width: spacing.lg,
    height: ICON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {width: 8, height: 8, borderRadius: radius.pill},
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  text: {flex: 1, gap: 2},
  titleLine: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg + ICON + spacing.md,
  },
});
