import React, {useRef, useState} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {formatPrice} from '@/lib/format';
import {useContent} from '@/providers/ContentProvider';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {toastInfo, toastSuccess} from '@/lib/toast';
import {isMember, joinPlan} from '@/lib/membership';
import {awaitSignature} from '@/lib/agreementFlow';
import type {CustomerStackParamList} from '@/navigation/types';
import {billingPortalUrl} from '@/services/billing';
import {useRequireAccount} from '@/features/auth/GuestPrompt';
import {
  ActionDialog,
  Button,
  Card,
  Screen,
  SectionHeader,
  Segmented,
  Text,
} from '@/components/ui';
import type {
  BillingInterval,
  Content,
  PlanTier,
  PortalFlow,
} from '@/types/models';

const num = (n: number) =>
  n.toLocaleString('en-US', {maximumFractionDigits: 2});
const plural = (n: number, one: string, many: string) =>
  `${num(n)} ${n === 1 ? one : many}`;

const visits = (count: number, hours: number | null | undefined) =>
  hours != null ? `${num(count)}, up to ${num(hours)} hr each` : num(count);

/**
 * Schedule A numbers as card rows. A number left blank hides its row; a visit
 * length left blank shows the count alone. Emergency text ("Same day") shows
 * instead of the hours.
 */
export function planSpecs(t: PlanTier): [string, string][] {
  const emergency = t.emergencyResponseText?.trim()
    ? t.emergencyResponseText.trim()
    : t.emergencyResponseHours != null
    ? `${plural(t.emergencyResponseHours, 'hour', 'hours')} target`
    : null;
  const rows: [string, string | null][] = [
    [
      'Seasonal visits a year',
      t.maintenanceVisitsPerYear != null
        ? visits(t.maintenanceVisitsPerYear, t.maintenanceHoursPerVisit)
        : null,
    ],
    [
      'Repair visits a year',
      t.repairVisitsPerYear != null
        ? visits(t.repairVisitsPerYear, t.laborHoursPerVisit)
        : null,
    ],
    ['Emergency response', emergency],
    [
      'Off work outside the plan',
      t.outsideWorkDiscountPercent != null
        ? `${num(t.outsideWorkDiscountPercent)}%`
        : null,
    ],
  ];
  return rows.filter((r): r is [string, string] => r[1] != null);
}

/** Rates for work outside the plan, as lines. */
export function outsideLines(plans: Content['plans']): string[] {
  const w = plans.outsideWork;
  if (!w) return [];
  const money = (n: number) => formatPrice(n, plans.currency);
  return [
    w.hourlyRate != null &&
      `${money(w.hourlyRate)} an hour of labor, less your plan discount`,
    w.partsMarkupPercent != null &&
      `Parts and materials at cost plus ${num(w.partsMarkupPercent)}%`,
    w.afterHoursFee != null &&
      `${money(w.afterHoursFee)} for an after-hours or emergency visit`,
    w.tripFee != null && `${money(w.tripFee)} trip fee for a missed visit`,
  ].filter((x): x is string => Boolean(x));
}

/** The price a plan shows for the chosen interval, or null if it has none. */
export function priceFor(t: PlanTier, interval: BillingInterval) {
  return interval === 'year' ? t.priceAnnual ?? null : t.priceMonthly;
}

type Choice = {tier: PlanTier; interval: BillingInterval};

/** Something that stopped a join or billing, and the one way to fix it. */
type Problem =
  | ({kind: 'agreement'} & Choice)
  | ({kind: 'join'; message: string} & Choice)
  | {kind: 'portal'; flow?: PortalFlow; message: string};

/**
 * Plans and prices from fixitContent/plans. Joining an open plan, monthly or
 * yearly, is read the agreement, sign it (drawn or typed), then pay with
 * Stripe's PaymentSheet (card, Apple Pay, Google Pay or bank account). The
 * server won't take payment without the signature. Members switch plans,
 * update how they pay and cancel in Stripe's billing portal.
 *
 * Anything that stops a join opens a dialog that stays until it's handled,
 * with the fix as its button (sign, or try again), never a toast that
 * disappears before it's read.
 */
