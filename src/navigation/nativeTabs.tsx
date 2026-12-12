import * as React from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type ColorValue,
  type NativeSyntheticEvent,
} from 'react-native';
import {
  CommonActions,
  createNavigatorFactory,
  TabRouter,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type NavigationProp,
  type NavigatorTypeBagBase,
  type ParamListBase,
  type StaticConfig,
  type TabActionHelpers,
  type TabNavigationState,
  type TabRouterOptions,
  type TypedNavigator,
} from '@react-navigation/native';
import {
  BottomTabs,
  BottomTabsScreen,
  type PlatformIconIOS,
} from 'react-native-screens';

/**
 * The real iOS tab bar: UITabBarController, from react-native-screens.
 *
 * It looks and behaves like every other iPhone app's tab bar, and on iPhone
 * Duo iOS itself moves it into the status column beside the clock, on the
 * right side. That column only takes touches for native bars, which is why a
 * bar drawn in JavaScript can't live there. Same approach as TenTen Texas.
 *
 * Why this file and not createNativeBottomTabNavigator from
 * '@react-navigation/bottom-tabs/unstable' like TenTen: that one now needs
 * react-native-screens 4.22+, and 4.19+ needs React Native 0.81+. This app is
 * on 0.80, so it stays on screens 4.18, which already has the native tab bar
 * (BottomTabs). Once the app moves to RN 0.84+ and screens 4.26+, swap this
 * for the React Navigation one: the options below use the same names.
 *
 * screens 4.18 needs a native patch for the Duo, in patches/ (applied by
 * patch-package on npm install). It does two things:
 * 1. Sizes the tab bar controller's view to its host (backported from 4.26).
 *    Without it the tabs stayed the width of the closed display after
 *    unfolding, and the bar sat at the bottom instead of in the status column.
 * 2. On a status-column or wide window, hides the bar and shows it again
 *    400 ms later, whenever the size or safe area changes. UIKit only places
 *    the bar in the column on that second layout pass; TenTen does the same
 *    from JS with tabBarHidden, which 4.18 doesn't have.
 * Delete the patch when upgrading to screens 4.26+, and move this second
 * step to JS the way TenTen does it.
 *
 * Options per screen: title / tabBarLabel, tabBarIcon ({focused}) => icon
 * (SF Symbols), tabBarBadge, lazy.
 */

export type NativeTabOptions = {
  title?: string;
  tabBarLabel?: string;
  /** SF Symbol (or template image) for the tab, at rest and selected. */
  tabBarIcon?: (props: {focused: boolean}) => PlatformIconIOS;
  tabBarBadge?: string | number;
  /** Render the tab only once it's first opened. Default true. */
  lazy?: boolean;
};

export type NativeTabEventMap = {
  /** Fires when the tab is tapped in the bar. iOS has already switched. */
  tabPress: {data: undefined; canPreventDefault: false};
};

export type NativeTabNavigationProp<
  ParamList extends ParamListBase,
  RouteName extends keyof ParamList = keyof ParamList,
  NavigatorID extends string | undefined = undefined,
> = NavigationProp<
  ParamList,
  RouteName,
  NavigatorID,
  TabNavigationState<ParamList>,
  NativeTabOptions,
  NativeTabEventMap
> &
  TabActionHelpers<ParamList>;

type NativeTabConfig = {
  /** The selected tab's icon and label. */
  tintColor?: ColorValue;
  /** Behind each tab while it mounts. */
  backgroundColor?: ColorValue;
};

export type NativeTabNavigatorProps = DefaultNavigatorOptions<
  ParamListBase,
  string | undefined,
  TabNavigationState<ParamListBase>,
  NativeTabOptions,
  NativeTabEventMap,
  NativeTabNavigationProp<ParamListBase>
> &
  TabRouterOptions &
  NativeTabConfig;

const IOS_MAJOR =
  Platform.OS === 'ios' ? parseInt(String(Platform.Version), 10) || 0 : 0;

// The tab bar on every display. Apple's own apps show a sidebar on the open
// Duo, but that needs the UITab API, which react-native-screens doesn't use.
// iOS 18+ only; earlier versions log a warning for anything but automatic.
const CONTROLLER_MODE = IOS_MAJOR >= 18 ? ('tabBar' as const) : undefined;

