import React, {useRef} from 'react';
import {useFocusEffect} from '@react-navigation/native';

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
 */
export function useRefreshOnFocus(refresh: () => void | Promise<void>): void {
  const firstFocus = useRef(true);
  useFocusEffect(
    React.useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refresh();
    }, [refresh]),
  );
}
