import {useSyncExternalStore} from 'react';
import {Appearance} from 'react-native';
import {getItem, setItem, StorageKeys} from './storage';

/**
 * Account › Appearance. "System" follows the phone's light or dark setting;
 * Light and Dark pin the app to one. The choice is saved on this device.
 *
 * It's applied with Appearance.setColorScheme, which overrides the color
 * scheme for the whole app: every `useColorScheme()` (so `useColors()`,
 * `makeStyles` and the navigation theme) follows it, and so do native views
 * such as alerts and Stripe's payment sheet.
 */
export type AppearancePref = 'system' | 'light' | 'dark';

export const APPEARANCE_OPTIONS: {value: AppearancePref; label: string}[] = [
  {value: 'system', label: 'System'},
  {value: 'light', label: 'Light'},
  {value: 'dark', label: 'Dark'},
];

const isPref = (v: unknown): v is AppearancePref =>
  v === 'system' || v === 'light' || v === 'dark';

let current: AppearancePref = 'system';
let changedThisSession = false;
let restoring: Promise<void> | null = null;
const listeners = new Set<() => void>();

function apply(pref: AppearancePref) {
  // null hands the choice back to the device ('unspecified' natively).
  Appearance.setColorScheme(pref === 'system' ? null : pref);
}

function emit() {
  listeners.forEach((fn) => fn());
}

/**
 * Reads the saved choice and applies it. Runs once at launch, behind the
 * splash, so the first screen already has the right colors.
 */
export function restoreAppearance(): Promise<void> {
  if (!restoring) {
    restoring = getItem(StorageKeys.appearance).then((saved) => {
      // A choice made while this was reading wins over the saved one.
      if (changedThisSession || !isPref(saved) || saved === 'system') return;
      current = saved;
      apply(saved);
      emit();
    });
  }
  return restoring;
}

export async function setAppearance(pref: AppearancePref): Promise<void> {
  changedThisSession = true;
  if (pref === current) return;
  current = pref;
  apply(pref);
  emit();
  await setItem(StorageKeys.appearance, pref);
}

export function getAppearance(): AppearancePref {
  return current;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useAppearance(): AppearancePref {
  return useSyncExternalStore(subscribe, getAppearance);
}
