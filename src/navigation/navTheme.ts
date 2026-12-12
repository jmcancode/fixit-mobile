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
 * Options for the JS tabs (AppTabs on Android, or iOS with USE_NATIVE_TABS
 * off). iOS normally uses the native tab bar, which iOS places itself: at the
 * bottom on an iPhone, in the status column on the right of iPhone Duo.
 *
 * The bar is AppTabBar (pass it as `tabBar`): the flat bar on Android, the
 * capsule on iPhone, both shrinking while you scroll down. On a wide window
 * (an unfolded Android foldable, a tablet) the tabs become a narrow rail down
 * the left side, labels under the icons, Material's navigation rail. It is the
 * same navigator either way, so folding or unfolding keeps every screen and
 * whatever was typed in it.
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