export function PlansScreen() {
  const c = useColors();
  const navigation =
    useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const {plans, config} = useContent();
  const {user, profile, setProfile} = useAuth();
  const requireAccount = useRequireAccount();
  const [joining, setJoining] = useState<string | null>(null);
  const [interval, setBillingInterval] = useState<BillingInterval>('month');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const member = isMember(profile);
  const currentPlan = member ? profile?.plan?.id : null;
  const yearlyOffered = plans.tiers.some(
    (t) => t.available && t.priceAnnual != null,
  );
  const limits = plans.serviceLimits ?? [];
  const excluded = plans.notIncluded ?? [];
  const rates = outsideLines(plans);
  const hasDetails = limits.length + excluded.length + rates.length > 0;

  // The problem dialog keeps its words while it fades out, so whether it's
  // open is kept apart from what it says.
  const [problem, setProblem] = useState<Problem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  // What the dialog's button starts, run once the dialog has closed: iOS
  // won't present Stripe's PaymentSheet over a modal still fading away.
  const after = useRef<(() => void) | null>(null);
  const showProblem = (p: Problem) => {
    setProblem(p);
    setDialogOpen(true);
  };

  /** Pay for a plan already signed for. A signature holds for 30 days. */
  const pay = async ({tier: t, interval: i}: Choice) => {
    setJoining(t.id);
    try {
      const name = [profile?.firstName, profile?.lastName]
        .filter(Boolean)
        .join(' ');
      const result = await joinPlan({
        plan: t.id,
        interval: i,
        email: profile?.email ?? user?.email,
        name: name || null,
      });
      if (result.outcome === 'joined') {
        setProfile(result.profile);
        toastSuccess(
          'Welcome to XTM Home Plan',
          `${t.name} is active. Request your first fix any time.`,
        );
      } else if (result.outcome === 'processing') {
        if (result.profile) setProfile(result.profile);
        toastInfo(
          'Payment received',
          'Your plan turns on once the payment clears. A bank payment can take a few business days.',
        );
      }
    } catch (e) {
      const err = toApiError(e);
      // No signature on file for this plan, billing and price (it changed,
      // or the signature is over 30 days old): the fix is to sign.
      showProblem(
        err.code === 'agreement_required'
          ? {kind: 'agreement', tier: t, interval: i}
          : {kind: 'join', tier: t, interval: i, message: err.message},
      );
    } finally {
      setJoining(null);
    }
  };

  /** Read and sign, then pay. Leaving the agreement without signing stops. */
  const signAndPay = async (choice: Choice) => {
    setJoining(choice.tier.id);
    const signed = await awaitSignature((requestId) =>
      navigation.navigate('Agreement', {
        mode: 'sign',
        plan: choice.tier.id,
        interval: choice.interval,
        requestId,
      }),
    );
    setJoining(null);
    if (signed) await pay(choice);
  };

  const join = (t: PlanTier) =>
    requireAccount(
      'Create a free account to start your plan and request fixes.',
      () => signAndPay({tier: t, interval}),
    );

  const openPortal = async (flow?: PortalFlow) => {
    try {
      await Linking.openURL(await billingPortalUrl(flow));
    } catch (e) {
      showProblem({kind: 'portal', flow, message: toApiError(e).message});
    }
  };

  // The dialog's button: sign, or try the same thing again.
  const fix = () => {
    const p = problem;
    if (!p) return;
    after.current =
      p.kind === 'agreement'
        ? () => signAndPay({tier: p.tier, interval: p.interval})
        : p.kind === 'join'
        ? () => pay({tier: p.tier, interval: p.interval})
        : () => openPortal(p.flow);
    setDialogOpen(false);
  };

  return (
    <Screen scroll>
      <View style={styles.head}>
        <Text variant='h1'>Pick your plan</Text>
        <Text muted>One flat price. One crew for the small stuff.</Text>
      </View>

      {yearlyOffered && !member ? (
        <View style={styles.toggle}>
          <Segmented<BillingInterval>
            value={interval}
            onChange={setBillingInterval}
            options={[
              {value: 'month', label: 'Monthly'},
              {value: 'year', label: 'Yearly'},
            ]}
          />
        </View>
      ) : null}

      <View style={styles.list}>
        {plans.tiers.map((t) => {
          const price = priceFor(t, interval);
          const specs = planSpecs(t);
          const mine = currentPlan === t.id;
          return (
            <Card key={t.id} style={!t.available && !mine && styles.dim}>
              <View style={styles.titleRow}>
                <Text variant='h2'>{t.name}</Text>
                {price != null ? (
                  <Text variant='h2'>
                    {formatPrice(price, plans.currency)}
                    <Text variant='small' muted>
                      {interval === 'year' ? ' / year' : ' / month'}
                    </Text>
                  </Text>
                ) : t.priceMonthly != null ? (
                  <Text variant='smallStrong' muted>
                    Monthly only
                  </Text>
                ) : (
                  <Text variant='smallStrong' muted>
                    Coming soon
                  </Text>
                )}
              </View>
              <Text muted style={styles.blurb}>
                {t.blurb}
              </Text>
              {specs.length > 0 ? (
                <View style={styles.specs}>
                  {specs.map(([label, value]) => (
                    <View
                      key={label}
                      style={[styles.spec, {borderTopColor: c.border}]}>
                      <Text variant='small' muted style={styles.flex}>
                        {label}
                      </Text>
                      <Text variant='smallStrong'>{value}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.features}>
                {t.visitsPerYear != null &&
                t.maintenanceVisitsPerYear == null &&
                t.repairVisitsPerYear == null ? (
                  <Feature text={`${t.visitsPerYear} service visits a year`} />
                ) : null}
                {t.features.map((f) => (
                  <Feature key={f} text={f} />
                ))}
              </View>

              {mine ? (
                <View style={styles.memberRow}>
                  <Text variant='smallStrong' color={c.success}>
                    Your plan
                    {profile?.plan?.interval === 'year' ? ', yearly' : ''}
                  </Text>
                  <Button
                    label='Manage billing'
                    variant='ghost'
                    size='sm'
                    onPress={() => openPortal()}
                  />
                </View>
              ) : !t.available ? null : member ? (
                <Button
                  label={`Switch to ${t.name}`}
                  icon='swap-horizontal'
                  variant='secondary'
                  onPress={() => openPortal('change_plan')}
                  accessibilityHint='Opens billing to change your plan'
                />
              ) : price != null ? (
                <Button
                  label={`Join ${t.name}`}
                  icon='card-outline'
                  onPress={() => join(t)}
                  loading={joining === t.id}
                  disabled={joining != null && joining !== t.id}
                  accessibilityHint={`Pay ${formatPrice(
                    price,
                    plans.currency,
                  )} a ${interval === 'year' ? 'year' : 'month'} with Stripe`}
                />
              ) : null}
            </Card>
          );
        })}
      </View>

      {member ? (
        <Text variant='small' muted style={styles.fine}>
          Upgrades start right away and charge the difference. Downgrades and
          moving to monthly start when your paid period ends.
        </Text>
      ) : null}

      <SectionHeader title='Every plan includes' />
      <View style={styles.features}>
        {plans.includedInEvery.map((p) => (
          <Feature key={p} text={p} />
        ))}
      </View>
      <Text variant='small' muted style={styles.fine}>
        Seasonal visits are booked with you. Repair visits unlock a quarter at a
        time through your plan year.
      </Text>

      {hasDetails ? (
        <>
          <SectionHeader
            title='Limits, exclusions and rates'
            actionLabel={detailsOpen ? 'Hide' : 'Show'}
            onAction={() => setDetailsOpen((o) => !o)}
          />
          {detailsOpen ? (
            <Card style={styles.details}>
              {limits.length > 0 ? (
                <View style={styles.detailBlock}>
                  <Text variant='smallStrong'>Limits per visit</Text>
                  {limits.map((x) => (
                    <View
                      key={x.id}
                      style={[styles.limit, {borderTopColor: c.border}]}>
                      <Text variant='small'>{x.service}</Text>
                      <Text variant='small' muted>
                        {x.limit}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {excluded.length > 0 ? (
                <View style={styles.detailBlock}>
                  <Text variant='smallStrong'>Not included</Text>
                  {excluded.map((x) => (
                    <Text
                      key={x}
                      variant='small'
                      color={c.textSoft}
                      style={[styles.limit, {borderTopColor: c.border}]}>
                      {x}
                    </Text>
                  ))}
                </View>
              ) : null}
              {rates.length > 0 ? (
                <View style={styles.detailBlock}>
                  <Text variant='smallStrong'>Work outside the plan</Text>
                  {rates.map((x) => (
                    <Text
                      key={x}
                      variant='small'
                      color={c.textSoft}
                      style={[styles.limit, {borderTopColor: c.border}]}>
                      {x}
                    </Text>
                  ))}
                  <Text variant='caption' muted>
                    Quoted first. Nothing outside the plan starts until you
                    approve the estimate.
                  </Text>
                </View>
              ) : null}
            </Card>
          ) : null}
        </>
      ) : null}

      <Text variant='small' muted style={styles.fine}>
        {plans.disclaimer}{' '}
        <Text
          variant='small'
          color={c.brandInk}
          onPress={() => Linking.openURL(config.links.terms)}>
          Plan terms
        </Text>
      </Text>

      <ActionDialog
        visible={dialogOpen}
        {...problemCopy(problem)}
        onAction={fix}
        onClose={() => {
          after.current = null;
          setDialogOpen(false);
        }}
        onDismissed={() => {
          const run = after.current;
          after.current = null;
          run?.();
        }}
      />
    </Screen>
  );
}

/** What the problem dialog says, and its button. */
function problemCopy(p: Problem | null) {
  if (p?.kind === 'agreement') {
    return {
      tone: 'brand' as const,
      icon: 'document-text-outline',
      title: 'Sign your plan agreement',
      message: `Before you pay for ${p.tier.name}, read and sign the plan agreement. Payment comes right after.`,
      actionLabel: 'Read and sign',
    };
  }
  if (p?.kind === 'portal') {
    return {
      tone: 'danger' as const,
      icon: 'alert-circle-outline',
      title: 'Couldn’t open billing',
      message: p.message,
      actionLabel: 'Try again',
    };
  }
  return {
    tone: 'danger' as const,
    icon: 'alert-circle-outline',
    title: 'Couldn’t start your plan',
    message: p?.kind === 'join' ? p.message : undefined,
    actionLabel: 'Try again',
  };
}

function Feature({text}: {text: string}) {
  const c = useColors();
  return (
    <View style={styles.feature}>
      <Icon name='checkmark' size={18} color={c.brandInk} />
      <Text variant='small' color={c.textSoft} style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.lg},
  toggle: {marginBottom: spacing.lg},
  list: {gap: spacing.md},
  dim: {opacity: 0.7},
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  blurb: {marginTop: spacing.xs},
  features: {gap: spacing.sm, marginVertical: spacing.lg},
  specs: {marginTop: spacing.lg},
  spec: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  details: {gap: spacing.lg},
  detailBlock: {gap: spacing.xs},
  limit: {
    gap: 2,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  feature: {flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start'},
  fine: {marginTop: spacing.sm},
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
