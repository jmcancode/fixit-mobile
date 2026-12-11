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
