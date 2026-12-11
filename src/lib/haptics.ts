import ReactNativeHapticFeedback, {
  HapticFeedbackTypes,
} from 'react-native-haptic-feedback';

const options = {
  enableVibrateFallback: false,
  ignoreAndroidSystemSettings: false,
};

export type Haptic =
  | 'impactLight'
  | 'impactMedium'
  | 'selection'
  | 'notificationSuccess'
  | 'notificationError';

/** Light physical feedback on taps and results. Never throws. */
export function haptic(type: Haptic = 'impactLight') {
  try {
    ReactNativeHapticFeedback.trigger(type as HapticFeedbackTypes, options);
  } catch {
    // Haptics are a nicety; a device without them is fine.
  }
}
