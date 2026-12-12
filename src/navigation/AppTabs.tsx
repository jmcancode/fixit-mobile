import React from 'react';
import {Platform} from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import type {ParamListBase} from '@react-navigation/native';
import Icon from '@react-native-vector-icons/ionicons';
import {useColors} from '@/theme';
import {useLayout} from '@/lib/layout';
import {tabBar} from './navTheme';
import {AppTabBar} from './AppTabBar';
import {createNativeTabNavigator} from './nativeTabs';
import {TabBarScrollProvider} from './tabBarScroll';

/**
 * The tabs for every mode (customer, crew, admin).
 *
 * - iOS: the native tab bar (UITabBarController, see nativeTabs.tsx). On an
 *   iPhone it's the system bar at the bottom. On iPhone Duo iOS puts it in
 *   the status column on the right, beside the clock, open or closed.
 * - Android: AppTabBar, the flat bar, and the rail on a wide window.
 *
 * Flip USE_NATIVE_TABS to put iOS back on the JS capsule (AppTabBar).
 * Folding or unfolding the Duo never swaps navigators, so every screen and
 * whatever was typed in it stays put.
 */
export const USE_NATIVE_TABS = true;

export interface TabSpec<P extends ParamListBase> {
  name: keyof P & string;
  component: React.ComponentType<any>;
  /** The label. Defaults to the route name. */
  title?: string;
  /** Ionicons, [selected, at rest]: Android and the JS bar. */
  icon: [string, string];
  /** SF Symbols, [selected, at rest]: the iOS tab bar. */
  symbol: [string, string];
}

const JsTab = createBottomTabNavigator();
const NativeTab = createNativeTabNavigator();

const renderTabBar = (props: BottomTabBarProps) => <AppTabBar {...props} />;

/** Ionicons tab icon for the JS bar, outline at rest, filled when selected. */
const ionicon =
  ([on, off]: [string, string]) =>
  ({focused, color, size}: {focused: boolean; color: string; size: number}) =>
    <Icon name={(focused ? on : off) as never} size={size} color={color} />;

/** SF Symbol for the native bar, outline at rest, filled when selected. */
const sfSymbol =
  ([on, off]: [string, string]) =>
  ({focused}: {focused: boolean}) => ({
    type: 'sfSymbol' as const,
    name: focused ? on : off,
  });

export function AppTabs<P extends ParamListBase>({
  tabs,
}: {
  tabs: readonly TabSpec<P>[];
}) {
  const native = USE_NATIVE_TABS && Platform.OS === 'ios';
  return (
    <TabBarScrollProvider native={native}>
      {native ? <NativeTabs tabs={tabs} /> : <JsTabs tabs={tabs} />}
    </TabBarScrollProvider>
  );
}

function NativeTabs<P extends ParamListBase>({
  tabs,
}: {
  tabs: readonly TabSpec<P>[];
}) {
  const c = useColors();
  return (
    <NativeTab.Navigator tintColor={c.brandInk} backgroundColor={c.bg}>
      {tabs.map((t) => (
        <NativeTab.Screen
          key={t.name}
          name={t.name}
          component={t.component}
          options={{
            ...(t.title ? {title: t.title} : null),
            tabBarIcon: sfSymbol(t.symbol),
          }}
        />
      ))}
    </NativeTab.Navigator>
  );
}

function JsTabs<P extends ParamListBase>({
  tabs,
}: {
  tabs: readonly TabSpec<P>[];
}) {
  const c = useColors();
  const {wide} = useLayout();
  return (
    <JsTab.Navigator tabBar={renderTabBar} screenOptions={tabBar(c, wide)}>
      {tabs.map((t) => (
        <JsTab.Screen
          key={t.name}
          name={t.name}
          component={t.component}
          options={{
            ...(t.title ? {title: t.title} : null),
            tabBarIcon: ionicon(t.icon),
          }}
        />
      ))}
    </JsTab.Navigator>
  );
}
