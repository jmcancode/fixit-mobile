import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageKeys = {
  activeRole: 'fixit.activeRole',
  onboarded: 'fixit.onboarded',
  // 'asked' once the system prompt has been shown, 'skipped' for "Not now".
  askedNotifications: 'fixit.asked.notifications',
  askedLocation: 'fixit.asked.location',
  // Last device report sent to the server: {uid, key, at}.
  deviceReport: 'fixit.device.lastReport',
  // The store version whose "update available" prompt was closed.
  updateDismissed: 'fixit.update.dismissed',
  // Account › Appearance: 'system' | 'light' | 'dark'.
  appearance: 'fixit.appearance',
} as const;

export async function getItem(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function setItem(key: string, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // ignore
  }
}
