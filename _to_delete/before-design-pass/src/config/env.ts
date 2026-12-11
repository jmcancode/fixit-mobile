/**
 * Typed, defaulted access to environment values loaded by react-native-dotenv.
 * Import from here (not directly from '@env') so we get fallbacks + one source.
 */
import {Platform} from 'react-native';
import {API_BASE_URL} from '@env';

// The Android emulator reaches the Mac's localhost at 10.0.2.2.
const LOCAL_API =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const Env = {
  apiBaseUrl: API_BASE_URL || LOCAL_API,
} as const;

export type EnvConfig = typeof Env;
