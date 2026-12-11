import React, {createContext, useContext, useEffect, useRef} from 'react';
import {
  Animated,
  DimensionValue,
  Easing,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {radius, spacing, useColors, useIsDark} from '@/theme';
import {useReducedMotion} from '@/hooks/useReducedMotion';
import {Card} from './Card';

/**
 * Skeleton screens: grey shapes in the layout the content will take, so a
 * screen keeps its structure while it loads instead of a lone spinner. Every
 * bone inside one <Skeleton> pulses together on the native driver. With
 * Reduce Motion on, the bones hold still.
 */
const Pulse = createContext<Animated.Value | null>(null);

interface SkeletonProps {
  children: React.ReactNode;
  /** Read by screen readers in place of the shapes. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({children, label = 'Loading', style}: SkeletonProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      pulse.setValue(0.4);
      return;
    }
    const half = (toValue: number) =>
      Animated.timing(pulse, {
        toValue,
        duration: 750,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce]);

  return (
    <Pulse.Provider value={pulse}>
      <View
        accessible
        accessibilityLabel={label}
        accessibilityState={{busy: true}}
        style={style}>
        {/* The shapes mean nothing on their own to a screen reader. */}
        <View importantForAccessibility='no-hide-descendants'>{children}</View>
      </View>
    </Pulse.Provider>
  );
}

interface BoneProps {
  w?: DimensionValue;
  h?: number;
  r?: number;
  style?: StyleProp<ViewStyle>;
}

/** One placeholder shape. */
export function Bone({w = '100%', h = 14, r = radius.sm, style}: BoneProps) {
  const c = useColors();
  const dark = useIsDark();
  const pulse = useContext(Pulse);
  const opacity = pulse
    ? pulse.interpolate({inputRange: [0, 1], outputRange: [0.5, 1]})
    : 1;
  return (
    <Animated.View
      style={[
        {
          width: w,
          height: h,
          borderRadius: r,
          // On dark cards the segment grey nearly disappears; lift it a touch.
          backgroundColor: dark ? 'rgba(255,255,255,0.09)' : c.segment,
        },
        {opacity},
        style,
      ]}
    />
  );
}

/* ------------------------------------------------------------------------ */
/* Layouts. Each mirrors the real component it stands in for, so nothing     */
/* jumps when the data arrives.                                              */
/* ------------------------------------------------------------------------ */

/** A request or job card: status pill, title, detail line, date. */
export function CardBones() {
  return (
    <Card>
      <View style={styles.between}>
        <Bone w={84} h={22} r={radius.pill} />
        <Bone w={14} h={14} r={7} />
      </View>
      <Bone w='72%' h={18} style={styles.mt10} />
      <Bone w='48%' h={12} style={styles.mt8} />
      <Bone w='36%' h={10} style={styles.mt10} />
    </Card>
  );
}

/** A list of cards (Requests, Jobs, Fix It, XTM). */
export function ListSkeleton({
  count = 4,
  style,
}: {
  count?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Skeleton style={[styles.list, style]}>
      {Array.from({length: count}, (_, i) => (
        <CardBones key={i} />
      ))}
    </Skeleton>
  );
}

/**
 * Rows with hairline separators. In a card by default (grouped settings and
 * admin summaries); `flat` for the admin lists, whose rows sit on the page.
 */
export function RowBones({
  count = 4,
  flat = false,
}: {
  count?: number;
  flat?: boolean;
}) {
  const c = useColors();
  const rows = Array.from({length: count}, (_, i) => (
    <View
      key={i}
      style={[
        styles.row,
        flat ? styles.rowFlat : styles.rowCard,
        i < count - 1 && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: c.border,
        },
      ]}>
      <View style={styles.flex}>
        <Bone w={i % 2 ? '58%' : '70%'} h={14} />
        <Bone w={i % 2 ? '34%' : '46%'} h={11} style={styles.mt8} />
      </View>
      <Bone w={12} h={12} r={6} />
    </View>
  ));
  return flat ? <View>{rows}</View> : <Card padded={false}>{rows}</Card>;
}

