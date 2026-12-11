import React, {useCallback, useEffect} from 'react';
import {AppState, Pressable, StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import Icon from '@react-native-vector-icons/ionicons';
import {palette, radius, TAP, useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {haptic} from '@/lib/haptics';
import {refreshUnread, useUnreadCount} from '@/lib/inbox';
import {onPushReceived} from '@/lib/pushEvents';
import {Text} from '@/components/ui';

/**
 * The way into Notifications, on Home's ink header beside the account button.
 * The count refreshes when Home comes into view, when the app comes back to
 * the foreground, and when a push lands with the app open.
 */
export function NotificationBell({onPress}: {onPress: () => void}) {
  const c = useColors();
  const {user} = useAuth();
  const uid = user?.uid;
  const count = useUnreadCount();

  useFocusEffect(
    useCallback(() => {
      if (uid) refreshUnread();
    }, [uid]),
  );
  useEffect(() => {
    if (!uid) return;
    const offPush = onPushReceived(() => {
      refreshUnread();
    });
    const offState = AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshUnread();
    });
    return () => {
      offPush();
      offState.remove();
    };
  }, [uid]);

  const label = count > 9 ? '9+' : String(count);
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={
        count ? `Notifications, ${count} unread` : 'Notifications'
      }
      hitSlop={4}
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      style={({pressed}) => [styles.button, pressed && styles.pressed]}>
      <Icon
        name={count ? 'notifications' : 'notifications-outline'}
        size={20}
        color={c.onInk}
      />
      {count ? (
        <View
          style={[
            styles.badge,
            {backgroundColor: c.brandAlt, borderColor: c.ink},
          ]}>
          <Text variant='caption' color={palette.white} style={styles.count}>
            {label}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const BADGE = 18;

const styles = StyleSheet.create({
  button: {
    width: TAP - 4,
    height: TAP - 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {opacity: 0.85},
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: BADGE + 2,
    height: BADGE + 2,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {fontSize: 11, lineHeight: 13, fontWeight: '700'},
});
