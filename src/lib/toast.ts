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
