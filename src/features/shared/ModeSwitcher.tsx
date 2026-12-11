import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, TAP, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {haptic} from '@/lib/haptics';
import {Card, Text} from '@/components/ui';
import type {Role} from '@/types/models';

const MODES: Record<Role, {label: string; sub: string; icon: string}> = {
  customer: {
    label: 'Customer',
    sub: 'Your home, requests and plan',
    icon: 'home-outline',
  },
  technician: {
    label: 'Crew',
    sub: 'Jobs booked to you and visit reports',
    icon: 'hammer-outline',
  },
  admin: {
    label: 'Admin',
    sub: 'Both businesses: requests, schedule, members, XTM',
    icon: 'shield-checkmark-outline',
  },
};

/** "Open the app as": one choice per mode this account has. Remembered on the device. */
export function ModeSwitcher() {
  const {availableRoles, activeRole, setActiveRole} = useAuth();
  const c = useColors();
  if (availableRoles.length < 2) return null;

  return (
    <Card padded={false} style={styles.group}>
      <View accessibilityRole='radiogroup' accessibilityLabel='Open the app as'>
        {availableRoles.map((role, i) => {
          const m = MODES[role];
          const on = role === activeRole;
          return (
            <Pressable
              key={role}
              accessibilityRole='radio'
              accessibilityState={{checked: on}}
              accessibilityLabel={`${m.label}. ${m.sub}`}
              onPress={() => {
                if (on) return;
                haptic('selection');
                setActiveRole(role);
              }}
              style={({pressed}) => [
                styles.row,
                i < availableRoles.length - 1 && {
                  borderBottomColor: c.border,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
                pressed && styles.pressed,
              ]}>
              <Icon
                name={m.icon as never}
                size={22}
                color={on ? c.brandInk : c.textMuted}
              />
              <View style={styles.flex}>
                <Text variant={on ? 'bodyStrong' : 'body'}>{m.label}</Text>
                <Text variant='small' muted>
                  {m.sub}
                </Text>
              </View>
              <Icon
                name={(on ? 'radio-button-on' : 'radio-button-off') as never}
                size={22}
                color={on ? c.brandInk : c.textMuted}
              />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  group: {paddingHorizontal: spacing.lg},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TAP + 12,
    paddingVertical: spacing.md,
  },
  pressed: {opacity: 0.6},
});
