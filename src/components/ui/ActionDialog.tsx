import React, {useContext} from 'react';
import {Modal, Pressable, StyleSheet, View} from 'react-native';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {readable} from '@/lib/layout';
import {useModalDismissed} from '@/hooks/useModalDismissed';
import {Button} from './Button';
import {Text} from './Text';

interface ActionDialogProps {
  visible: boolean;
  /** 'danger' for something that went wrong, 'brand' for a step to take. */
  tone?: 'danger' | 'brand';
  icon: string;
  title: string;
  message?: string;
  /** The one way forward. */
  actionLabel: string;
  onAction: () => void;
  /** Closes without acting: the scrim, Android's back button and "Not now". */
  onClose: () => void;
  closeLabel?: string;
  /** After the close animation, for opening the next sheet. */
  onDismissed?: () => void;
}

/**
 * A problem that needs the person, with the way to fix it. Unlike a toast it
 * stays until they act or close it, so the message is never missed and the
 * fix is one tap away. Same sheet as the app's update prompt.
 */
export function ActionDialog({
  visible,
  tone = 'brand',
  icon,
  title,
  message,
  actionLabel,
  onAction,
  onClose,
  closeLabel = 'Not now',
  onDismissed,
}: ActionDialogProps) {
  const c = useColors();
  // The context, not useSafeAreaInsets: this stays mounted while hidden, and
  // a tree without a SafeAreaProvider (a test) shouldn't throw for it.
  const bottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const dismissed = useModalDismissed(visible, onDismissed);
  const tint = tone === 'danger' ? c.dangerBg : c.brandSoft;
  const ink = tone === 'danger' ? c.danger : c.brandInk;
  return (
    <Modal
      visible={visible}
      transparent
      animationType='fade'
      statusBarTranslucent
      onRequestClose={onClose}
      {...dismissed}>
      <View style={styles.wrap}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrim]}
          onPress={onClose}
          accessibilityRole='button'
          accessibilityLabel='Close'
        />
        <View
          style={[
            styles.sheet,
            readable,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              paddingBottom: spacing.xl + bottom,
            },
          ]}
          accessibilityViewIsModal>
          <View style={styles.head}>
            <View style={[styles.icon, {backgroundColor: tint}]}>
              <Icon name={icon as never} size={22} color={ink} />
            </View>
            <View style={styles.flex}>
              <Text variant='h3' accessibilityRole='header'>
                {title}
              </Text>
              {message ? <Text muted>{message}</Text> : null}
            </View>
          </View>
          <View style={styles.actions}>
            <Button
              label={actionLabel}
              variant='cta'
              size='lg'
              onPress={onAction}
            />
            <Button label={closeLabel} variant='ghost' onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, gap: spacing.xs},
  wrap: {flex: 1, justifyContent: 'flex-end'},
  scrim: {backgroundColor: 'rgba(8,10,13,0.5)'},
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  head: {flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start'},
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {gap: spacing.sm},
});
