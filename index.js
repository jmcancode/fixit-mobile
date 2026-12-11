/**
 * @format
 */
// Gesture handler must be the very first import.
import 'react-native-gesture-handler';

import {AppRegistry} from 'react-native';
import messaging from '@react-native-firebase/messaging';
import App from './App';
import {name as appName} from './app.json';

// Background / quit-state FCM handler. Must be registered outside the React
// tree, before the app component. Notification messages are shown by the OS;
// nothing else to do here yet.
messaging().setBackgroundMessageHandler(async () => {});

AppRegistry.registerComponent(appName, () => App);
