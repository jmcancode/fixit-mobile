import React, {useEffect} from 'react';
import {StyleSheet} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AuthProvider} from '@/lib/auth';
import {listenForStripeRedirects} from '@/lib/membership';
import {ContentProvider} from './ContentProvider';

export function AppProviders({children}: {children: React.ReactNode}) {
  useEffect(() => listenForStripeRedirects(), []);
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ContentProvider>
          <AuthProvider>{children}</AuthProvider>
        </ContentProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({flex: {flex: 1}});
