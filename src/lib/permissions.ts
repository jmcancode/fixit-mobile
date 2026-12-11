import {PermissionsAndroid, Platform} from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  request,
  requestMultiple,
} from 'react-native-permissions';
import {fbMessaging} from '@/config/firebase';
import {getItem, setItem, StorageKeys} from '@/lib/storage';

type Kind = 'notifications' | 'location';
const KEY: Record<Kind, string> = {
  notifications: StorageKeys.askedNotifications,
  location: StorageKeys.askedLocation,
};

const changedListeners = new Set<() => void>();

/** Runs `cb` after any permission prompt or "Not now" (useDeviceSync reports it). */
export function onPermissionsChanged(cb: () => void): () => void {
  changedListeners.add(cb);
  return () => {
    changedListeners.delete(cb);
  };
}
const changed = () => changedListeners.forEach((cb) => cb());

/** "Not now" in onboarding. Kept unless the prompt is shown later. */
export async function markSkipped(kind: Kind): Promise<void> {
  if ((await getItem(KEY[kind])) !== 'asked')
    await setItem(KEY[kind], 'skipped');
  changed();
}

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
  await setItem(KEY.notifications, 'asked');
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
  changed();
  return ok;
}

/** Location while the app is open, to show where the crew is. */
export async function requestLocation(): Promise<boolean> {
  await setItem(KEY.location, 'asked');
  let ok = false;
  try {
    if (Platform.OS === 'ios') {
      const result = await request(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE);
      ok = result === RESULTS.GRANTED || result === RESULTS.LIMITED;
    } else {
      // Android 12+ lets people pick approximate; ask for both, take either.
      const results = await requestMultiple([
        PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
        PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
      ]);
      ok = Object.values(results).some((r) => r === RESULTS.GRANTED);
    }
  } catch {
    ok = false;
  }
  changed();
  return ok;
}
