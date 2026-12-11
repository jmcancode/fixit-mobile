import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, shadow, spacing, TAP, useColors, useIsDark} from '@/theme';
import {haptic} from '@/lib/haptics';
import {formatPrice} from '@/lib/format';
import {ACTIVE, MEMBER_LABEL} from '@/lib/membership';
import {Button, Text} from '@/components/ui';
import type {
  Membership,
  MemberPlan,
  MemberStatus,
  PlanTier,
  PlanUsage,
  VisitAllowance,
} from '@/types/models';
import {longDate} from './homeDates';

/**
 * The card at the top of Home, the one thing that stands out on the screen
 * (Von Restorff). It takes the shape of where the person is:
 *
 *  - member (or paused): the steel membership card. Plan, price, renewal and
 *    this plan year's seasonal and repair visits, with Manage plan.
 *  - attention: a payment didn't go through. One task, Update payment.
 *  - pending: checkout started but not finished.
 *  - none: the open plan as a steel card, so what they'd join looks like
 *    what they'd carry, with See plans and the home check.
 */

// Marks on the steel card. The same in light and dark, because the card is
// brand steel in both, like the ink hero above it.
const ON = {
  text: '#ffffff',
  soft: 'rgba(255,255,255,0.86)',
  muted: 'rgba(255,255,255,0.8)',
  track: 'rgba(255,255,255,0.24)',
  // A repair visit that hasn't opened yet this plan year.
  locked: 'rgba(255,255,255,0.1)',
  booked: 'rgba(255,255,255,0.6)',
  rule: 'rgba(255,255,255,0.16)',
  chip: 'rgba(14,17,21,0.34)',
  ok: '#8eedb0',
  hold: '#f3c969',
  buttonText: '#14171c',
};

/** Segments for up to this many visits; more than that is one bar. */
const MAX_SEGMENTS = 8;

export type PlanState = 'member' | 'paused' | 'attention' | 'pending' | 'none';

export function planState(status?: MemberStatus | null): PlanState {
  if (!status) return 'none';
  if (ACTIVE.includes(status)) return 'member';
  if (status === 'past_due' || status === 'unpaid') return 'attention';
  if (status === 'paused') return 'paused';
  if (status === 'incomplete') return 'pending';
  return 'none';
}

interface PlanCardProps {
  /** users/{uid}.plan from the profile, there before the card's own data. */
  plan: MemberPlan | null;
  /** GET /v1/me/plan: price, renewal and visits. */
  membership: Membership | null;
  loadingUsage: boolean;
  tiers: PlanTier[];
  graceDays?: number | null;
  timeZone?: string;
  onManage: () => void;
  onFixPayment: () => void;
  onBilling: () => void;
  onSeePlans: () => void;
  onCheck: () => void;
}

export function PlanCard(props: PlanCardProps) {
  const {plan, membership, tiers} = props;
  const state = planState(membership?.status ?? plan?.status);
  const tier = tiers.find((t) => t.id === (membership?.id ?? plan?.id));
  const name = membership?.name ?? tier?.name ?? 'Your plan';

  if (state === 'member' || state === 'paused') {
    return (
      <MemberCard
        {...props}
        name={name}
        tier={tier}
        paused={state === 'paused'}
      />
    );
  }
  if (state === 'attention') return <AttentionCard {...props} name={name} />;
  if (state === 'pending') return <PendingCard {...props} name={name} />;
  return (
    <JoinCard
      tier={tiers.find((t) => t.available) ?? tiers[0]}
      onSeePlans={props.onSeePlans}
      onCheck={props.onCheck}
    />
  );
}

/* ------------------------------------------------------------------------ */

