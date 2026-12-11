import React, {useState} from 'react';
import {Alert, Linking, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {telHref} from '@/lib/format';
import {toastError} from '@/lib/toast';
import {updateMe} from '@/services/account';
import {billingPortalUrl} from '@/services/billing';
import {ACTIVE, MEMBER_LABEL} from '@/lib/membership';
import {formatDate} from '@/lib/format';
import {ModeSwitcher} from './ModeSwitcher';
import {AppearanceSetting} from './AppearanceSetting';
import {requestNotifications} from '@/lib/permissions';
import {useContent} from '@/providers/ContentProvider';
import {GuestGate} from '@/features/auth/GuestPrompt';
import {
  Button,
  Card,
  ListRow,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import type {CustomerStackParamList} from '@/navigation/types';
import type {NotifyPrefs} from '@/types/models';

// EditProfile and DeleteAccount exist on both the customer and crew stacks;
// HomeDetails only on the customer one.
type Nav = NativeStackNavigationProp<CustomerStackParamList>;

/** Account for both roles: details, home, notifications, help, sign out, delete. */
export function AccountScreen() {
  const {
    user,
    profile,
    setProfile,
    activeRole,
    availableRoles,
    canSwitchRole,
    setActiveRole,
    signOut,
  } = useAuth();
  const [opening, setOpening] = useState(false);
  const {config, plans} = useContent();
  const navigation = useNavigation<Nav>();
  const c = useColors();

  if (!user) {
    return (
      <GuestGate
        icon='person-circle-outline'
        title='Your account'
        message='Create a free account to keep your home details, requests and visit reports in one place.'
        footer={<AppearanceSetting />}
      />
    );
  }

  const name =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') ||
    profile?.email ||
    'Your account';
  const isCrew = activeRole === 'technician';
  const notify = profile?.notify ?? {
    push: true,
    promos: false,
    email: true,
    sms: false,
  };
  const address = [profile?.home?.line1, profile?.home?.city]
    .filter(Boolean)
    .join(', ');

  const setNotify = async (key: keyof NotifyPrefs, value: boolean) => {
    if (!profile) return;
    // Switching push on is the moment to ask the system, if no one has yet.
    if (key === 'push' && value) void requestNotifications();
    const before = profile;
    setProfile({...profile, notify: {...notify, [key]: value}}); // optimistic
    try {
      setProfile(await updateMe({notify: {[key]: value}}));
    } catch (e) {
      setProfile(before);
      toastError('Couldn’t update notifications', toApiError(e).message);
    }
  };

  const plan = profile?.plan;
  const planName =
    plans.tiers.find((t) => t.id === plan?.id)?.name ?? 'Your plan';
  const status = plan?.status;
  const member = !!status && ACTIVE.includes(status);
  const pastDue = status === 'past_due' || status === 'unpaid';

  // Stripe's own page for card, receipts and canceling.
  const openBilling = async () => {
    setOpening(true);
    try {
      await Linking.openURL(await billingPortalUrl());
    } catch (e) {
      toastError('Couldn’t open billing', toApiError(e).message);
    } finally {
      setOpening(false);
    }
  };

  const confirmSignOut = () =>
    Alert.alert('Sign out?', undefined, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Sign out', style: 'destructive', onPress: () => void signOut()},
    ]);

  return (
    <Screen scroll>
      <View style={styles.head}>
        <Text variant='h1'>{name}</Text>
        {profile?.email && name !== profile.email ? (
          <Text muted>{profile.email}</Text>
        ) : null}
        {isCrew ? (
          <Text variant='overline' color={c.brandInk}>
            Crew mode
          </Text>
        ) : null}
      </View>

      <SectionHeader title='Profile' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='person-outline'
          label='Your details'
          value={profile?.phone ?? undefined}
          onPress={() => navigation.navigate('EditProfile')}
        />
        {!isCrew ? (
          <ListRow
            icon='home-outline'
            label='Your home'
            value={address || 'Add address'}
            onPress={() => navigation.navigate('HomeDetails')}
            last
          />
        ) : null}
      </Card>

      {!isCrew ? (
        <>
          <SectionHeader title='Membership' />
          <Card padded={false} style={styles.group}>
            {member || pastDue ? (
              <>
                <ListRow
                  icon='shield-checkmark-outline'
                  label={`${planName}${plan?.interval === 'year' ? ', yearly' : ''}`}
                  value={
                    pastDue
                      ? MEMBER_LABEL[status!]
                      : plan?.cancelAtPeriodEnd && plan.renewsAt
                      ? `Ends ${formatDate(plan.renewsAt)}`
                      : plan?.renewsAt
                      ? `Renews ${formatDate(plan.renewsAt)}`
                      : MEMBER_LABEL[status!]
                  }
                />
                <ListRow
                  icon='card-outline'
                  label={
                    pastDue
                      ? 'Update how you pay'
                      : 'Change plan, billing and invoices'
                  }
                  value={opening ? 'Opening…' : undefined}
                  onPress={opening ? undefined : openBilling}
                  last
                />
              </>
            ) : (
              <ListRow
                icon='shield-outline'
                label='No plan yet'
                value='See plans'
                onPress={() =>
                  navigation.navigate('CustomerTabs', {screen: 'Plans'})
                }
                last
              />
            )}
          </Card>
          {pastDue ? (
            <Text variant='small' color={c.warning} style={styles.note}>
              Your last payment didn’t go through. Stripe will try again; update
              your card to keep your plan.
            </Text>
          ) : null}
        </>
      ) : null}

      {availableRoles.includes('admin') ? (
        <>
          <SectionHeader title='Admin' />
          <Card style={styles.adminCard}>
            <Text variant='h3'>Admin dashboard</Text>
            <Text muted>
              Requests, scheduling, members and XTM quotes for both businesses.
            </Text>
            <Button
              label='Open admin dashboard'
              icon='shield-checkmark-outline'
              onPress={() => setActiveRole('admin')}
              fullWidth
            />
          </Card>
        </>
      ) : null}

      {canSwitchRole ? (
        <>
          <SectionHeader title='Open the app as' />
          <ModeSwitcher />
        </>
      ) : null}

      <SectionHeader title='Notifications' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='notifications-outline'
          label='Push'
          toggle={{value: notify.push, onChange: (v) => setNotify('push', v)}}
        />
        {notify.push ? (
          <ListRow
            icon='pricetag-outline'
            label='Offers and news'
            toggle={{
              value: notify.promos === true,
              onChange: (v) => setNotify('promos', v),
            }}
          />
        ) : null}
        <ListRow
          icon='mail-outline'
          label='Email'
          toggle={{value: notify.email, onChange: (v) => setNotify('email', v)}}
        />
        <ListRow
          icon='chatbubble-outline'
          label='Text messages'
          toggle={{value: notify.sms, onChange: (v) => setNotify('sms', v)}}
          last
        />
      </Card>

      <AppearanceSetting />

      <SectionHeader title='Help' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='call-outline'
          label={`Call ${config.operatedBy}`}
          value={config.support.phone}
          onPress={() => Linking.openURL(telHref(config.support.phone))}
        />
        <ListRow
          icon='mail-outline'
          label='Email us'
          value={config.support.email}
          onPress={() => Linking.openURL(`mailto:${config.support.email}`)}
        />
        <ListRow
          icon='document-text-outline'
          label='Plan terms'
          onPress={() => Linking.openURL(config.links.terms)}
        />
        <ListRow
          icon='shield-checkmark-outline'
          label='Privacy policy'
          onPress={() => Linking.openURL(config.links.privacy)}
          last
        />
      </Card>

      <SectionHeader title='Account' />
      <Card padded={false} style={styles.group}>
        <ListRow
          icon='log-out-outline'
          label='Sign out'
          onPress={confirmSignOut}
        />
        <ListRow
          icon='trash-outline'
          label='Delete account'
          danger
          onPress={() => navigation.navigate('DeleteAccount')}
          last
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {gap: spacing.xs, marginTop: spacing.lg},
  group: {paddingHorizontal: spacing.lg},
  adminCard: {gap: spacing.sm},
  note: {marginTop: spacing.sm},
});
