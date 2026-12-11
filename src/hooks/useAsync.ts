import {useCallback, useEffect, useRef, useState} from 'react';
import {toApiError} from '@/lib/api';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
  revalidate: () => Promise<void>;
  setData: (updater: T | ((prev: T | null) => T)) => void;
}

/**
 * Minimal data hook: runs `fn` on mount and on dependency change, exposes
 * loading/refresh/error and an optimistic `setData`.
 */
export function useAsync<T>(
  fn: () => Promise<T>,
  deps: unknown[] = [],
  options: {enabled?: boolean} = {},
): AsyncState<T> {
  const {enabled = true} = options;
  const [data, setDataState] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (mode: 'load' | 'refresh' | 'silent') => {
    if (mode === 'refresh') setRefreshing(true);
    else if (mode === 'load') setLoading(true);
    if (mode !== 'silent') setError(null);
    try {
      const result = await fnRef.current();
      if (mounted.current) setDataState(result);
    } catch (e) {
      // A silent revalidation that fails keeps showing the (stale) data it
      // already has rather than replacing the screen with an error.
      if (mounted.current && mode !== 'silent') setError(toApiError(e).message);
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (enabled) void run('load');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  const setData = useCallback((updater: T | ((prev: T | null) => T)) => {
    setDataState((prev) =>
      typeof updater === 'function'
        ? (updater as (p: T | null) => T)(prev)
        : updater,
    );
  }, []);

  // Stable identities so consumers can safely use these in effect deps
  // (an unstable refresh in a focus effect caused refetch loops / stuck loaders).
  const reload = useCallback(() => run('load'), [run]);
  // `refresh` drives the pull-to-refresh spinner. ONLY wire it to a real pull
  // gesture: on iOS, flipping RefreshControl's `refreshing` prop to true
  // programmatically (no pull) strands the spinner with the content offset —
  // the "stuck loader above the header". For focus/background updates use
  // `revalidate`, which fetches without touching loading/refreshing state.
  const refresh = useCallback(() => run('refresh'), [run]);
  const revalidate = useCallback(() => run('silent'), [run]);

  return {
    data,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    revalidate,
    setData,
  };
}
