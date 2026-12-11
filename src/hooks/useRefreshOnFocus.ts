import React, {useEffect, useRef} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {onPushReceived} from '@/lib/pushEvents';

/**
 * Re-run a fetch when a screen REGAINS focus, but skip the very first focus
 * (the initial mount) — the data hook already loads once on mount, so fetching
 * again immediately would fire a second, concurrent request that races the first.
 *
 * Pass useAsync's `revalidate` (SILENT fetch), NOT `refresh`: `refresh` flips
 * RefreshControl's `refreshing` prop, and on iOS turning that on without a real
 * pull gesture strands the spinner above the content with a permanent offset.
 * Focus updates should quietly swap in fresh data behind the existing screen.
 * The callback must be a stable reference (useAsync's are memoized), otherwise
 * the focus effect would re-run on every render.
 *
 * It also refreshes the screen on top when a push lands while the app is open,
 * so a new quote or job appears in the list being looked at.
 */
export function useRefreshOnFocus(refresh: () => void | Promise<void>): void {
  const firstFocus = useRef(true);
  const focused = useRef(false);
  useFocusEffect(
    React.useCallback(() => {
      focused.current = true;
      if (firstFocus.current) {
        firstFocus.current = false;
      } else {
        void refresh();
      }
      return () => {
        focused.current = false;
      };
    }, [refresh]),
  );
  useEffect(
    () =>
      onPushReceived(() => {
        if (focused.current) void refresh();
      }),
    [refresh],
  );
}
