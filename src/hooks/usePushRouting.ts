import {useCallback, useEffect, useRef, useState} from 'react';
import {Linking} from 'react-native';
import type {FirebaseMessagingTypes} from '@react-native-firebase/messaging';
import {fbMessaging} from '@/config/firebase';
import {useAuth} from '@/lib/auth';
import {markRead} from '@/lib/inbox';
import {pushTarget, type PushTarget} from '@/lib/pushRouting';
import {emitPushReceived} from '@/lib/pushEvents';
import {toastPush} from '@/lib/toast';
import {navigationRef} from '@/navigation/navigationRef';

type Message = FirebaseMessagingTypes.RemoteMessage | null;
type ScreenTarget = Extract<PushTarget, {kind: 'screen'}>;

/**
 * Opens what a push is about when it's tapped.
 * - App closed: getInitialNotification on launch, held until sign-in and the
 *   navigator are ready.
 * - App in the background: onNotificationOpenedApp.
 * - App open: the OS doesn't show it, so an in-app banner does, and tapping it
 *   opens the same thing. Open lists and the bell refresh behind it.
 * A customer push carries its Notifications entry (`notificationId`); tapping
 * it marks that entry read. A push for another mode (an admin push while in
 * customer mode) switches to that mode first if the account has it, and is
 * dropped if it doesn't. The only link left is an Outreach push the owner
 * pointed at a web page.
 */
export function usePushRouting(navReady: boolean) {
  const {
    initializing,
    user,
    profile,
    availableRoles,
    activeRole,
    setActiveRole,
  } = useAuth();
  const pending = useRef<ScreenTarget | null>(null);
  const [queued, setQueued] = useState(0);

  const open = useCallback((msg: Message) => {
    const id = msg?.data?.notificationId;
    if (typeof id === 'string' && id) markRead(id);
    const target = pushTarget(msg?.data);
    if (!target) return;
    if (target.kind === 'link') {
      Linking.openURL(target.url).catch(() => {});
      return;
    }
    pending.current = target;
    setQueued((n) => n + 1);
  }, []);

  useEffect(() => {
    const m = fbMessaging();
    m.getInitialNotification()
      .then(open)
      .catch(() => {});
    const offOpened = m.onNotificationOpenedApp(open);
    const offMessage = m.onMessage((msg) => {
      emitPushReceived();
      const title = msg.notification?.title;
      if (!title) return;
      toastPush(
        title,
        msg.notification?.body,
        pushTarget(msg.data) ? () => open(msg) : undefined,
      );
    });
    return () => {
      offOpened();
      offMessage();
    };
  }, [open]);

  useEffect(() => {
    const target = pending.current;
    if (!target || !navReady || initializing) return;
    if (!user) {
      pending.current = null; // signed out: nothing of theirs to open
      return;
    }
    if (!profile) return; // roles still loading
    if (!availableRoles.includes(target.role)) {
      pending.current = null;
      return;
    }
    if (activeRole !== target.role) {
      setActiveRole(target.role); // runs again once that mode is on screen
      return;
    }
    pending.current = null;
    goWhenMounted(target);
  }, [
    queued,
    navReady,
    initializing,
    user,
    profile,
    availableRoles,
    activeRole,
    setActiveRole,
  ]);
}

// After a mode switch the new navigator mounts a frame later; wait for it.
function goWhenMounted(target: ScreenTarget, tries = 30) {
  const routes = navigationRef.isReady()
    ? navigationRef.getRootState()?.routeNames ?? []
    : [];
  const ready =
    routes.includes(target.tab.screen) &&
    (!target.screen || routes.includes(target.screen));
  if (!ready) {
    if (tries > 0)
      requestAnimationFrame(() => goWhenMounted(target, tries - 1));
    return;
  }
  navigationRef.navigate(target.tab.screen, target.tab.params);
  if (target.screen) navigationRef.navigate(target.screen, target.params);
}