// Never shrink: on the Duo the bar lives in the status column, beside the
// content, so there is nothing to get out of the way of. iOS 26+ only.
const MINIMIZE = IOS_MAJOR >= 26 ? ('never' as const) : undefined;

// Tapping the tab you're on scrolls it back to the top, as in every iOS app.
const REPEAT_TAP = {repeatedTabSelection: {popToRoot: true, scrollToTop: true}};

function NativeTabNavigator({
  tintColor,
  backgroundColor,
  ...rest
}: NativeTabNavigatorProps) {
  const {state, navigation, descriptors, NavigationContent} =
    useNavigationBuilder<
      TabNavigationState<ParamListBase>,
      TabRouterOptions,
      TabActionHelpers<ParamListBase>,
      NativeTabOptions,
      NativeTabEventMap
    >(TabRouter, rest);

  const focusedKey = state.routes[state.index].key;

  // Tabs opened at least once stay rendered, so switching back keeps their
  // scroll position and anything typed. Add-only, so safe to fill in render.
  const visited = React.useRef(new Set<string>()).current;
  visited.add(focusedKey);

  // iOS switches the tab itself; navigation state follows it here.
  const onNativeFocusChange = React.useCallback(
    (e: NativeSyntheticEvent<{tabKey: string}>) => {
      const route = state.routes.find((r) => r.key === e.nativeEvent.tabKey);
      if (!route) return;
      navigation.emit({type: 'tabPress', target: route.key});
      if (route.key !== state.routes[state.index].key) {
        navigation.dispatch({
          ...CommonActions.navigate(route.name, route.params),
          target: state.key,
        });
      }
    },
    [navigation, state],
  );

  const fill = [styles.fill, {backgroundColor}];

  return (
    <NavigationContent>
      <BottomTabs
        tabBarTintColor={tintColor}
        tabBarControllerMode={CONTROLLER_MODE}
        tabBarMinimizeBehavior={MINIMIZE}
        // iOS owns selection; JS mirrors it (onNativeFocusChange) and can
        // still switch tabs itself through isFocused (push routing).
        experimentalControlNavigationStateInJS={false}
        onNativeFocusChange={onNativeFocusChange}>
        {state.routes.map((route, index) => {
          const {options, render} = descriptors[route.key];
          const show =
            options.lazy === false ||
            visited.has(route.key) ||
            state.preloadedRouteKeys.includes(route.key);
          const icon = options.tabBarIcon;
          return (
            <BottomTabsScreen
              key={route.key}
              tabKey={route.key}
              isFocused={index === state.index}
              title={options.tabBarLabel ?? options.title ?? route.name}
              icon={icon ? {ios: icon({focused: false})} : undefined}
              selectedIcon={icon ? icon({focused: true}) : undefined}
              badgeValue={
                options.tabBarBadge != null
                  ? String(options.tabBarBadge)
                  : undefined
              }
              // Screens pad their own safe areas (Screen.tsx). Left on, iOS
              // would add the status bar a second time to the first
              // ScrollView of every tab. Same call as TenTen (2026-11-08).
              overrideScrollViewContentInsetAdjustmentBehavior={false}
              specialEffects={REPEAT_TAP}>
              <View style={fill}>{show ? render() : null}</View>
            </BottomTabsScreen>
          );
        })}
      </BottomTabs>
    </NavigationContent>
  );
}

export function createNativeTabNavigator<
  const ParamList extends ParamListBase,
  const NavigatorID extends string | undefined = string | undefined,
  const TypeBag extends NavigatorTypeBagBase = {
    ParamList: ParamList;
    NavigatorID: NavigatorID;
    State: TabNavigationState<ParamList>;
    ScreenOptions: NativeTabOptions;
    EventMap: NativeTabEventMap;
    NavigationList: {
      [RouteName in keyof ParamList]: NativeTabNavigationProp<
        ParamList,
        RouteName,
        NavigatorID
      >;
    };
    Navigator: typeof NativeTabNavigator;
  },
  const Config extends StaticConfig<TypeBag> = StaticConfig<TypeBag>,
>(config?: Config): TypedNavigator<TypeBag, Config> {
  return createNavigatorFactory(NativeTabNavigator)(config);
}

const styles = StyleSheet.create({fill: {flex: 1}});
