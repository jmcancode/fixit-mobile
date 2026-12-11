import {
  DarkTheme,
  DefaultTheme,
  Theme as NavTheme,
} from '@react-navigation/native';
import type {Colors} from '@/theme';

export function navThemeFor(c: Colors, dark: boolean): NavTheme {
  const base = dark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.brandInk,
      background: c.bg,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.brand,
    },
  };
}

/** Shared stack header look: plain, no shadow, brand back arrow. */
export const stackHeader = (c: Colors) => ({
  headerShadowVisible: false,
  headerTintColor: c.brandInk,
  headerTitleStyle: {color: c.text},
  headerStyle: {backgroundColor: c.bg},
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: {backgroundColor: c.bg},
});

/**
 * Shared tab options. The bar itself is AppTabBar (pass it as `tabBar`):
 * a floating capsule on iPhone, the flat bar on Android, both shrinking while
 * you scroll down.
 *
 * On a wide window (the open iPhone Duo, an iPad) the tabs become a narrow
 * rail down the left side, labels under the icons, the way UIKit lays tab
 * bars out vertically on the Duo's inner display. A full sidebar would take
 * 360 pt of the Duo's 669, so it stays a rail. It is the same navigator
 * either way, so folding or unfolding keeps every screen and whatever was
 * typed in it.
 */
export const tabBar = (c: Colors, wide: boolean) => ({
  headerShown: false,
  // Switching tabs slides the new screen in a few points and fades it.
  animation: 'shift' as const,
  tabBarActiveTintColor: c.brandInk,
  tabBarInactiveTintColor: c.textMuted,
  tabBarPosition: wide ? ('left' as const) : ('bottom' as const),
  tabBarVariant: wide ? ('material' as const) : ('uikit' as const),
  tabBarLabelPosition: wide ? ('below-icon' as const) : undefined,
  // Only the rail reads this; the bottom bar draws its own surface.
  tabBarStyle: {backgroundColor: c.surface},
});
