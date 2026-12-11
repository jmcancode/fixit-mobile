import React, {useCallback, useState} from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {telHref} from '@/lib/format';
import {haptic} from '@/lib/haptics';
import {readable} from '@/lib/layout';
import {toastError} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getMyPlan} from '@/services/account';
import {getMyAgreement} from '@/services/agreement';
import {billingPortalUrl} from '@/services/billing';
import {listMyRequests} from '@/services/requests';
import {useContent} from '@/providers/ContentProvider';
import {useRequireAccount} from '@/features/auth/GuestPrompt';
import {Button, Screen, Text} from '@/components/ui';
import {BrandLockup} from '@/components/brand/XtmLogo';
import type {PortalFlow} from '@/types/models';
import type {
  CustomerStackParamList,
  CustomerTabParamList,
} from '@/navigation/types';
import {PlanCard, planState} from './PlanCard';
import {
  AccountLinks,
  nextUp,
  PerkTiles,
  RequestShortcuts,
  SectionTitle,
  UpNextCard,
  type AccountLink,
  type Perk,
} from './HomeSections';
import {longDate} from './homeDates';
import {NotificationBell} from './NotificationBell';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Home'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

/**
 * Home, in the order people need it: the plan (the one thing that stands
 * out), what's next, one tap into a new request, then the account. The
 * Requests tab keeps the full list, so Home only shows the next visit.
 *
 * The plan card follows the plan's state (PlanCard). Visits, price and
 * renewal come from GET /v1/me/plan; the checklist moved to its own screen,
 * Home check, which the plan card opens for anyone without a plan.
 */
