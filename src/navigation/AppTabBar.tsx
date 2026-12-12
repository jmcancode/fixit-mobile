import React, {useContext, useEffect, useRef, useState} from 'react';
import {
  Animated,
  Keyboard,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {CommonActions} from '@react-navigation/native';
import {
  BottomTabBar,
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {useColors, useIsDark, typography} from '@/theme';
import {useLayout} from '@/lib/layout';
import {haptic} from '@/lib/haptics';
import {BAR, barInset, iosBarGap, useTabBarState} from './tabBarScroll';

/**
 * The JS tab bar. iOS uses the native tab bar instead (AppTabs,
 * nativeTabs.tsx); this one draws Android, and iOS only when USE_NATIVE_TABS
 * is off.
 *
 * - Android: the flat bar, edge to edge. It shrinks while you scroll down:
 *   labels fold away and the bar gets shorter.
 * - iPhone fallback: a floating capsule with a bubble behind the current
 *   tab. It shrinks to icons while you scroll down.
 * - Wide windows (unfolded foldables, tablets): the rail down the left side
 *   from React Navigation. It doesn't shrink.
 *
 * It's always the same navigator, so folding keeps every screen.
 */
export function AppTabBar(props: BottomTabBarProps) {
  const {wide} = useLayout();
  if (wide) return <BottomTabBar {...props} />;
  return Platform.OS === 'ios' ? (
    <BubbleBar {...props} />
  ) : (
    <FlatBar {...props} />
  );
}

/* ------------------------------------------------------------------------ */

type Item = {
  key: string;
  label: string;
  a11y: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  icon: (color: string) => React.ReactNode;
  testID?: string;
};

/** Turns navigator state into tappable items, with the standard tab events. */
function useItems({state, descriptors, navigation}: BottomTabBarProps) {
  const bar = useTabBarState();
  return state.routes.map((route, index): Item => {
    const {options} = descriptors[route.key];
    const focused = state.index === index;
    const label =
      typeof options.tabBarLabel === 'string'
        ? options.tabBarLabel
        : options.title ?? route.name;
    return {
      key: route.key,
      label,
      a11y: options.tabBarAccessibilityLabel ?? label,
      focused,
      testID: options.tabBarButtonTestID,
      icon: (color) => options.tabBarIcon?.({focused, color, size: 24}) ?? null,
      onPress: () => {
        // Any tap brings a shrunk bar back to full size.
        bar?.setShrunk(false);
        const event = navigation.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (!focused && !event.defaultPrevented) {
          haptic('selection');
          navigation.dispatch({
            ...CommonActions.navigate(route),
            target: state.key,
          });
        }
      },
      onLongPress: () =>
        navigation.emit({type: 'tabLongPress', target: route.key}),
    };
  });
}

/** Tells React Navigation how much room the bar takes (useBottomTabBarHeight). */
function useReportHeight(height: number) {
  const report = useContext(BottomTabBarHeightCallbackContext);
  useEffect(() => {
    report?.(height);
  }, [report, height]);
}

/**
 * Android resizes the window for the keyboard, which would lift a bottom bar
 * onto the keyboard. Like tabBarHideOnKeyboard, the bar steps aside.
 */
function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

/** Expands the bar whenever the selected tab changes. */
function useExpandOnTabChange(index: number) {
  const bar = useTabBarState();
  useEffect(() => {
    bar?.setShrunk(false);
  }, [bar, index]);
}

/* ------------------------------------------------------------------------ */
/* iOS: floating capsule with a sliding bubble.                              */
/* ------------------------------------------------------------------------ */

function BubbleBar(props: BottomTabBarProps) {
  const c = useColors();
  const dark = useIsDark();
  const bar = useTabBarState();
  const items = useItems(props);
  const {index} = props.state;
  const n = items.length;
  const gap = iosBarGap(props.insets.bottom);
  // The bar spans the window; measure it too, in case a parent is narrower.
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const width = measured || window.width;
  // Fallback for a bar rendered outside TabBarScrollProvider: never shrinks.
  const still = useRef(new Animated.Value(0)).current;
  const progress = bar?.progress ?? still;
  const slot = useRef(new Animated.Value(index)).current;

  useReportHeight(barInset(props.insets.bottom));
  useExpandOnTabChange(index);

  useEffect(() => {
    Animated.spring(slot, {
      toValue: index,
      damping: 20,
      stiffness: 260,
      mass: 0.8,
      useNativeDriver: false,
    }).start();
  }, [slot, index]);

  // Shrunk, the capsule narrows to roughly the icons and sits centred.
  const full = Math.max(width - BAR.ios.side * 2, 0);
  const narrow = Math.min(full, Math.max(n * 64, full * 0.68));
  const capsuleW = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [full, narrow],
  });
  const height = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [BAR.ios.full, BAR.ios.shrunk],
  });
  // Tabs share the capsule's width inside its 4 pt padding; the bubble is
  // one tab wide and slides to the selected one.
  const inner = 4;
  const tabW = Animated.divide(Animated.subtract(capsuleW, inner * 2), n);
  const bubbleX = Animated.add(Animated.multiply(slot, tabW), inner);

  return (
    <View
      pointerEvents='box-none'
      onLayout={(e: LayoutChangeEvent) =>
        setMeasured(e.nativeEvent.layout.width)
      }
      style={[styles.iosRoot, {paddingBottom: gap}]}>
      <Animated.View
        accessibilityRole='tablist'
        style={[
          styles.capsule,
          {
            width: capsuleW,
            height,
            backgroundColor: dark
              ? 'rgba(28,32,38,0.96)'
              : 'rgba(255,255,255,0.96)',
            borderColor: dark ? c.borderStrong : c.border,
          },
          !dark && styles.capsuleShadow,
        ]}>
        <Animated.View
          pointerEvents='none'
          style={[
            styles.bubble,
            {
              width: tabW,
              backgroundColor: c.brandSoft,
              transform: [{translateX: bubbleX}],
            },
          ]}
        />
        {items.map((it) => (
          <Tab
            key={it.key}
            item={it}
            progress={progress}
            active={c.brandInk}
            inactive={c.textMuted}
          />
        ))}
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------------ */
/* Android: the flat bar, edge to edge.                                      */
/* ------------------------------------------------------------------------ */

function FlatBar(props: BottomTabBarProps) {
  const c = useColors();
  const bar = useTabBarState();
  const items = useItems(props);
  const bottom = props.insets.bottom;
  const still = useRef(new Animated.Value(0)).current;
  const progress = bar?.progress ?? still;

  useReportHeight(barInset(bottom));
  useExpandOnTabChange(props.state.index);
  const keyboard = useKeyboardShown();

  const height = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [BAR.android.full + bottom, BAR.android.shrunk + bottom],
  });

  if (keyboard) return null;
  return (
    <Animated.View
      accessibilityRole='tablist'
      style={[
        styles.flat,
        {
          height,
          paddingBottom: bottom,
          backgroundColor: c.surface,
          borderTopColor: c.border,
        },
      ]}>
      {items.map((it) => (
        <Tab
          key={it.key}
          item={it}
          progress={progress}
          active={c.brandInk}
          inactive={c.textMuted}
        />
      ))}
    </Animated.View>
  );
}

