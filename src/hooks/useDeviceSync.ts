import {useEffect} from 'react';
import {AppState} from 'react-native';
import {useAuth} from '@/lib/auth';
import {collectDevice, getDeviceId} from '@/lib/device';
import {onPermissionsChanged} from '@/lib/permissions';
import {getItem, setItem, StorageKeys} from '@/lib/storage';
import {saveDevice} from '@/services/account';

/** Re-send an unchanged report at most this often, to keep lastSeenAt fresh. */
const RESEND_MS = 6 * 60 * 60 * 1000;

/**
 * Keeps users/{uid}.devices.{deviceId} current for whoever is signed in:
 * on sign-in, when the app comes back to the foreground (a permission may
 * have changed in Settings), and right after any permission prompt or "Not
 * now". Answers given in onboarding before signing in go up with the first
 * report after sign-in. Best effort: a failed send tries again next time.
 */
export function useDeviceSync() {
  const {user, profile} = useAuth();
  const uid = profile?.uid;

  useEffect(() => {
    if (!user || !uid) return;
    let busy = false;

    const sync = async (force = false) => {
      if (busy) return;
      busy = true;
      try {
        const [id, report] = await Promise.all([
          getDeviceId(),
          collectDevice(),
        ]);
        const key = JSON.stringify(report);
        const last = JSON.parse(
          (await getItem(StorageKeys.deviceReport)) || 'null',
        ) as {uid: string; key: string; at: number} | null;
        const fresh =
          last?.uid === uid &&
          last.key === key &&
          Date.now() - last.at < RESEND_MS;
        if (!force && fresh) return;
        await saveDevice(id, report);
        await setItem(
          StorageKeys.deviceReport,
          JSON.stringify({uid, key, at: Date.now()}),
        );
      } catch {
        // Offline or the server is down; the next foreground tries again.
      } finally {
        busy = false;
      }
    };

    void sync();
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') void sync();
    });
    const off = onPermissionsChanged(() => void sync(true));
    return () => {
      app.remove();
      off();
    };
  }, [user, uid]);
}