export function HomeScreen({navigation}: Props) {
  const c = useColors();
  const {user, profile, refreshProfile} = useAuth();
  const {config, plans, checklist} = useContent();
  const requireAccount = useRequireAccount();
  const timeZone = config.scheduling?.timezone;
  const signedIn = !!user;
  const hasPlan = signedIn && !!profile?.plan;

  const membership = useAsync(
    getMyPlan,
    [user?.uid, profile?.plan?.id, profile?.plan?.status],
    {enabled: hasPlan},
  );
  const requests = useAsync(listMyRequests, [user?.uid], {
    enabled: signedIn,
  });
  // The plan agreement: signed, or still to sign (joined before signing, or
  // changed plans since).
  const agreement = useAsync(
    getMyAgreement,
    [user?.uid, profile?.plan?.id, profile?.plan?.status],
    {enabled: hasPlan},
  );

  // Quietly fresh on every return to Home, and after a push lands.
  const revalidatePlan = membership.revalidate;
  const revalidateRequests = requests.revalidate;
  const revalidateAgreement = agreement.revalidate;
  const revalidate = useCallback(async () => {
    if (!signedIn) return;
    await Promise.all([
      hasPlan ? revalidatePlan() : null,
      hasPlan ? revalidateAgreement() : null,
      revalidateRequests(),
    ]);
  }, [
    signedIn,
    hasPlan,
    revalidatePlan,
    revalidateAgreement,
    revalidateRequests,
  ]);
  useRefreshOnFocus(revalidate);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([signedIn ? refreshProfile() : null, revalidate()]);
    } finally {
      setRefreshing(false);
    }
  };

  const [opening, setOpening] = useState(false);
  const openPortal = async (flow?: PortalFlow) => {
    if (opening) return;
    setOpening(true);
    try {
      await Linking.openURL(await billingPortalUrl(flow));
    } catch (e) {
      toastError('Couldn’t open billing', toApiError(e).message);
    } finally {
      setOpening(false);
    }
  };

  const toPlans = () => navigation.navigate('Plans');
  const toAccount = () => navigation.navigate('Account');
  const newRequest = (categoryId?: string) =>
    requireAccount('Sign in to send a request to the crew.', () =>
      navigation.navigate('NewRequest', categoryId ? {categoryId} : undefined),
    );

  // Data from GET /me/plan only while the profile still has a plan.
  const m = hasPlan ? membership.data : null;
  const state = signedIn
    ? planState(m?.status ?? profile?.plan?.status)
    : 'none';
  const planId = m?.id ?? profile?.plan?.id;
  const tier = plans.tiers.find((t) => t.id === planId);
  const planName = m?.name ?? tier?.name ?? 'Your plan';
  const interval = m?.interval ?? profile?.plan?.interval ?? 'month';
  const renewsAt = m?.renewsAt ?? profile?.plan?.renewsAt ?? null;
  const ending = m?.cancelAtPeriodEnd ?? profile?.plan?.cancelAtPeriodEnd;
  const hasMembership =
    state === 'member' || state === 'paused' || state === 'attention';

  const first = profile?.firstName?.trim();
  const [greeting, subline] = !signedIn
    ? ['The small stuff,', 'handled.']
    : [
        first ? `Hi ${first}.` : 'Welcome back.',
        state === 'member'
          ? 'Your home is covered.'
          : state === 'attention'
          ? 'One quick thing.'
          : 'What needs fixing?',
      ];
  const initials = (
    `${profile?.firstName?.[0] ?? ''}${profile?.lastName?.[0] ?? ''}` ||
    profile?.email?.[0] ||
    ''
  ).toUpperCase();

  const next = signedIn ? nextUp(requests.data) : null;
  const banner = config.announcement;

  const perks: Perk[] = [];
  if (tier?.outsideWorkDiscountPercent) {
    perks.push({
      value: `${tier.outsideWorkDiscountPercent}%`,
      label: 'off work outside your plan',
    });
  }
  const emergency =
    tier?.emergencyResponseText ??
    (tier?.emergencyResponseHours ? `${tier.emergencyResponseHours} hr` : null);
  if (emergency) perks.push({value: emergency, label: 'emergency response'});
  if (config.guaranteeDays) {
    perks.push({
      value: `${config.guaranteeDays} days`,
      label: 'workmanship guarantee',
    });
  }

  const address = [profile?.home?.line1, profile?.home?.city]
    .filter(Boolean)
    .join(', ');
  const links: AccountLink[] = [];
  const signing = hasPlan ? agreement.data : null;
  const needsSignature = Boolean(signing?.needsSignature);
  const signAgreement = () => navigation.navigate('Agreement', {mode: 'sign'});
  if (hasMembership && (signing?.agreement || needsSignature)) {
    links.push({
      icon: 'document-text-outline',
      label: 'Plan agreement',
      attention: needsSignature,
      detail: needsSignature
        ? 'Needs your signature'
        : `Signed ${longDate(signing!.agreement!.signedAt, timeZone)}`,
      onPress: needsSignature
        ? signAgreement
        : () =>
            navigation.navigate('Agreement', {
              mode: 'view',
              agreementId: signing!.agreement!.id,
            }),
    });
  }
  if (hasMembership) {
    links.push({
      icon: 'card-outline',
      label: 'Billing and payments',
      attention: state === 'attention',
      detail:
        state === 'attention'
          ? 'Needs a new payment method'
          : renewsAt
          ? `${ending ? 'Plan ends' : 'Next charge'} ${longDate(
              renewsAt,
              timeZone,
            )}`
          : 'Receipts and payment method',
      onPress: () =>
        openPortal(state === 'attention' ? 'payment_method' : undefined),
    });
    links.push({
      icon: 'swap-horizontal-outline',
      label: 'Change plan',
      detail: `${planName}, billed ${
        interval === 'year' ? 'yearly' : 'monthly'
      }`,
      onPress: toPlans,
    });
  }
  links.push(
    {
      icon: 'home-outline',
      label: 'Your home',
      detail: address || 'Add your address and access notes',
      onPress: () => navigation.navigate('HomeDetails'),
    },
    {
      icon: 'person-outline',
      label: 'Your details',
      detail: 'Name, phone and email',
      onPress: () => navigation.navigate('EditProfile'),
    },
    {
      icon: 'notifications-outline',
      label: 'Notifications',
      detail: 'Push, email and text',
      onPress: toAccount,
    },
  );

  return (
    <Screen
      scroll
      padded={false}
      edges={[]}
      fullBleed
      refreshControl={
        signedIn ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={c.onInkMuted}
          />
        ) : undefined
      }>
      {/* Ink runs edge to edge; the words stay inside the safe area. */}
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={{backgroundColor: c.ink}}>
        <View style={[styles.hero, readable]}>
          <View style={styles.heroTop}>
            <BrandLockup size='sm' />
            <View style={styles.heroActions}>
              {signedIn ? (
                <NotificationBell
                  onPress={() => navigation.navigate('Notifications')}
                />
              ) : null}
              <Pressable
                accessibilityRole='button'
                accessibilityLabel='Your account'
                onPress={() => {
                  haptic('selection');
                  toAccount();
                }}
                style={({pressed}) => [
                  styles.avatar,
                  pressed && styles.pressed,
                ]}>
                {initials ? (
                  <Text variant='smallStrong' color={c.onInk}>
                    {initials}
                  </Text>
                ) : (
                  <Icon name='person-outline' size={20} color={c.onInk} />
                )}
              </Pressable>
            </View>
          </View>
          <Text
            variant='display'
            color={c.onInk}
            style={styles.greeting}
            accessibilityRole='header'>
            {greeting}
            {'\n'}
            <Text variant='display' color={c.brandAlt} style={styles.greeting}>
              {subline}
            </Text>
          </Text>
        </View>
      </SafeAreaView>

      <SafeAreaView edges={['left', 'right']} style={readable}>
        <View style={styles.body}>
          <PlanCard
            plan={signedIn ? profile?.plan ?? null : null}
            membership={m}
            loadingUsage={hasPlan && membership.loading}
            tiers={plans.tiers}
            graceDays={plans.agreement?.graceDays ?? null}
            timeZone={timeZone}
            onManage={toPlans}
            onFixPayment={() => openPortal('payment_method')}
            onBilling={() => openPortal()}
            onSeePlans={toPlans}
            onCheck={() => navigation.navigate('HomeCheck')}
          />

          {hasMembership && needsSignature ? (
            <View
              style={[
                styles.signCard,
                {backgroundColor: c.brandSoft, borderColor: c.border},
              ]}>
              <View style={styles.signText}>
                <Text variant='bodyStrong'>Sign your plan agreement</Text>
                <Text variant='small' color={c.textSoft}>
                  {signing?.agreement
                    ? 'Your plan changed, so the agreement needs your signature for the new one. It takes a minute.'
                    : 'Your plan needs a signed agreement on file. It takes a minute, and your plan keeps working meanwhile.'}
                </Text>
              </View>
              <Button
                label='Read and sign'
                icon='create-outline'
                onPress={signAgreement}
              />
            </View>
          ) : null}

          {banner?.text ? (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor:
                    banner.tone === 'warning' ? c.warningBg : c.brandSoft,
                },
              ]}>
              <Icon
                name='megaphone-outline'
                size={18}
                color={banner.tone === 'warning' ? c.warning : c.brandInk}
              />
              <Text
                variant='small'
                style={styles.flex}
                onPress={
                  banner.url
                    ? () => Linking.openURL(banner.url as string)
                    : undefined
                }>
                {banner.text}
              </Text>
            </View>
          ) : null}

          {next ? (
            <View style={styles.section}>
              <SectionTitle
                title='Up next'
                action={{
                  label: 'All requests',
                  onPress: () => navigation.navigate('Requests'),
                }}
              />
              <UpNextCard
                request={next}
                timeZone={timeZone}
                onPress={() =>
                  navigation.navigate('RequestDetail', {requestId: next.id})
                }
              />
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionTitle title='Need something fixed?' />
            <Text muted style={styles.lede}>
              Tell us what’s wrong. We’ll find a time that works.
            </Text>
            <RequestShortcuts
              categories={checklist.categories}
              onDescribe={() => newRequest()}
              onCategory={newRequest}
            />
          </View>

          {state === 'member' && perks.length ? (
            <View style={styles.section}>
              <SectionTitle title={`Included with ${planName}`} />
              <PerkTiles perks={perks} />
            </View>
          ) : null}

          {signedIn ? (
            <View style={styles.section}>
              <SectionTitle title='Your account' />
              <AccountLinks links={links} />
            </View>
          ) : null}

          <Button
            label={`Call ${config.support.phone}`}
            variant='secondary'
            icon='call-outline'
            onPress={() => Linking.openURL(telHref(config.support.phone))}
          />
        </View>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pressed: {opacity: 0.85},
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 64,
    gap: 28,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  avatar: {
    width: TAP - 4,
    height: TAP - 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: {fontSize: 32, lineHeight: 36, letterSpacing: -0.9},
  body: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.xxl,
    marginTop: -40,
  },
  section: {gap: spacing.md},
  lede: {marginTop: -spacing.xs},
  signCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.md,
  },
  signText: {gap: spacing.xs},
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