export function RowsSkeleton({
  count = 4,
  flat = false,
  style,
}: {
  count?: number;
  flat?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Skeleton style={style}>
      <RowBones count={count} flat={flat} />
    </Skeleton>
  );
}

/** Section title placeholder, sized like SectionHeader. */
function HeaderBone({w = 120}: {w?: number}) {
  return <Bone w={w} h={12} style={styles.section} />;
}

/** A visit, job, request or quote: pill, title, facts, notes, photos. */
export function DetailSkeleton() {
  return (
    <Skeleton style={styles.detail}>
      <View style={styles.head}>
        <Bone w={84} h={22} r={radius.pill} />
        <Bone w='78%' h={26} style={styles.mt8} />
        <Bone w='52%' h={14} style={styles.mt8} />
      </View>
      <Card>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.fact, i < 2 && styles.factGap]}>
            <Bone w={20} h={20} r={10} />
            <View style={styles.flex}>
              <Bone w={60} h={10} />
              <Bone w='64%' h={14} style={styles.mt6} />
            </View>
          </View>
        ))}
      </Card>
      <HeaderBone />
      <Bone w='100%' h={13} />
      <Bone w='92%' h={13} style={styles.mt8} />
      <Bone w='64%' h={13} style={styles.mt8} />
      <HeaderBone w={96} />
      <View style={styles.photos}>
        {[0, 1, 2].map((i) => (
          <Bone key={i} w={96} h={96} r={radius.md} />
        ))}
      </View>
    </Skeleton>
  );
}

/** Admin Today: switcher, stat tiles, then grouped rows. */
export function DashboardSkeleton() {
  return (
    <Skeleton label='Loading today'>
      <Bone w='100%' h={40} r={radius.md} style={styles.mt8} />
      <View style={styles.tiles}>
        {[0, 1, 2].map((i) => (
          <Card key={i} style={styles.tile}>
            <Bone w='70%' h={11} />
            <Bone w={36} h={26} style={styles.mt10} />
          </Card>
        ))}
      </View>
      <HeaderBone w={140} />
      <RowBones count={3} />
      <HeaderBone w={110} />
      <RowBones count={2} />
    </Skeleton>
  );
}

/** Admin Schedule: day chips, then crew rows and booked visits. */
export function ScheduleSkeleton() {
  return (
    <Skeleton label='Loading the schedule'>
      <View style={styles.days}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Bone key={i} w={64} h={40} r={radius.pill} />
        ))}
      </View>
      <HeaderBone w={160} />
      <RowBones count={3} />
      <HeaderBone w={100} />
      <RowBones count={2} />
    </Skeleton>
  );
}

/** A message thread: header lines, then alternating bubbles. */
export function ThreadSkeleton() {
  return (
    <Skeleton label='Loading the conversation' style={styles.detail}>
      <View style={styles.head}>
        <Bone w='56%' h={26} />
        <Bone w='70%' h={13} style={styles.mt8} />
      </View>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[styles.bubble, i % 2 ? styles.mine : styles.theirs]}>
          <Bone w='100%' h={72} r={radius.lg} />
        </View>
      ))}
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mt6: {marginTop: 6},
  mt8: {marginTop: spacing.sm},
  mt10: {marginTop: 10},
  list: {gap: spacing.md},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowCard: {minHeight: 56, paddingHorizontal: spacing.lg},
  rowFlat: {minHeight: 60},
  section: {marginTop: spacing.xl, marginBottom: spacing.md},
  detail: {paddingTop: spacing.lg},
  head: {marginBottom: spacing.lg},
  fact: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  factGap: {marginBottom: spacing.lg},
  photos: {flexDirection: 'row', gap: spacing.sm},
  tiles: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg},
  tile: {flex: 1},
  days: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm},
  bubble: {width: '76%', marginBottom: spacing.sm},
  mine: {alignSelf: 'flex-end'},
  theirs: {alignSelf: 'flex-start'},
});
