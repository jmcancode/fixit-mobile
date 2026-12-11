/**
 * Typed, defaulted access to environment values loaded by react-native-dotenv.
 * Import from here (not directly from '@env') so we get fallbacks + one source.
 */
import {Platform} from 'react-native';
import {API_BASE_URL, GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID} from '@env';

// The Android emulator reaches the Mac's localhost at 10.0.2.2.
const LOCAL_API =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

// Google sign-in client IDs from the xtm-construction Firebase project
// (google-services.json "client_type 3", GoogleService-Info.plist CLIENT_ID).
// They identify the app to Google and aren't secret; .env can override them.
const XTM_GOOGLE_WEB =
  '399597455053-0oqjq2rsq4kg07the8iohjvk6vi5vaf4.apps.googleusercontent.com';
const XTM_GOOGLE_IOS =
  '399597455053-r64t4dt0espedd0io0ptej5clllespc3.apps.googleusercontent.com';

export const Env = {
  apiBaseUrl: API_BASE_URL || LOCAL_API,
  googleWebClientId: GOOGLE_WEB_CLIENT_ID || XTM_GOOGLE_WEB,
  googleIosClientId: GOOGLE_IOS_CLIENT_ID || XTM_GOOGLE_IOS,
} as const;

export type EnvConfig = typeof Env;
