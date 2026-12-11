import {createNavigationContainerRef} from '@react-navigation/native';

/**
 * The app's NavigationContainer, for navigating from outside a screen (a tapped
 * push). Untyped on purpose: the mounted navigator changes with the mode
 * (customer, crew, admin), so routes are checked at runtime before use.
 */
export const navigationRef =
  createNavigationContainerRef<Record<string, object | undefined>>();
