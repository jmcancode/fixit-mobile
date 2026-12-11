import {PermissionsAndroid, Platform} from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  request,
  requestMultiple,
} from 'react-native-permissions';
import {fbMessaging} from '@/config/firebase';

/**
 * The two system prompts onboarding asks for. Each resolves true when
 * allowed and never throws: a refusal, or a device without the feature, just
 * means the app carries on without it. Either can be turned on later in the
 * system Settings app.
 */

const allowedListeners = new Set<() => void>();

/** Runs `cb` each time notifications are allowed (usePushToken saves the token). */
export function onNotificationsAllowed(cb: () => void): () => void {
  allowedListeners.add(cb);
  return () => {
    allowedListeners.delete(cb);
  };
}

/** Visit updates: booked, crew on the way, report ready. */
export async function requestNotifications(): Promise<boolean> {
  let ok = false;
  try {
    if (Platform.OS === 'android') {
      // Android 12 and earlier allow notifications without asking.
      ok =
        Number(Platform.Version) < 33 ||
        (await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        )) === PermissionsAndroid.RESULTS.GRANTED;
    } else {
      // Firebase Messaging asks iOS and registers for remote notifications.
      ok = (await fbMessaging().requestPermission()) > 0; // or provisional
    }
  } catch {
    ok = false;
  }
  if (ok) allowedListeners.forEach((cb) => cb());
  return ok;
}

/** Location while the app is open, to show where the crew is. */
export async function requestLocation(): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') {
      const result = await request(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE);
      return result === RESULTS.GRANTED || result === RESULTS.LIMITED;
    }
    // Android 12+ lets people pick approximate; ask for both and take either.
    const results = await requestMultiple([
      PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
      PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
    ]);
    return Object.values(results).some((r) => r === RESULTS.GRANTED);
  } catch {
    return false;
  }
}
