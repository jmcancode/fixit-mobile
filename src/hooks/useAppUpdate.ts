import {useCallback, useEffect, useMemo, useState} from 'react';
import {useContent} from '@/providers/ContentProvider';
import {getItem, setItem, StorageKeys} from '@/lib/storage';
import {
  installedVersion,
  latestVersion,
  storeUrl,
  storeWords,
  updateStatus,
} from '@/lib/appVersion';

/**
 * Where this install stands against the versions in content. Re-evaluates
 * whenever content refreshes (launch and each return to the foreground), so a
 * new minimum reaches people without a restart.
 */
export function useAppUpdate() {
  const {config} = useContent();
  const [dismissed, setDismissed] = useState<string | null | undefined>(
    undefined,
  );

  useEffect(() => {
    void getItem(StorageKeys.updateDismissed).then(setDismissed);
  }, []);

  const installed = installedVersion();
  const latest = latestVersion(config);
  const url = storeUrl(config);

  const status = useMemo(() => {
    const s = updateStatus({
      installed,
      min: config.minAppVersion,
      latest,
      dismissed,
    });
    // "Available" needs a link to act on and the saved dismissal loaded first.
    if (s === 'available' && (!url || dismissed === undefined)) {
      return 'current';
    }
    return s;
  }, [installed, config.minAppVersion, latest, dismissed, url]);

  const dismiss = useCallback(() => {
    if (!latest) return;
    setDismissed(latest);
    void setItem(StorageKeys.updateDismissed, latest);
  }, [latest]);

  return {status, installed, latest, url, store: storeWords(), dismiss};
}
