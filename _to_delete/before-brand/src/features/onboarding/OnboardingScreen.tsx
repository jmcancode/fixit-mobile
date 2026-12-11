import React, {useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {readable} from '@/lib/layout';
import {haptic} from '@/lib/haptics';
import {requestLocation, requestNotifications} from '@/lib/permissions';
import {useReducedMotion} from '@/hooks/useReducedMotion';
import {Button, Text} from '@/components/ui';

type Step = {
  key: 'purpose' | 'notifications' | 'location';
  icon: string;
  title: string;
  body: string;
  points?: {icon: string; text: string}[];
  cta: string;
  /** System prompt behind the main button. Purpose has none. */
  ask?: () => Promise<boolean>;
};

export const ONBOARDING_STEPS: Step[] = [
  {
    key: 'purpose',
    icon: 'home-outline',
    title: 'Your home plan, in one app',
    body: 'XTM Home Plan keeps the small repairs around your house in one place.',
    points: [
      {
        icon: 'camera-outline',
        text: 'Request a fix with photos, so the crew comes ready',
      },
      {icon: 'calendar-outline', text: 'Follow each visit from booked to done'},
      {
        icon: 'person-circle-outline',
        text: 'Manage your plan, payments and account',
      },
    ],
    cta: 'Continue',
  },
  {
    key: 'notifications',
    icon: 'notifications-outline',
    title: 'Know when we’re on the way',
    body: 'We’ll tell you when a visit is booked, when your crew heads over, and when the visit report is ready.',
    cta: 'Turn on notifications',
    ask: requestNotifications,
  },
  {
    key: 'location',
    icon: 'navigate-outline',
    title: 'See your crew on the way',
    body: 'Allow location while you use the app to see how close your crew is when they head over.',
    cta: 'Allow location',
    ask: requestLocation,
  },
];

/**
 * First launch only: what the app is for, then the two permissions it uses,
 * each asked on its own screen with the reason first, so the system prompt
 * never arrives cold. "Not now" always moves on; nothing here blocks the
 * app. Shown once per install (RootNavigator stores the flag).
 */
export function OnboardingScreen({onDone}: {onDone: () => void}) {
  const c = useColors();
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const step = ONBOARDING_STEPS[index];
  const last = index === ONBOARDING_STEPS.length - 1;

  const next = () => {
    if (last) {
      onDone();
      return;
    }
    if (reduce) {
      setIndex((i) => i + 1);
      return;
    }
    Animated.timing(fade, {
      toValue: 0,
      duration: 140,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setIndex((i) => i + 1);
      Animated.timing(fade, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  };

  const primary = async () => {
    if (step.ask) {
      setBusy(true);
      const ok = await step.ask();
      setBusy(false);
      haptic(ok ? 'notificationSuccess' : 'selection');
    }
    next();
  };

  const shift = fade.interpolate({inputRange: [0, 1], outputRange: [16, 0]});

  return (
    <SafeAreaView style={[styles.flex, {backgroundColor: c.ink}]}>
      <View style={[styles.body, readable]}>
        <View style={styles.top}>
          <View style={styles.brand}>
            <Text variant='h2' color={c.onInk}>
              XTM
            </Text>
            <View style={styles.divider} />
            <Text variant='overline' color={c.onInkMuted}>
              Home Plan
            </Text>
          </View>
          <View
            style={styles.dots}
            accessible
            accessibilityLabel={`Step ${index + 1} of ${
              ONBOARDING_STEPS.length
            }`}>
            {ONBOARDING_STEPS.map((s, i) => (
              <View
                key={s.key}
                style={[
                  styles.dot,
                  i === index
                    ? [styles.dotOn, {backgroundColor: c.onInk}]
                    : {backgroundColor: 'rgba(255,255,255,0.24)'},
                ]}
              />
            ))}
          </View>
        </View>

        <Animated.View
          key={step.key}
          style={[
            styles.copy,
            {opacity: fade, transform: [{translateY: shift}]},
          ]}>
          <View style={styles.badge}>
            <Icon name={step.icon as never} size={30} color={c.onInk} />
          </View>
          <Text variant='display' color={c.onInk} accessibilityRole='header'>
            {step.title}
          </Text>
          <Text color={c.onInkMuted}>{step.body}</Text>
          {step.points ? (
            <View style={styles.points}>
              {step.points.map((p) => (
                <View key={p.text} style={styles.point}>
                  <Icon name={p.icon as never} size={20} color={c.brandAlt} />
                  <Text color={c.onInk} style={styles.flex}>
                    {p.text}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Animated.View>

        <View style={styles.actions}>
          <Button label={step.cta} onPress={primary} loading={busy} />
          {step.ask ? (
            <Button
              label='Not now'
              variant='onInk'
              onPress={next}
              disabled={busy}
            />
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  body: {flex: 1, padding: spacing.xl, justifyContent: 'space-between'},
  top: {gap: spacing.lg},
  brand: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  divider: {width: 1, height: 18, backgroundColor: 'rgba(255,255,255,0.22)'},
  dots: {flexDirection: 'row', gap: spacing.sm},
  dot: {width: 8, height: 8, borderRadius: 4},
  dotOn: {width: 24},
  copy: {gap: spacing.lg},
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(95,132,189,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  points: {gap: spacing.md, marginTop: spacing.sm},
  point: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  actions: {gap: spacing.sm},
});
