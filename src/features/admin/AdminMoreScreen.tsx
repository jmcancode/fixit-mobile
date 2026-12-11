import React from 'react';
import {Alert, Linking, RefreshControl, StyleSheet} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getAuditLog} from '@/services/admin';
import {ago} from '@/lib/adminFormat';
import {useContent} from '@/providers/ContentProvider';
import {
  Card,
  ListRow,
  RowsSkeleton,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import {ModeSwitcher} from '@/features/shared/ModeSwitcher';
import {AppearanceSetting} from '@/features/shared/AppearanceSetting';
import {AdminHead, Row} from './parts';
import {describeAudit} from './AdminActivityScreen';
import type {AdminStackParamList, AdminTabParamList} from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, 'AdminMore'>,
  NativeStackScreenProps<AdminStackParamList>
>;

/** Outreach, mode, recent admin changes, the web console, appearance and the account. */
export function AdminMoreScreen({navigation}: Props) {
  const c = useColors();
  const {profile, signOut} = useAuth();
  const {config} = useContent();
  const log = useAsync(getAuditLog);
  useRefreshOnFocus(log.revalidate);
  const consoleUrl = `${config.links.xtm.replace(/\/+$/, '')}/dashboard`;
  const name =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') ||
    profile?.email ||
    'Admin';

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={log.refreshing}
          onRefresh={log.refresh}
          tintColor={c.brandInk}
        />
      }>
      <AdminHead overline='Admin' title='More' sub={name} />

      <Card padded={false} style={styles.group}>
        <ListRow
          icon='megaphone-outline'
          label='Outreach'
          value='Send a push'
          onPress={() => navigation.navigate('AdminOutreach')}
          last
        />
      </Card>

      <SectionHeader title='Open the app as' />
      <ModeSwitcher />

      <SectionHeader
        title='Recent admin changes'
        actionLabel={log.data?.length ? 'See all' : undefined}
        onAction={() => navigation.navigate('AdminActivity')}
      />
      {log.data?.length ? (
        <Card padded={false} style={styles.group}>
          {log.data.slice(0, 5).map((a, i, arr) => (
            <Row
              key={a.id}
              title={`${a.actor.name ?? 'An admin'} ${describeAudit(a)}`}
              sub={ago(a.at)}
              last={i === arr.length - 1}
            />
          ))}
        </Card>
      ) : log.loading && !log.error ? (
        <RowsSkeleton count={3} />
      ) : (
        <Text muted>{log.error ?? 'No admin changes yet.'}</Text>
      )}

      <SectionHeader title='On the web' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='desktop-outline'
          label='Plans, content and roles'
          value='xtm-construction.com'
          onPress={() => Linking.openURL(`${consoleUrl}?view=plans`)}
        />
        <ListRow
          icon='people-outline'
          label='Team + roles'
          onPress={() => Linking.openURL(`${consoleUrl}?view=team`)}
          last
        />
      </Card>

      <AppearanceSetting />

      <SectionHeader title='Account' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='person-outline'
          label='Your details'
          onPress={() => navigation.navigate('EditProfile')}
        />
        <ListRow
          icon='log-out-outline'
          label='Sign out'
          onPress={() =>
            Alert.alert('Sign out?', undefined, [
              {text: 'Cancel', style: 'cancel'},
              {
                text: 'Sign out',
                style: 'destructive',
                onPress: () => void signOut(),
              },
            ])
          }
          last
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: {paddingHorizontal: spacing.lg},
});
