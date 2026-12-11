import {useEffect, useState} from 'react';
import {fbMessaging} from '@/config/firebase';
import {onNotificationsAllowed} from '@/lib/permissions';
import {updateMe} from '@/services/account';
import {useAuth} from '@/lib/auth';

/**
 * Once signed in with push on and notifications allowed, store the device
 * token on the profile (PATCH /me fcmToken) so fixit-server can send "crew on
 * the way" and "visit report ready". Keeps the token fresh on rotate.
 *
 * It never shows the system prompt itself: onboarding asks first, with the
 * reason, and Account asks when push is switched on. If either grants it
 * later, this runs again.
 */
export function usePushToken() {
  const {user, profile} = useAuth();
  const uid = profile?.uid;
  const wantsPush = profile?.notify?.push !== false;
  const [allowedAt, setAllowedAt] = useState(0);

  useEffect(() => onNotificationsAllowed(() => setAllowedAt(Date.now())), []);

  useEffect(() => {
    if (!user || !uid || !wantsPush) return;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const status = await fbMessaging().hasPermission();
        if (status <= 0) return; // not asked yet, or denied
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
  }, [user, uid, wantsPush, allowedAt]);
}
