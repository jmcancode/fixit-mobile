import React, {useEffect, useMemo, useState} from 'react';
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
import {listMyMessages, listMyProjects} from '@/services/projects';
import {GuestGate} from '@/features/auth/GuestPrompt';
import {
  Button,
  Card,
  EmptyState,
  ListSkeleton,
  ProjectStatusPill,
  Screen,
  Segmented,
  StatusPill,
  Text,
} from '@/components/ui';
import {useTabBarScroll} from '@/navigation/tabBarScroll';
import type {FixRequest, MyMessage, MyProject} from '@/types/models';
import type {
  CustomerStackParamList,
  CustomerTabParamList,
} from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Requests'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

type Pane = 'requests' | 'messages';

// Fix It requests and XTM projects share one list, newest first.
type Job =
  | {kind: 'fixit'; id: string; at: string; r: FixRequest}
  | {kind: 'xtm'; id: string; at: string; p: MyProject};

// XTM records are the extra here: if they can't load, the Fix It list still
// shows rather than the whole tab failing.
async function loadAll() {
  const [requests, projects, messages] = await Promise.all([
    listMyRequests(),
    listMyProjects().catch(() => [] as MyProject[]),
    listMyMessages().catch(() => [] as MyMessage[]),
  ]);
  return {requests, projects, messages};
}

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

function RequestsList({navigation, route}: Props) {
  const c = useColors();
  const {data, loading, refreshing, error, refresh, revalidate} =
    useAsync(loadAll);
  useRefreshOnFocus(revalidate);

  // A push for a reply opens this tab on Messages.
  const asked = route.params?.view;
  const [pane, setPane] = useState<Pane>(asked ?? 'requests');
  useEffect(() => {
    if (asked) setPane(asked);
  }, [asked]);

  const bar = useTabBarScroll();
  const newRequest = () => navigation.navigate('NewRequest');

  const jobs = useMemo<Job[]>(() => {
    if (!data) return [];
    const fixit: Job[] = data.requests.map((r) => ({
      kind: 'fixit',
      id: `fixit-${r.id}`,
      at: r.createdAt ?? '',
      r,
    }));
    const xtm: Job[] = data.projects.map((p) => ({
      kind: 'xtm',
      id: `xtm-${p.id}`,
      at: p.createdAt ?? '',
      p,
    }));
    return [...fixit, ...xtm].sort((a, b) => b.at.localeCompare(a.at));
  }, [data]);
  const messages = data?.messages ?? [];
  // Messages only gets a tab once there's a conversation to show.
  const showPanes = messages.length > 0 || pane === 'messages';

  const listProps = {
    ...bar.scrollProps,
    contentContainerStyle: [
      styles.list,
      {paddingBottom: spacing.lg + bar.inset},
    ],
    refreshControl: (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={refresh}
        tintColor={c.brandInk}
      />
    ),
  };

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
      {showPanes ? (
        <View style={styles.panes}>
          <Segmented<Pane>
            value={pane}
            onChange={setPane}
            accessibilityLabel='Show'
            options={[
              {value: 'requests', label: 'Requests'},
              {value: 'messages', label: 'Messages'},
            ]}
          />
        </View>
      ) : null}

      {pane === 'messages' ? (
        <FlatList
          key='messages'
          data={messages}
          keyExtractor={(m) => m.id}
          {...listProps}
          ListEmptyComponent={
            loading ? (
              <ListSkeleton count={2} />
            ) : (
              <EmptyState
                icon='chatbubbles-outline'
                title='No messages yet'
                message='Conversations with XTM Construction show up here.'
              />
            )
          }
          renderItem={({item}) => (
            <MessageRow
              item={item}
              onPress={() =>
                navigation.navigate('Thread', {messageId: item.id})
              }
            />
          )}
        />
      ) : (
        <FlatList
          key='requests'
          data={jobs}
          keyExtractor={(j) => j.id}
          {...listProps}
          ListEmptyComponent={
            loading ? (
              <ListSkeleton count={3} />
            ) : (
              <EmptyState
                icon={error ? 'cloud-offline-outline' : 'construct-outline'}
                title={
                  error
                    ? 'Couldn’t load your requests'
                    : 'Nothing requested yet'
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
          renderItem={({item}) =>
            item.kind === 'fixit' ? (
              <RequestRow
                item={item.r}
                onPress={() =>
                  navigation.navigate('RequestDetail', {requestId: item.r.id})
                }
              />
            ) : (
              <ProjectRow
                item={item.p}
                onPress={() =>
                  navigation.navigate('Project', {projectId: item.p.id})
                }
              />
            )
          }
        />
      )}
    </Screen>
  );
}

function RowTop({children}: {children: React.ReactNode}) {
  const c = useColors();
  return (
    <View style={styles.rowTop}>
      {children}
      <Icon name='chevron-forward' size={18} color={c.textMuted} />
    </View>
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
      <RowTop>
        <StatusPill status={item.status} />
      </RowTop>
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

function ProjectRow({item, onPress}: {item: MyProject; onPress: () => void}) {
  const c = useColors();
  const title = item.title || item.serviceType || 'Your project';
  const when = item.visit?.when ?? `Sent ${formatDate(item.createdAt)}`;
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}, XTM Construction`}>
      <RowTop>
        <ProjectStatusPill
          status={item.status}
          onTheWay={item.visit?.status === 'on_the_way'}
        />
      </RowTop>
      <Text variant='h3' style={styles.title}>
        {title}
      </Text>
      <Text variant='small' muted>
        {['XTM Construction', item.title ? item.serviceType : null]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Text variant='caption' color={c.textSoft} style={styles.when}>
        {when}
      </Text>
    </Card>
  );
}

function MessageRow({item, onPress}: {item: MyMessage; onPress: () => void}) {
  const c = useColors();
  const replied = item.lastReplyRole === 'admin';
  const at = item.lastReplyAt ?? item.createdAt;
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${item.service || 'Message'}, ${
        replied ? 'XTM replied' : 'waiting on XTM'
      }`}>
      <RowTop>
        <Text variant='smallStrong' color={replied ? c.brandInk : c.textMuted}>
          {replied ? 'XTM replied' : 'Waiting on XTM'}
        </Text>
      </RowTop>
      <Text variant='h3' style={styles.title}>
        {item.service || 'Your message'}
      </Text>
      <Text variant='small' muted numberOfLines={2}>
        {item.preview || item.message}
      </Text>
      <Text variant='caption' color={c.textSoft} style={styles.when}>
        {formatDate(at)}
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
  panes: {paddingHorizontal: spacing.lg, paddingBottom: spacing.md},
  list: {padding: spacing.lg, paddingTop: 0, gap: spacing.md, flexGrow: 1},
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {marginTop: spacing.md},
  when: {marginTop: spacing.sm},
});
