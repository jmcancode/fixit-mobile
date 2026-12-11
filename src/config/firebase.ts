/**
 * Central React Native Firebase accessors. The native SDKs are initialized in
 * AppDelegate.swift (iOS) and via google-services.json (Android), both from the
 * shared xtm-construction project, so importing the instances here is enough.
 *
 * The app only uses Firebase for sign-in and push tokens. All data goes through
 * fixit-server, so there is no Firestore or Storage client here.
 */
import auth, {FirebaseAuthTypes} from '@react-native-firebase/auth';
import messaging from '@react-native-firebase/messaging';

export const fbAuth = auth;
export const fbMessaging = messaging;

export type FirebaseUser = FirebaseAuthTypes.User;
