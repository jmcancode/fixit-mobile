import React, {useCallback, useEffect, useState} from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {useColors, useIsDark} from '@/theme';
import {useAuth} from '@/lib/auth';
import {getItem, setItem, StorageKeys} from '@/lib/storage';
import {restoreAppearance} from '@/lib/appearance';
import {usePushToken} from '@/hooks/usePushToken';
import {usePushRouting} from '@/hooks/usePushRouting';
import {useDeviceSync} from '@/hooks/useDeviceSync';
import {SplashOverlay} from '@/components/splash/SplashOverlay';
import {OnboardingScreen} from '@/features/onboarding/OnboardingScreen';
import {AppUpdateGate} from '@/features/update/AppUpdate';
import {navThemeFor} from './navTheme';
import {navigationRef} from './navigationRef';
import {AuthNavigator} from './AuthNavigator';
import {CustomerNavigator} from './CustomerNavigator';
import {TechnicianNavigator} from './TechnicianNavigator';
import {AdminNavigator} from './AdminNavigator';

/**
 * Launch order: native launch screen → animated splash (writes the XTM logo)
 * → onboarding on first launch → the app. The splash stays up until sign-in
 * state, the onboarding flag and the saved appearance are known, so nothing
 * underneath flashes or changes color.
 * The update check sits on top of the app once the splash is gone: a blocking
 * screen below the minimum version, a one-time sheet when a newer one is out.
 */
export function RootNavigator() {
  const {initializing, user, activeRole, isGuest} = useAuth();
  const c = useColors();
  const dark = useIsDark();
  const [splash, setSplash] = useState(true);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [themed, setThemed] = useState(false);
  const [navReady, setNavReady] = useState(false);
  usePushToken();
  usePushRouting(navReady);
  useDeviceSync();

  useEffect(() => {
    void getItem(StorageKeys.onboarded).then((v) => setOnboarded(v === '1'));
    void restoreAppearance().then(() => setThemed(true));
  }, []);

  const finishOnboarding = useCallback(() => {
    void setItem(StorageKeys.onboarded, '1');
    setOnboarded(true);
  }, []);

  const ready = !initializing && onboarded !== null && themed;

  return (
    <View style={[styles.flex, {backgroundColor: c.bg}]}>
      <StatusBar
        barStyle={
          dark || onboarded === false ? 'light-content' : 'dark-content'
        }
        backgroundColor={onboarded === false ? c.ink : c.bg}
      />
      {!ready ? null : !onboarded ? (
        <OnboardingScreen onDone={finishOnboarding} />
      ) : (
        <NavigationContainer
          ref={navigationRef}
          onReady={() => setNavReady(true)}
          theme={navThemeFor(c, dark)}>
          {!user ? (
            // Guests check eligibility and see plans without an account (App
            // Review 5.1.1(v)). Requests and Account ask them to sign in.
            isGuest ? (
              <CustomerNavigator />
            ) : (
              <AuthNavigator />
            )
          ) : activeRole === 'admin' ? (
            <AdminNavigator />
          ) : activeRole === 'technician' ? (
            <TechnicianNavigator />
          ) : (
            <CustomerNavigator />
          )}
        </NavigationContainer>
      )}
      {!splash && onboarded ? <AppUpdateGate /> : null}
      {splash ? (
        <SplashOverlay ready={ready} onDone={() => setSplash(false)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({flex: {flex: 1}});
