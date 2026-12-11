import React from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {useColors, useIsDark} from '@/theme';
import {useAuth} from '@/lib/auth';
import {usePushToken} from '@/hooks/usePushToken';
import {Loader} from '@/components/ui';
import {navThemeFor} from './navTheme';
import {AuthNavigator} from './AuthNavigator';
import {CustomerNavigator} from './CustomerNavigator';
import {TechnicianNavigator} from './TechnicianNavigator';
import {AdminNavigator} from './AdminNavigator';

export function RootNavigator() {
  const {initializing, user, activeRole, isGuest} = useAuth();
  const c = useColors();
  const dark = useIsDark();
  usePushToken();

  return (
    <View style={[styles.flex, {backgroundColor: c.bg}]}>
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor={c.bg}
      />
      {initializing ? (
        <Loader />
      ) : (
        <NavigationContainer theme={navThemeFor(c, dark)}>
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
    </View>
  );
}

const styles = StyleSheet.create({flex: {flex: 1}});
