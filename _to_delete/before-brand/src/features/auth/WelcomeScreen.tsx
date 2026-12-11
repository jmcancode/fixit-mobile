import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SafeAreaView} from 'react-native-safe-area-context';
import {readable} from '@/lib/layout';
import {spacing, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {useContent} from '@/providers/ContentProvider';
import {Button, Text} from '@/components/ui';
import type {AuthStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

type Hero = {
  eyebrow?: string;
  titleLine1?: string;
  titleLine2?: string;
  subtitle?: string;
};

export function WelcomeScreen({navigation}: Props) {
  const c = useColors();
  const {enterGuestMode} = useAuth();
  const {landing, config} = useContent();
  const hero = (landing.hero ?? {}) as Hero;

  return (
    <SafeAreaView style={[styles.flex, {backgroundColor: c.ink}]}>
      <View style={[styles.body, readable]}>
        <View style={styles.brand}>
          <Text variant='h2' color={c.onInk}>
            XTM
          </Text>
          <View style={styles.divider} />
          <Text variant='overline' color={c.onInkMuted}>
            Home Plan
          </Text>
        </View>

        <View style={styles.copy}>
          <Text variant='overline' color={c.onInkMuted}>
            {hero.eyebrow ?? `${config.operatedBy} · San Antonio, TX`}
          </Text>
          <Text variant='display' color={c.onInk} style={styles.title}>
            {hero.titleLine1 ?? 'The small stuff,'}
            {'\n'}
            <Text variant='display' color={c.brandAlt}>
              {hero.titleLine2 ?? 'handled.'}
            </Text>
          </Text>
          <Text color={c.onInkMuted}>{hero.subtitle}</Text>
        </View>

        <View style={styles.actions}>
          <Button
            label='Create account'
            onPress={() => navigation.navigate('SignUp')}
          />
          <Button
            label='Sign in'
            variant='onInk'
            onPress={() => navigation.navigate('SignIn')}
          />
          <Button
            label='Check my home first'
            variant='ghost'
            onPress={enterGuestMode}
            accessibilityHint='Browse the checklist and plans without an account'
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  body: {flex: 1, padding: spacing.xl, justifyContent: 'space-between'},
  brand: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  divider: {width: 1, height: 18, backgroundColor: 'rgba(255,255,255,0.22)'},
  copy: {gap: spacing.lg},
  title: {fontSize: 44, lineHeight: 46},
  actions: {gap: spacing.sm},
});
