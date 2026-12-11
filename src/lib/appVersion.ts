import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import type {Content} from '@/types/models';

/**
 * Update rules. Both numbers are set by the owner in Plans + content > Mobile
 * app on xtm-construction.com/dashboard and arrive in config with the rest of
 * the content:
 *
 * - config.minAppVersion: anything older is blocked until it updates.
 * - config.latestAppVersion.ios / .android: what is live in that store right
 *   now. Anything older gets a one-time "update available" prompt per version.
 *
 * Versions compare by number, part by part, so 1.0 equals 1.0.0 and 1.10 is
 * newer than 1.9.
 */
export type UpdateStatus = 'required' | 'available' | 'current';

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

const VERSION = /^\d{1,4}(\.\d{1,4}){0,2}$/;
const valid = (v: unknown): v is string =>
  typeof v === 'string' && VERSION.test(v.trim());

export function updateStatus({
  installed,
  min,
  latest,
  dismissed,
}: {
  installed: string;
  min?: string | null;
  latest?: string | null;
  dismissed?: string | null;
}): UpdateStatus {
  if (!valid(installed)) return 'current';
  if (valid(min) && compareVersions(installed, min) < 0) return 'required';
  if (
    valid(latest) &&
    compareVersions(installed, latest) < 0 &&
    dismissed !== latest
  ) {
    return 'available';
  }
  return 'current';
}

export type StoreOS = 'ios' | 'android';

export const storeOS = (): StoreOS =>
  Platform.OS === 'ios' ? 'ios' : 'android';

/** How to say each store in a sentence: "the App Store", "on Google Play". */
export interface StoreWords {
  name: string;
  the: string;
  at: string;
}

const STORE_WORDS: Record<StoreOS, StoreWords> = {
  ios: {name: 'App Store', the: 'the App Store', at: 'in the App Store'},
  android: {name: 'Google Play', the: 'Google Play', at: 'on Google Play'},
};

export const storeWords = (os: StoreOS = storeOS()) => STORE_WORDS[os];

export const installedVersion = () => DeviceInfo.getVersion();

export function storeUrl(
  config: Content['config'],
  os: StoreOS = storeOS(),
): string | null {
  const url = os === 'ios' ? config.links.appStore : config.links.playStore;
  return url ? url : null;
}

export function latestVersion(
  config: Content['config'],
  os: StoreOS = storeOS(),
): string | null {
  return config.latestAppVersion?.[os] ?? null;
}
