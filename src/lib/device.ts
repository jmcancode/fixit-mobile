import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import {check, PERMISSIONS, RESULTS} from 'react-native-permissions';
import {fbMessaging} from '@/config/firebase';
import {getItem, StorageKeys} from '@/lib/storage';

/**
 * What the app reports about the phone it runs on, saved by fixit-server to
 * users/{uid}.devices.{deviceId} (PUT /v1/me/devices/:deviceId). One entry per
 * phone, so the office can see which customers get push, who shared location,
 * and what OS and app version they're on.
 */

/** Matches fixit-server's PERMISSION_STATES. */
export type PermissionState =
  | 'granted'
  | 'provisional'
  | 'limited'
  | 'approximate'
  | 'denied'
  | 'skipped'
  | 'not_asked'
  | 'unavailable';

export type PermissionReport = {
  notifications: PermissionState;
  location: PermissionState;
};

export type DeviceReport = {
  platform: 'ios' | 'android';
  osVersion: string;
  model: string;
  hardwareId: string;
  brand: string;
  deviceType: string;
  isEmulator: boolean;
  appVersion: string;
  buildNumber: string;
  locale?: string;
  timeZone?: string;
  fcmToken?: string;
  permissions: PermissionReport;
};

/** What happened on each onboarding screen, stored on the device. */
export type AskedAnswer = 'asked' | 'skipped';

/**
 * iOS: identifierForVendor. Android: ANDROID_ID. Stable for this app on this
 * phone, not shared with other companies' apps, and not an advertising ID.
 */
export function getDeviceId(): Promise<string> {
  return DeviceInfo.getUniqueId();
}

const known = ['Handset', 'Tablet', 'Tv', 'Desktop', 'GamingConsole'];

/** Local "did we ask, or did they tap Not now", for prompts the OS can't tell us about. */
async function answered(kind: 'notifications' | 'location') {
  const key =
    kind === 'notifications'
      ? StorageKeys.askedNotifications
      : StorageKeys.askedLocation;
  return (await getItem(key)) as AskedAnswer | null;
}

/** When the system says "never asked", say whether onboarding skipped it. */
async function notAsked(kind: 'notifications' | 'location') {
  return (await answered(kind)) === 'skipped' ? 'skipped' : 'not_asked';
}

export async function notificationState(): Promise<PermissionState> {
  try {
    // -1 not determined, 0 denied, 1 authorized, 2 provisional, 3 ephemeral.
    const status = await fbMessaging().hasPermission();
    if (status === 1 || status === 3) return 'granted';
    if (status === 2) return 'provisional';
    if (status === -1) return notAsked('notifications');
    // Android 13+ reports "not allowed" for never-asked too; our own record
    // tells the two apart.
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      return (await answered('notifications')) === 'asked'
        ? 'denied'
        : notAsked('notifications');
    }
    return 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function locationState(): Promise<PermissionState> {
  try {
    if (Platform.OS === 'ios') {
      const r = await check(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE);
      if (r === RESULTS.GRANTED) return 'granted';
      if (r === RESULTS.LIMITED) return 'limited';
      if (r === RESULTS.BLOCKED) return 'denied';
      if (r === RESULTS.UNAVAILABLE) return 'unavailable';
      return notAsked('location'); // DENIED on iOS means "can still ask"
    }
    if (
      (await check(PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION)) ===
      RESULTS.GRANTED
    ) {
      return 'granted';
    }
    const coarse = await check(PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION);
    if (coarse === RESULTS.GRANTED) return 'approximate';
    if (coarse === RESULTS.BLOCKED) return 'denied';
    if (coarse === RESULTS.UNAVAILABLE) return 'unavailable';
    // Android's DENIED covers both "never asked" and "said no once".
    return (await answered('location')) === 'asked'
      ? 'denied'
      : notAsked('location');
  } catch {
    return 'unavailable';
  }
}

export async function collectDevice(): Promise<DeviceReport> {
  const [notifications, location, isEmulator] = await Promise.all([
    notificationState(),
    locationState(),
    DeviceInfo.isEmulator().catch(() => false),
  ]);
  let fcmToken: string | undefined;
  if (notifications === 'granted' || notifications === 'provisional') {
    fcmToken = await fbMessaging()
      .getToken()
      .catch(() => undefined);
  }
  const intl = Intl.DateTimeFormat().resolvedOptions();
  const type = DeviceInfo.getDeviceType();
  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    osVersion: DeviceInfo.getSystemVersion(),
    model: DeviceInfo.getModel(),
    hardwareId: DeviceInfo.getDeviceId(),
    brand: DeviceInfo.getBrand(),
    deviceType: known.includes(type) ? type : 'unknown',
    isEmulator,
    appVersion: DeviceInfo.getVersion(),
    buildNumber: DeviceInfo.getBuildNumber(),
    locale: intl.locale,
    timeZone: intl.timeZone,
    fcmToken,
    permissions: {notifications, location},
  };
}