/* ------------------------------------------------------------------------ */

function Tab({
  item,
  progress,
  active,
  inactive,
}: {
  item: Item;
  progress: Animated.Value;
  active: string;
  inactive: string;
}) {
  const color = item.focused ? active : inactive;
  // Labels fold away as the bar shrinks; the icon stays put in the middle.
  const labelH = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [15, 0],
  });
  const labelOpacity = progress.interpolate({
    inputRange: [0, 0.5],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  return (
    <Pressable
      accessibilityRole='tab'
      accessibilityState={{selected: item.focused}}
      accessibilityLabel={item.a11y}
      testID={item.testID}
      onPress={item.onPress}
      onLongPress={item.onLongPress}
      style={({pressed}) => [styles.tab, pressed && styles.pressed]}>
      {item.icon(color)}
      <Animated.View style={[styles.labelBox, {height: labelH}]}>
        <Animated.Text
          numberOfLines={1}
          allowFontScaling={false}
          style={[styles.label, {color, opacity: labelOpacity}]}>
          {item.label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iosRoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
  },
  capsuleShadow: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.12,
    shadowRadius: 20,
  },
  bubble: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: 999,
  },
  flat: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {opacity: 0.6},
  labelBox: {overflow: 'hidden', marginTop: 2, justifyContent: 'flex-end'},
  label: {...typography.caption, fontSize: 10, lineHeight: 13},
});
