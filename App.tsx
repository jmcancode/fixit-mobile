/**
 * Fix It San Antonio — mobile app entry.
 * Role-switched: customers and crew share one app, routed by the roles map on
 * their user document (served by fixit-server).
 *
 * @format
 */
import React from 'react';
import Toast from 'react-native-toast-message';
import {AppProviders} from '@/providers/AppProviders';
import {RootNavigator} from '@/navigation/RootNavigator';
import {toastConfig} from '@/providers/toastConfig';

function App() {
  return (
    <AppProviders>
      <RootNavigator />
      <Toast config={toastConfig} topOffset={56} />
    </AppProviders>
  );
}

export default App;
