import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useLayout} from '@/lib/layout';
import {useReducedMotion} from '@/hooks/useReducedMotion';

/**
 * The tab bar shrinks while you scroll down and comes back when you scroll up
 * or reach the top. Screens inside a tab navigator report their scroll here;
 * the bar (AppTabBar) reads `progress`: 0 is full size, 1 is shrunk.
 *
 * The bar floats over the content, so its height can change without
 * re-laying-out the screen under your finger. Scrolling screens add `inset`
 * at the end of their content so the last item clears the full-size bar.
 */

/** Full and shrunk bar sizes, shared with AppTabBar. */
export const BAR = {
  ios: {full: 62, shrunk: 48, side: 16},
  android: {full: 60, shrunk: 48},
} as const;

/** Space between the floating iOS bar and the bottom edge. */
export function iosBarGap(bottomInset: number): number {
  return Math.max(bottomInset - 12, 12);
}

/** Bottom space a scrolling screen leaves so its end clears the full bar. */
export function barInset(bottomInset: number): number {
  return Platform.OS === 'ios'
    ? BAR.ios.full + iosBarGap(bottomInset) + 12
    : BAR.android.full + bottomInset;
}

interface TabBarScroll {
  progress: Animated.Value;
  setShrunk: (shrunk: boolean) => void;
  inset: number;
}

const Ctx = createContext<TabBarScroll | null>(null);

/** Wrap a Tab.Navigator so its screens and its bar share one scroll state. */
export function TabBarScrollProvider({children}: {children: React.ReactNode}) {
  const progress = useRef(new Animated.Value(0)).current;
  const shrunk = useRef(false);
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const {wide} = useLayout();

  const setShrunk = useCallback(
    (next: boolean) => {
      if (shrunk.current === next) return;
      shrunk.current = next;
      if (reduce) {
        progress.setValue(next ? 1 : 0);
        return;
      }
      Animated.spring(progress, {
        toValue: next ? 1 : 0,
        damping: 22,
        stiffness: 240,
        mass: 0.9,
        // Height and width change, which the native driver can't animate.
        useNativeDriver: false,
      }).start();
    },
    [progress, reduce],
  );

  // On a wide window the tabs are a rail on the left: nothing to clear or
  // shrink at the bottom.
  const inset = wide ? 0 : barInset(insets.bottom);
  const value = useMemo(
    () => ({progress, setShrunk, inset}),
    [progress, setShrunk, inset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTabBarState(): TabBarScroll | null {
  return useContext(Ctx);
}

type ScrollHandler = (e: NativeSyntheticEvent<NativeScrollEvent>) => void;

/**
 * For a ScrollView or FlatList inside a tab: spread `scrollProps` on it and
 * add `inset` to the bottom of its content. Outside a tab navigator (a pushed
 * stack screen) both are inert.
 */
export function useTabBarScroll(): {
  inset: number;
  scrollProps: {onScroll?: ScrollHandler; scrollEventThrottle?: number};
} {
  const ctx = useContext(Ctx);
  const last = useRef(0);

  const onScroll = useCallback<ScrollHandler>(
    (e) => {
      if (!ctx) return;
      const {contentOffset, contentSize, layoutMeasurement} = e.nativeEvent;
      const y = contentOffset.y;
      const dy = y - last.current;
      last.current = y;
      if (y <= 8) {
        ctx.setShrunk(false);
        return;
      }
      // Ignore the bounce past the end, which would read as scrolling up.
      if (y >= contentSize.height - layoutMeasurement.height - 2) return;
      if (dy > 3) ctx.setShrunk(true);
      else if (dy < -3) ctx.setShrunk(false);
    },
    [ctx],
  );

  return useMemo(
    () =>
      ctx
        ? {inset: ctx.inset, scrollProps: {onScroll, scrollEventThrottle: 16}}
        : {inset: 0, scrollProps: {}},
    [ctx, onScroll],
  );
}
