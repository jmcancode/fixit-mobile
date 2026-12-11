import {useEffect, useState} from 'react';
import {AccessibilityInfo} from 'react-native';

/**
 * True when the person has asked the system to reduce motion (iOS Reduce
 * Motion, Android "Remove animations"). Pulses, the splash drawing and the
 * tab bar's shrink then switch instantly instead of moving.
 */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => live && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduce,
    );
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return reduce;
}
