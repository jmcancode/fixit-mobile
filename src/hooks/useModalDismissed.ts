import {useEffect, useRef} from 'react';
import {Platform} from 'react-native';

/**
 * Calls `onDismissed` once a <Modal> has finished closing, so the next sheet
 * (another modal, Stripe's PaymentSheet) can open without iOS refusing to
 * present over one that's still animating away.
 *
 * iOS reports it through Modal's onDismiss; spread the returned props on the
 * Modal. Android has no such event, so it waits out the close animation.
 */
export function useModalDismissed(
  visible: boolean,
  onDismissed?: () => void,
): {onDismiss?: () => void} {
  const shown = useRef(false);
  const latest = useRef(onDismissed);
  latest.current = onDismissed;

  useEffect(() => {
    if (visible) {
      shown.current = true;
      return;
    }
    if (!shown.current) return;
    shown.current = false;
    if (Platform.OS === 'ios') return;
    const t = setTimeout(() => latest.current?.(), 300);
    return () => clearTimeout(t);
  }, [visible]);

  return Platform.OS === 'ios' ? {onDismiss: () => latest.current?.()} : {};
}
