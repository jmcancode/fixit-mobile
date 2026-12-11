import {useEffect} from 'react';
import {fbMessaging} from '@/config/firebase';
import {updateMe} from '@/services/account';
import {useAuth} from '@/lib/auth';

/**
 * Once signed in with push on, ask for notification permission and store the
 * device token on the profile (PATCH /me fcmToken) so fixit-server can send
 * "crew on the way" and "visit report ready". Keeps the token fresh on rotate.
 */
export function usePushToken() {
  const {user, profile} = useAuth();
  const uid = profile?.uid;
  const wantsPush = profile?.notify?.push !== false;

  useEffect(() => {
    if (!user || !uid || !wantsPush) return;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const status = await fbMessaging().requestPermission();
        if (status <= 0) return; // denied
        const token = await fbMessaging().getToken();
        await updateMe({fcmToken: token});
        unsub = fbMessaging().onTokenRefresh((t) => {
          void updateMe({fcmToken: t}).catch(() => {});
        });
      } catch {
        // No push on this device (simulator, no Play services); the app works.
      }
    })();
    return () => unsub?.();
  }, [user, uid, wantsPush]);
}
