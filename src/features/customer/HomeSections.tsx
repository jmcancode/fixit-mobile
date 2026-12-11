import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {StatusPill, Text} from '@/components/ui';
import type {FixRequest} from '@/types/models';
import {visitDay} from './homeDates';

/** Home's sections, below the plan card. Each groups its own region. */

const press = (fn: () => void) => () => {
  haptic('selection');
  fn();
};

export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: {label: string; onPress: () => void};
}) {
  const c = useColors();
  return (
    <View style={styles.titleRow}>
      <Text variant='h2' accessibilityRole='header' style={styles.flex}>
        {title}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole='link'
          onPress={press(action.onPress)}
          hitSlop={8}
          style={styles.titleAction}>
          <Text variant='smallStrong' color={c.brandInk}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---- Up next ------------------------------------------------------------ */

/**
 * What to show under Up next: the soonest booked visit, else the newest
 * request still waiting for a time. Null when nothing's open.
 */
export function nextUp(requests: FixRequest[] | null): FixRequest | null {
  if (!requests?.length) return null;
  const booked = requests
    .filter(
      (r) =>
        (r.status === 'scheduled' || r.status === 'on_the_way') &&
        r.scheduledStart,
    )
    .sort(
      (a, b) =>
        Date.parse(a.scheduledStart as string) -
        Date.parse(b.scheduledStart as string),
    );
  // The list comes newest first.
  return booked[0] ?? requests.find((r) => r.status === 'requested') ?? null;
}

export function UpNextCard({
  request,
  timeZone,
  onPress,
}: {
  request: FixRequest;
  timeZone?: string;
  onPress: () => void;
}) {
  const c = useColors();
  const day = request.scheduledStart
    ? visitDay(request.scheduledStart, timeZone)
    : null;
  const when = day
    ? `${day.weekday}, ${request.windowLabel ?? day.time}`
    : 'We’ll be in touch to pick a time';
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={`${request.title}. ${when}`}
      accessibilityHint='Opens the visit'
      onPress={press(onPress)}
      style={({pressed}) => [
        styles.rowCard,
        {backgroundColor: c.surface, borderColor: c.border},
        pressed && styles.pressed,
      ]}>
      <View style={[styles.dateTile, {backgroundColor: c.surfaceAlt}]}>
        {day ? (
          <>
            <Text variant='caption' muted style={styles.month}>
              {day.month}
            </Text>
            <Text variant='h2' style={styles.dayNumber}>
              {day.day}
            </Text>
          </>
        ) : (
          <Icon name='time-outline' size={24} color={c.brandInk} />
        )}
      </View>
      <View style={styles.rowText}>
        <Text variant='bodyStrong' numberOfLines={2}>
          {request.title}
        </Text>
        <Text variant='small' muted numberOfLines={1}>
          {when}
        </Text>
        <StatusPill status={request.status} />
      </View>
      <Icon name='chevron-forward' size={20} color={c.textMuted} />
    </Pressable>
  );
}

/* ---- Request shortcuts -------------------------------------------------- */

/**
 * One tap into a request: the bar starts a blank one, a category starts one
 * with that category picked. The Requests tab keeps the list.
 */
export function RequestShortcuts({
  categories,
  onDescribe,
  onCategory,
}: {
  categories: {id: string; name: string}[];
  onDescribe: () => void;
  onCategory: (categoryId: string) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.group}>
      <Pressable
        accessibilityRole='button'
        accessibilityLabel='Describe the problem'
        accessibilityHint='Starts a request to the crew'
        onPress={press(onDescribe)}
        style={({pressed}) => [
          styles.describe,
          {backgroundColor: c.surface, borderColor: c.borderStrong},
          pressed && styles.pressed,
        ]}>
        <Text muted style={styles.flex}>
          Describe the problem
        </Text>
        <View style={[styles.plus, {backgroundColor: c.brand}]}>
          <Icon name='add' size={22} color={c.onBrand} />
        </View>
      </Pressable>
      <View style={styles.chips}>
        {categories.map((cat) => (
          <Pressable
            key={cat.id}
            accessibilityRole='button'
            accessibilityHint={`Starts a ${cat.name.toLowerCase()} request`}
            onPress={press(() => onCategory(cat.id))}
            style={({pressed}) => [
              styles.chip,
              {borderColor: c.borderStrong},
              pressed && {backgroundColor: c.surfaceAlt},
            ]}>
            <Text variant='smallStrong' color={c.textSoft}>
              {cat.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---- What the plan includes --------------------------------------------- */

export interface Perk {
  value: string;
  label: string;
}

export function PerkTiles({perks}: {perks: Perk[]}) {
  const c = useColors();
  return (
    <View style={styles.perks}>
      {perks.map((p) => (
        <View
          key={p.label}
          accessible
          accessibilityLabel={`${p.value} ${p.label}`}
          style={[
            styles.perk,
            {backgroundColor: c.surface, borderColor: c.border},
          ]}>
          <Text variant='h2'>{p.value}</Text>
          <Text variant='caption' muted>
            {p.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/* ---- Account ------------------------------------------------------------ */

export interface AccountLink {
  icon: string;
  label: string;
  detail?: string;
  /** Something needs doing here. */
  attention?: boolean;
  onPress: () => void;
}

export function AccountLinks({links}: {links: AccountLink[]}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.list,
        {backgroundColor: c.surface, borderColor: c.border},
      ]}>
      {links.map((l, i) => {
        const tint = l.attention ? c.warning : c.brandInk;
        return (
          <Pressable
            key={l.label}
            accessibilityRole='button'
            accessibilityLabel={l.detail ? `${l.label}. ${l.detail}` : l.label}
            onPress={press(l.onPress)}
            style={({pressed}) => [
              styles.link,
              i < links.length - 1 && {
                borderBottomColor: c.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
              pressed && {backgroundColor: c.surfaceAlt},
            ]}>
            <View
              style={[
                styles.linkIcon,
                {backgroundColor: l.attention ? c.warningBg : c.brandSoft},
              ]}>
              <Icon name={l.icon as never} size={20} color={tint} />
            </View>
            <View style={styles.flex}>
              <Text>{l.label}</Text>
              {l.detail ? (
                <Text
                  variant={l.attention ? 'smallStrong' : 'small'}
                  color={l.attention ? c.warning : c.textMuted}
                  numberOfLines={1}>
                  {l.detail}
                </Text>
              ) : null}
            </View>
            <Icon name='chevron-forward' size={18} color={c.textMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pressed: {opacity: 0.85},
  group: {gap: spacing.md},
  titleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  titleAction: {minHeight: TAP, justifyContent: 'center'},
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dateTile: {
    width: 56,
    height: 64,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {letterSpacing: 1.2},
  dayNumber: {fontSize: 24, lineHeight: 28},
  rowText: {flex: 1, gap: spacing.xs, alignItems: 'flex-start'},
  describe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radius.lg - 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  plus: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  perks: {flexDirection: 'row', gap: spacing.sm},
  perk: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.md + 4,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
  },
  list: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
  },
  linkIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
