import React from 'react';
import {StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {Card, Text} from '@/components/ui';
import type {VisitStep} from './visitSteps';

/**
 * The visit, step by step. Done steps are checked, the one to do now is
 * highlighted and holds the only button, the rest wait greyed out. One clear
 * thing to do at a time.
 */
export function VisitStepsCard({
  steps,
  renderAction,
}: {
  steps: VisitStep[];
  renderAction: (step: VisitStep) => React.ReactNode;
}) {
  const c = useColors();
  if (!steps.length) return null;
  return (
    <Card style={styles.card}>
      <Text variant='h3' style={styles.heading}>
        Visit steps
      </Text>
      {steps.map((s, i) => {
        const now = s.state === 'now';
        const done = s.state === 'done';
        return (
          <View
            key={s.key}
            accessible={!now}
            accessibilityLabel={`Step ${i + 1} of ${steps.length}, ${
              s.title
            }, ${done ? 'done' : now ? 'do this now' : 'later'}. ${s.detail}`}
            style={[styles.step, now && {backgroundColor: c.brandSoft}]}>
            <View
              style={[
                styles.dot,
                done
                  ? {backgroundColor: c.successBg}
                  : now
                  ? {backgroundColor: c.brand}
                  : {borderWidth: 1.5, borderColor: c.borderStrong},
              ]}>
              {done ? (
                <Icon name='checkmark' size={18} color={c.success} />
              ) : (
                <Text
                  variant='smallStrong'
                  color={now ? c.onBrand : c.textMuted}>
                  {i + 1}
                </Text>
              )}
            </View>
            <View style={styles.body}>
              <Text
                variant={now ? 'h3' : 'bodyStrong'}
                color={s.state === 'later' ? c.textMuted : c.text}>
                {s.title}
              </Text>
              <Text
                variant='small'
                color={done ? c.success : now ? c.textSoft : c.textMuted}>
                {s.detail}
              </Text>
              {now ? (
                <View style={styles.action}>{renderAction(s)}</View>
              ) : null}
            </View>
          </View>
        );
      })}
    </Card>
  );
}

/** Top of a paid job that hasn't started: start with the before photos. */
export function PaidBanner() {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityRole='summary'
      accessibilityLabel='Paid. Start the visit. Take before photos before you touch anything.'
      style={[styles.banner, {backgroundColor: c.successBg}]}>
      <Icon name='checkmark-circle' size={28} color={c.success} />
      <View style={styles.body}>
        <Text variant='h3' color={c.success}>
          Paid. Start the visit.
        </Text>
        <Text variant='small' color={c.textSoft}>
          Take before photos before you touch anything.
        </Text>
      </View>
    </View>
  );
}

export function PaidPill() {
  const c = useColors();
  return (
    <View style={[styles.pill, {backgroundColor: c.successBg}]}>
      <Text variant='caption' color={c.success}>
        Paid
      </Text>
    </View>
  );
}

const DOT = 32;

const styles = StyleSheet.create({
  card: {gap: spacing.xs},
  heading: {marginBottom: spacing.sm},
  step: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    marginHorizontal: -spacing.md,
    borderRadius: radius.md,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {flex: 1, gap: 2},
  action: {gap: spacing.sm, marginTop: spacing.md},
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
});
