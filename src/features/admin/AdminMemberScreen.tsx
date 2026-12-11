import React from 'react';
import {
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {formatDate, telHref} from '@/lib/format';
import {ago, initials, money} from '@/lib/adminFormat';
import {MEMBER_LABEL} from '@/lib/membership';
import {toastError} from '@/lib/toast';
import {getMember} from '@/services/admin';
import {
  Card,
  DetailSkeleton,
  EmptyState,
  ListRow,
  MemberBadge,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
} from '@/components/ui';
import {MEMBER_TONE, Pill, Row} from './parts';
import type {AdminStackParamList} from '@/navigation/types';
import type {
  AdminMemberDetail,
  AdminMemberDevice,
  AdminRequestRow,
  DevicePermission,
} from '@/types/models';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminMember'>;

const SIGN_IN: Record<string, string> = {
  password: 'Email',
  'apple.com': 'Apple',
  'google.com': 'Google',
  phone: 'Phone',
};

const PERMISSION: Record<DevicePermission, string> = {
  granted: 'on',
  provisional: 'quiet',
  limited: 'limited',
  approximate: 'approximate',
  denied: 'off',
  skipped: 'not now',
  not_asked: 'not asked',
  unavailable: 'unavailable',
};

function open(url: string, what: string) {
  Linking.openURL(url).catch(() =>
    toastError(`Couldn’t open ${what}`, 'This device can’t handle it.'),
  );
}

/**
 * One member, the way the office needs them: how to reach them, their plan
 * and visits, the home, their requests, how they hear from us, and the
 * phones they use. Opened from Fix It › Members and from a request.
 */
export function AdminMemberScreen({route, navigation}: Props) {
  const {uid, name: listedName} = route.params;
  const c = useColors();
  const q = useAsync(() => getMember(uid), [uid]);
  useRefreshOnFocus(q.revalidate);
  const m = q.data;

  if (q.loading && !m) {
    return (
      <Screen scroll>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!m) {
    return (
      <EmptyState
        icon='cloud-offline-outline'
        title='Couldn’t load this member'
        message={q.error ?? undefined}
        actionLabel='Try again'
        onAction={q.reload}
      />
    );
  }

  const name = m.name ?? m.email ?? listedName ?? 'Member';
  const plan = m.membership;
  const staff = [
    m.roles.isAdmin ? 'Admin' : null,
    m.roles.isTechnician ? 'Crew' : null,
  ].filter(Boolean);
  const headline = [
    // An active member's plan is on the badge.
    m.member ? null : plan ? plan.planName ?? plan.plan : 'No plan',
    m.joinedAt ? `Joined ${formatDate(m.joinedAt)}` : null,
    ...staff,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          tintColor={c.brandInk}
        />
      }>
      <View style={styles.head}>
        <View style={[styles.avatar, {backgroundColor: c.brandSoft}]}>
          <Text variant='h2' color={c.brandInk}>
            {initials(name)}
          </Text>
        </View>
        <Text variant='h1' accessibilityRole='header' style={styles.center}>
          {name}
        </Text>
        <Text muted style={styles.center}>
          {headline}
        </Text>
        {m.member ? (
          <MemberBadge member={m.member} style={styles.badge} />
        ) : plan ? (
          <Pill
            label={MEMBER_LABEL[plan.status] ?? plan.status}
            tone={MEMBER_TONE[plan.status] ?? 'muted'}
          />
        ) : null}
      </View>

      <Actions m={m} />

      <SectionHeader title='Contact' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='call-outline'
          label='Phone'
          value={m.phone ?? 'Not added'}
          onPress={m.phone ? () => open(telHref(m.phone!), 'Phone') : undefined}
        />
        <ListRow
          icon='mail-outline'
          label='Email'
          value={m.email ?? 'Not added'}
          onPress={m.email ? () => open(`mailto:${m.email}`, 'Mail') : undefined}
        />
        <ListRow
          icon='key-outline'
          label='Signs in with'
          value={
            m.signInMethods.map((p) => SIGN_IN[p] ?? p).join(', ') || 'Unknown'
          }
        />
        <ListRow
          icon='time-outline'
          label='Last signed in'
          value={m.lastSignInAt ? ago(m.lastSignInAt) : 'Unknown'}
          last
        />
      </Card>

      <Plan m={m} />
      <Home m={m} />

      <SectionHeader title='Requests' />
      {m.requests.length ? (
        <Card padded={false} style={styles.group}>
          {m.requests.map((r, i) => (
            <Row
              key={r.id}
              title={r.title}
              sub={requestSub(r)}
              right={<StatusPill status={r.status} />}
              onPress={() =>
                navigation.navigate('AdminRequest', {requestId: r.id})
              }
              last={i === m.requests.length - 1}
            />
          ))}
        </Card>
      ) : (
        <Text muted>No requests yet.</Text>
      )}

      <SectionHeader title='How we reach them' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='notifications-outline'
          label='Push'
          value={
            !m.notify.push
              ? 'Off'
              : m.pushReady
              ? 'On'
              : 'On, but no phone registered'
          }
        />
        <ListRow
          icon='mail-outline'
          label='Email'
          value={m.notify.email ? 'On' : 'Off'}
        />
        <ListRow
          icon='chatbubble-outline'
          label='Text messages'
          value={m.notify.sms ? 'On' : 'Off'}
          last
        />
      </Card>

      {m.devices.length ? (
        <>
          <SectionHeader title='Phones' />
          <Card padded={false} style={styles.group}>
            {m.devices.map((d, i) => (
              <Row
                key={`${d.platform}-${d.model}-${i}`}
                title={deviceName(d)}
                sub={deviceSub(d)}
                last={i === m.devices.length - 1}
              />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/** Call, text and email, side by side, like the phone's own contact card. */
function Actions({m}: {m: AdminMemberDetail}) {
  const c = useColors();
  const items = [
    m.phone
      ? {icon: 'call', label: 'Call', run: () => open(telHref(m.phone!), 'Phone')}
      : null,
    m.phone
      ? {
          icon: 'chatbubble',
          label: 'Text',
          run: () => open(`sms:${m.phone!.replace(/\D/g, '')}`, 'Messages'),
        }
      : null,
    m.email
      ? {icon: 'mail', label: 'Email', run: () => open(`mailto:${m.email}`, 'Mail')}
      : null,
  ].filter((a): a is {icon: string; label: string; run: () => void} => !!a);
  if (!items.length) return null;

  return (
    <View style={styles.actions}>
      {items.map((a) => (
        <Pressable
          key={a.label}
          onPress={a.run}
          accessibilityRole='button'
          accessibilityLabel={`${a.label} ${m.name ?? 'member'}`}
          style={({pressed}) => [
            styles.action,
            {backgroundColor: c.surface, borderColor: c.border},
            pressed && styles.pressed,
          ]}>
          <Icon name={a.icon as never} size={20} color={c.brandInk} />
          <Text variant='smallStrong' color={c.brandInk}>
            {a.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Plan({m}: {m: AdminMemberDetail}) {
  const plan = m.membership;
  const visits =
    m.visits.perYear != null
      ? `${m.visits.thisYear} of ${m.visits.perYear}`
      : String(m.visits.thisYear);

  if (!plan) {
    return (
      <>
        <SectionHeader title='Plan' />
        <Text muted>
          Not a member yet. {m.visits.thisYear}{' '}
          {m.visits.thisYear === 1 ? 'visit' : 'visits'} this year.
        </Text>
      </>
    );
  }

  const yearly = plan.interval === 'year';
  const stripeUrl = plan.stripeCustomerId
    ? `https://dashboard.stripe.com/${plan.livemode ? '' : 'test/'}customers/${
        plan.stripeCustomerId
      }`
    : null;

  return (
    <>
      <SectionHeader title='Plan' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='shield-checkmark-outline'
          label={`${plan.planName ?? plan.plan}, ${yearly ? 'yearly' : 'monthly'}`}
          value={
            plan.amount != null
              ? `${money(plan.amount)} / ${yearly ? 'year' : 'month'}`
              : undefined
          }
        />
        {plan.currentPeriodEnd ? (
          <ListRow
            icon='calendar-outline'
            label={plan.cancelAtPeriodEnd ? 'Ends' : 'Renews'}
            value={formatDate(plan.currentPeriodEnd)}
          />
        ) : null}
        {plan.startedAt ? (
          <ListRow
            icon='ribbon-outline'
            label='Member since'
            value={formatDate(plan.startedAt)}
          />
        ) : null}
        <ListRow
          icon='construct-outline'
          label='Visits this year'
          value={visits}
          last={!stripeUrl}
        />
        {stripeUrl ? (
          <ListRow
            icon='open-outline'
            label='Billing in Stripe'
            value={plan.livemode ? undefined : 'Test mode'}
            onPress={() => open(stripeUrl, 'Stripe')}
            last
          />
        ) : null}
      </Card>
    </>
  );
}

function Home({m}: {m: AdminMemberDetail}) {
  const c = useColors();
  const h = m.home ?? {};
  const address = [
    h.line1,
    h.line2,
    h.city,
    [h.state, h.zip].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ');
  const maps = address
    ? Platform.OS === 'ios'
      ? `https://maps.apple.com/?q=${encodeURIComponent(address)}`
      : `geo:0,0?q=${encodeURIComponent(address)}`
    : null;

  return (
    <>
      <SectionHeader title='Home' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='location-outline'
          label={address || 'No address saved yet'}
          onPress={maps ? () => open(maps, 'Maps') : undefined}
          last={!h.accessNotes && !h.details}
        />
        {h.accessNotes ? (
          <View
            style={[
              styles.note,
              !!h.details && {
                borderBottomColor: c.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}>
            <Text variant='smallStrong' muted>
              Getting in
            </Text>
            <Text>{h.accessNotes}</Text>
          </View>
        ) : null}
        {h.details ? (
          <View style={styles.note}>
            <Text variant='smallStrong' muted>
              About the home
            </Text>
            <Text>{h.details}</Text>
          </View>
        ) : null}
      </Card>
    </>
  );
}

function requestSub(r: AdminRequestRow): string {
  const when = r.completedAt
    ? `Done ${formatDate(r.completedAt)}`
    : r.scheduledStart
    ? [formatDate(r.scheduledStart), r.windowLabel].filter(Boolean).join(', ')
    : `Requested ${formatDate(r.createdAt)}`;
  return [r.categoryName, when].filter(Boolean).join(' · ');
}

const SITE_NAME = {fixit: 'fixitsanantonio.com', xtm: 'xtm-construction.com'};

function deviceName(d: AdminMemberDevice): string {
  if (d.platform === 'web') return d.model || 'Browser';
  const name =
    d.model || (d.platform === 'ios' ? 'iPhone' : d.platform ? 'Android' : 'Phone');
  return d.isEmulator ? `${name} (simulator)` : name;
}

function deviceSub(d: AdminMemberDevice): string {
  const web = d.platform === 'web';
  const os = d.platform === 'ios' ? 'iOS' : d.platform === 'android' ? 'Android' : '';
  const app = web
    ? [d.site ? SITE_NAME[d.site] : 'Website', d.standalone ? 'installed' : null]
        .filter(Boolean)
        .join(', ')
    : d.appVersion
    ? `App ${d.appVersion}${d.buildNumber ? ` (${d.buildNumber})` : ''}`
    : null;
  const seen = d.lastSeenAt ? `Seen ${ago(d.lastSeenAt)}` : null;
  const perms = [
    d.permissions.notifications
      ? `Notifications ${PERMISSION[d.permissions.notifications]}`
      : null,
    d.permissions.location
      ? `Location ${PERMISSION[d.permissions.location]}`
      : null,
  ].filter(Boolean);
  return [
    [web ? null : [os, d.osVersion].filter(Boolean).join(' '), app, seen]
      .filter(Boolean)
      .join(' · '),
    perms.join(' · '),
  ]
    .filter(Boolean)
    .join('\n');
}

const styles = StyleSheet.create({
  head: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  center: {textAlign: 'center'},
  badge: {alignSelf: 'center'},
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  action: {
    flex: 1,
    minHeight: TAP + 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  pressed: {opacity: 0.6},
  group: {paddingHorizontal: spacing.lg},
  note: {gap: spacing.xs, paddingVertical: spacing.md},
});
