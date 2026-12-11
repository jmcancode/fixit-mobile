import React, {useMemo, useState} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {eligibility} from '@/lib/eligibility';
import {telHref} from '@/lib/format';
import {readable} from '@/lib/layout';
import {useContent} from '@/providers/ContentProvider';
import {useRequireAccount} from '@/features/auth/GuestPrompt';
import {Button, Screen, Text} from '@/components/ui';
import type {
  CustomerStackParamList,
  CustomerTabParamList,
} from '@/navigation/types';
import {ChecklistCard} from './ChecklistCard';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Home'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export function HomeScreen({navigation}: Props) {
  const c = useColors();
  const {profile} = useAuth();
  const {checklist, config} = useContent();
  const requireAccount = useRequireAccount();
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const result = useMemo(
    () => eligibility(checklist, checked),
    [checklist, checked],
  );
  const banner = config.announcement;

  // Prefill the request with the first thing they checked.
  const requestFix = () =>
    requireAccount('Sign in to send a request to the crew.', () => {
      const first = [...checked][0];
      const [categoryId, itemId] = first ? first.split('.') : [];
      navigation.navigate(
        'NewRequest',
        categoryId ? {categoryId, itemId} : undefined,
      );
    });

  return (
    <Screen scroll padded={false} edges={[]} fullBleed>
      {/* Ink runs edge to edge; the words stay inside the safe area. */}
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={{backgroundColor: c.ink}}>
        <View style={[styles.hero, readable]}>
          <View style={styles.brand}>
            <Text variant='h3' color={c.onInk}>
              XTM
            </Text>
            <View style={styles.divider} />
            <Text variant='overline' color={c.onInkMuted}>
              Home Plan
            </Text>
          </View>
          <Text variant='h1' color={c.onInk}>
            {profile?.firstName
              ? `Hi ${profile.firstName}.`
              : 'The small stuff,'}
            {'\n'}
            <Text variant='h1' color={c.brandAlt}>
              {profile?.firstName ? 'What needs fixing?' : 'handled.'}
            </Text>
          </Text>
        </View>
      </SafeAreaView>

      <SafeAreaView edges={['left', 'right']} style={readable}>
        <View style={styles.body}>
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

          <ChecklistCard checked={checked} onChange={setChecked} />

          <View style={styles.actions}>
            {result.met ? (
              <>
                <Button
                  label='Request a fix'
                  icon='construct-outline'
                  onPress={requestFix}
                />
                <Button
                  label='See plans'
                  variant='secondary'
                  onPress={() => navigation.navigate('Plans')}
                />
              </>
            ) : (
              <>
                <Button
                  label='See plans'
                  onPress={() => navigation.navigate('Plans')}
                />
                <Button
                  label='Request a fix'
                  variant='secondary'
                  onPress={requestFix}
                />
              </>
            )}
            <Button
              label={`Call ${config.support.phone}`}
              variant='ghost'
              icon='call-outline'
              onPress={() => Linking.openURL(telHref(config.support.phone))}
            />
          </View>
        </View>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  brand: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  divider: {width: 1, height: 16, backgroundColor: 'rgba(255,255,255,0.22)'},
  body: {padding: spacing.lg, gap: spacing.lg, marginTop: -spacing.lg},
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
  },
  actions: {gap: spacing.sm},
});