function MemberCard({
  plan,
  membership,
  loadingUsage,
  timeZone,
  onManage,
  name,
  tier,
  paused,
}: PlanCardProps & {name: string; tier?: PlanTier; paused: boolean}) {
  const interval = membership?.interval ?? plan?.interval ?? 'month';
  const amount =
    membership?.amount ??
    (interval === 'year' ? tier?.priceAnnual : tier?.priceMonthly) ??
    null;
  const renewsAt = membership?.renewsAt ?? plan?.renewsAt ?? null;
  const ending = membership?.cancelAtPeriodEnd ?? plan?.cancelAtPeriodEnd;
  const priceLine = [
    amount != null
      ? `${formatPrice(amount)} a ${interval === 'year' ? 'year' : 'month'}.`
      : null,
    renewsAt
      ? `${ending ? 'Ends' : 'Renews'} ${longDate(renewsAt, timeZone)}.`
      : null,
  ]
    .filter(Boolean)
    .join(' ');

  const usage = membership?.usage ?? null;
  const kinds = usage
    ? [
        {label: 'Seasonal visits', allowance: usage.seasonal},
        {label: 'Repair visits', allowance: usage.repair},
      ].filter((k) => (k.allowance.included ?? 0) > 0)
    : [];
  // While the visits load, hold their space with empty bars sized from the
  // plan, so nothing jumps and no count shows before it's real.
  const placeholders =
    !usage && loadingUsage
      ? [tier?.maintenanceVisitsPerYear, tier?.repairVisitsPerYear].filter(
          (n): n is number => typeof n === 'number' && n > 0,
        )
      : [];
  const booked = kinds.reduce((n, k) => n + k.allowance.booked, 0);
  const notes = [
    booked === 1
      ? 'Includes 1 visit on the calendar.'
      : booked
      ? `Includes ${booked} visits on the calendar.`
      : null,
    usage ? repairNote(usage, timeZone) : null,
  ].filter((n): n is string => Boolean(n));
  const status = membership?.status ?? plan?.status ?? 'active';

  return (
    <View style={[styles.card, styles.steel]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text variant='overline' color={ON.muted}>
            Your plan
          </Text>
          <Text variant='h1' color={ON.text} style={styles.planName}>
            {name}
          </Text>
        </View>
        <StatusChip
          label={paused ? MEMBER_LABEL[status] : 'Active'}
          dot={paused ? ON.hold : ON.ok}
          fg={ON.text}
          bg={ON.chip}
        />
      </View>

      {priceLine ? (
        <Text variant='small' color={ON.soft}>
          {priceLine}
        </Text>
      ) : null}

      {kinds.length ? (
        <View style={styles.meters}>
          {kinds.map((k) => (
            <Meter key={k.label} label={k.label} allowance={k.allowance} />
          ))}
        </View>
      ) : placeholders.length ? (
        <View style={styles.meters} accessibilityLabel='Loading your visits'>
          {placeholders.map((n, i) => (
            <View key={i} style={styles.meter}>
              <View style={[styles.boneLine, {backgroundColor: ON.track}]} />
              <Segments included={n} used={0} taken={0} />
            </View>
          ))}
        </View>
      ) : null}
      {notes.length ? (
        <Text variant='caption' color={ON.muted}>
          {notes.join(' ')}
        </Text>
      ) : null}

      <View style={[styles.rule, {backgroundColor: ON.rule}]} />
      <View style={styles.foot}>
        <Text variant='small' color={ON.muted} style={styles.flex}>
          {usage ? `Visits reset ${longDate(usage.resetsAt, timeZone)}` : ''}
        </Text>
        <CardButton label='Manage plan' onPress={onManage} />
      </View>
    </View>
  );
}

/**
 * When the next repair visits open, per the Plan Terms: none until the first
 * seasonal visit (the home inspection), then a quarter at a time.
 */
export function repairNote(usage: PlanUsage, timeZone?: string): string | null {
  const r = usage.repair;
  if (!r.included) return null;
  if (usage.inspectionDone === false) {
    return 'Repair visits open after your first seasonal visit.';
  }
  if (r.nextUnlockAt && r.unlocked != null && r.nextUnlocked != null) {
    const more = r.nextUnlocked - r.unlocked;
    const date = longDate(r.nextUnlockAt, timeZone);
    return more === 1
      ? `1 more repair visit opens ${date}.`
      : `${more} more repair visits open ${date}.`;
  }
  return null;
}

function Meter({label, allowance}: {label: string; allowance: VisitAllowance}) {
  const included = allowance.included ?? 0;
  const taken = Math.min(allowance.used + allowance.booked, included);
  // Visits open so far; a server without unlocks opens them all.
  const open = Math.min(
    Math.max(allowance.unlocked ?? included, taken),
    included,
  );
  const a11y = `${label}: ${allowance.used} used${
    allowance.booked ? `, ${allowance.booked} booked` : ''
  }, of ${included} this plan year${
    open < included ? `, ${open} open so far` : ''
  }`;
  return (
    <View style={styles.meter} accessible accessibilityLabel={a11y}>
      <View style={styles.meterHead}>
        <Text
          variant='smallStrong'
          color={ON.text}
          numberOfLines={1}
          style={styles.flex}>
          {label}
        </Text>
        <Text variant='small' color={ON.muted}>
          {`${taken} of ${included}`}
        </Text>
      </View>
      <Segments
        included={included}
        used={allowance.used}
        taken={taken}
        open={open}
      />
    </View>
  );
}

/**
 * Done visits solid, booked ones lighter, open ones a track, and ones not
 * open yet fainter still.
 */
function Segments({
  included,
  used,
  taken,
  open = included,
}: {
  included: number;
  used: number;
  taken: number;
  open?: number;
}) {
  if (included > MAX_SEGMENTS) {
    const done = Math.min(used, included);
    const rest = Math.max(open - taken, 0);
    const locked = included - Math.max(open, taken);
    return (
      <View style={styles.segments}>
        {done ? (
          <View
            style={[styles.segment, {flex: done, backgroundColor: ON.text}]}
          />
        ) : null}
        {taken - done ? (
          <View
            style={[
              styles.segment,
              {flex: taken - done, backgroundColor: ON.booked},
            ]}
          />
        ) : null}
        {rest ? (
          <View
            style={[styles.segment, {flex: rest, backgroundColor: ON.track}]}
          />
        ) : null}
        {locked > 0 ? (
          <View
            style={[styles.segment, {flex: locked, backgroundColor: ON.locked}]}
          />
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.segments}>
      {Array.from({length: included}, (_, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            {
              backgroundColor:
                i < used
                  ? ON.text
                  : i < taken
                  ? ON.booked
                  : i < open
                  ? ON.track
                  : ON.locked,
            },
          ]}
        />
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------------ */

function AttentionCard({
  membership,
  plan,
  graceDays,
  onFixPayment,
  onBilling,
  name,
}: PlanCardProps & {name: string}) {
  const c = useColors();
  const dark = useIsDark();
  const status = membership?.status ?? plan?.status ?? 'past_due';
  return (
    <View
      style={[
        styles.card,
        styles.surface,
        {backgroundColor: c.surface, borderColor: c.border},
        !dark && shadow.card,
      ]}>
      <View style={styles.stack}>
        <Text variant='overline' muted>
          Your plan
        </Text>
        <Text variant='h1' style={styles.planName}>
          {name}
        </Text>
        <StatusChip
          label={MEMBER_LABEL[status]}
          dot={c.warning}
          fg={c.warning}
          bg={c.warningBg}
        />
      </View>
      <Text color={c.textSoft}>
        {`We couldn’t take your last payment. Update it${
          graceDays ? ` within ${graceDays} days` : ''
        } to keep your plan active.`}
      </Text>
      <View style={styles.actions}>
        <Button
          label='Update payment'
          icon='card-outline'
          onPress={onFixPayment}
        />
        <Button
          label='See billing history'
          variant='ghost'
          onPress={onBilling}
        />
      </View>
    </View>
  );
}

function PendingCard({onSeePlans, name}: PlanCardProps & {name: string}) {
  const c = useColors();
  const dark = useIsDark();
  return (
    <View
      style={[
        styles.card,
        styles.surface,
        {backgroundColor: c.surface, borderColor: c.border},
        !dark && shadow.card,
      ]}>
      <View style={styles.stack}>
        <Text variant='overline' muted>
          Your plan
        </Text>
        <Text variant='h1' style={styles.planName}>
          {name}
        </Text>
        <StatusChip
          label={MEMBER_LABEL.incomplete}
          dot={c.warning}
          fg={c.warning}
          bg={c.warningBg}
        />
      </View>
      <Text color={c.textSoft}>
        Your plan starts once checkout is done. A bank payment can take a few
        business days to clear.
      </Text>
      <Button label='Finish checkout' onPress={onSeePlans} />
    </View>
  );
}

function JoinCard({
  tier,
  onSeePlans,
  onCheck,
}: {
  tier?: PlanTier;
  onSeePlans: () => void;
  onCheck: () => void;
}) {
  const emergency = tier?.emergencyResponseText
    ? `${tier.emergencyResponseText} emergency response`
    : tier?.emergencyResponseHours
    ? `${tier.emergencyResponseHours}-hour emergency response`
    : null;
  const specs = tier
    ? [
        tier.maintenanceVisitsPerYear
          ? `${tier.maintenanceVisitsPerYear} seasonal visits a year`
          : null,
        tier.repairVisitsPerYear
          ? `${tier.repairVisitsPerYear} repair visits a year`
          : null,
        emergency,
      ].filter((s): s is string => Boolean(s))
    : [];

  return (
    <View style={[styles.card, styles.steel]}>
      <View style={styles.stack}>
        <Text variant='overline' color={ON.muted}>
          XTM Home Plan
        </Text>
        <View style={styles.top}>
          <Text
            variant='h1'
            color={ON.text}
            style={[styles.planName, styles.flex]}>
            {tier?.name ?? 'Plans for the small stuff'}
          </Text>
          {tier?.available ? (
            <StatusChip
              label='Open now'
              dot={ON.ok}
              fg={ON.text}
              bg={ON.chip}
            />
          ) : null}
        </View>
        {tier?.blurb ? (
          <Text variant='small' color={ON.soft}>
            {tier.blurb}
          </Text>
        ) : null}
      </View>

      {tier?.priceMonthly != null ? (
        <View style={styles.price}>
          <Text variant='display' color={ON.text} style={styles.priceFigure}>
            {formatPrice(tier.priceMonthly)}
          </Text>
          <Text color={ON.soft}>a month</Text>
        </View>
      ) : null}

      {specs.length ? (
        <View style={styles.specs}>
          {specs.map((s) => (
            <View key={s} style={styles.spec}>
              <Icon name='checkmark' size={18} color={ON.text} />
              <Text variant='small' color={ON.text} style={styles.flex}>
                {s}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <CardButton label='See plans' onPress={onSeePlans} full />
        <Pressable
          accessibilityRole='button'
          onPress={() => {
            haptic('selection');
            onCheck();
          }}
          style={({pressed}) => [styles.textLink, pressed && styles.pressed]}>
          <Text variant='smallStrong' color={ON.text}>
            Not sure? Take the 30-second home check
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------------ */

function StatusChip({
  label,
  dot,
  fg,
  bg,
}: {
  label: string;
  dot: string;
  fg: string;
  bg: string;
}) {
  return (
    <View style={[styles.chip, {backgroundColor: bg}]}>
      <View style={[styles.dot, {backgroundColor: dot}]} />
      <Text variant='caption' color={fg}>
        {label}
      </Text>
    </View>
  );
}

/** The white pill on the steel card. */
function CardButton({
  label,
  onPress,
  full,
}: {
  label: string;
  onPress: () => void;
  full?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole='button'
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      style={({pressed}) => [
        styles.cardButton,
        full && styles.cardButtonFull,
        pressed && styles.pressed,
      ]}>
      <Text variant='bodyStrong' color={ON.buttonText}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {
    borderRadius: radius.xl,
    padding: 20,
    gap: 20,
  },
  steel: {
    backgroundColor: '#365077',
    shadowColor: '#000000',
    shadowOffset: {width: 0, height: 16},
    shadowOpacity: 0.35,
    shadowRadius: 32,
    elevation: 6,
  },
  surface: {borderWidth: StyleSheet.hairlineWidth},
  top: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md},
  stack: {gap: 6, alignItems: 'flex-start'},
  planName: {fontSize: 30, lineHeight: 34, letterSpacing: -0.7},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  dot: {width: 7, height: 7, borderRadius: 4},
  meters: {flexDirection: 'row', gap: spacing.lg},
  meter: {flex: 1, gap: spacing.sm},
  meterHead: {flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm},
  boneLine: {height: 12, width: '70%', borderRadius: 6, marginVertical: 3},
  segments: {flexDirection: 'row', gap: 4},
  segment: {flex: 1, height: 6, borderRadius: 3},
  rule: {height: StyleSheet.hairlineWidth},
  foot: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  cardButton: {
    minHeight: TAP,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardButtonFull: {alignSelf: 'stretch', minHeight: 52},
  pressed: {opacity: 0.85},
  actions: {gap: spacing.xs},
  price: {flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm},
  priceFigure: {fontSize: 44, lineHeight: 48, letterSpacing: -1.4},
  specs: {gap: 10},
  spec: {flexDirection: 'row', alignItems: 'center', gap: 10},
  textLink: {
    minHeight: TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
