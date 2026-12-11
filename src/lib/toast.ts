import Toast from 'react-native-toast-message';
import {haptic} from '@/lib/haptics';

export function toastSuccess(title: string, message?: string) {
  haptic('notificationSuccess');
  Toast.show({type: 'success', text1: title, text2: message});
}

export function toastError(title: string, message?: string) {
  haptic('notificationError');
  Toast.show({type: 'error', text1: title, text2: message});
}

export function toastInfo(title: string, message?: string) {
  Toast.show({type: 'info', text1: title, text2: message});
}

/** A push that arrived while the app is open. Tapping it opens the ticket. */
export function toastPush(
  title: string,
  message?: string,
  onPress?: () => void,
) {
  haptic('impactLight');
  Toast.show({
    type: 'push',
    text1: title,
    text2: message,
    visibilityTime: 6000,
    // Only a toast that goes somewhere shows the chevron (toastConfig).
    props: {tappable: Boolean(onPress)},
    onPress: onPress
      ? () => {
          Toast.hide();
          onPress();
        }
      : undefined,
  });
}
