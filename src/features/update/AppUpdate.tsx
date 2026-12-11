import React from 'react';
import {Linking, Modal, Pressable, StyleSheet, View} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {readable} from '@/lib/layout';
import {haptic} from '@/lib/haptics';
import {Button, Text} from '@/components/ui';
import {BrandLockup} from '@/components/brand/XtmLogo';
import {useAppUpdate} from '@/hooks/useAppUpdate';
import type {StoreWords} from '@/lib/appVersion';

const openStore = (url: string | null) => {
  if (!url) return;
  haptic('impactLight');
  void Linking.openURL(url);
};

/**
 * Below the minimum version: the app stops here. One action, the store.
 * Rendered over everything, so nothing older keeps talking to the server.
 */
export function UpdateRequiredScreen({
  installed,
  store,
  url,
}: {
  installed: string;
  store: StoreWords;
  url: string | null;
}) {
  const c = useColors();
  return (
    <SafeAreaView
      style={[StyleSheet.absoluteFill, {backgroundColor: c.ink}]}
      accessibilityViewIsModal
      testID='update-required'>
      <View style={[styles.body, readable]}>
        <BrandLockup />
        <View style={styles.copy}>
          <View style={styles.badge}>
            <Icon name='arrow-up-circle-outline' size={30} color={c.onInk} />
          </View>
          <Text variant='display' color={c.onInk} accessibilityRole='header'>
            Time to update
          </Text>
          <Text color={c.onInkMuted}>
            This version of the app is no longer supported. Update from{' '}
            {store.the} to keep requesting fixes and following your visits.
          </Text>
          <Text variant='caption' color={c.onInkMuted}>
            You have version {installed}
          </Text>
        </View>
        {url ? (
          <Button
            label={`Update ${store.at}`}
            icon='open-outline'
            onPress={() => openStore(url)}
          />
        ) : (
          <Text color={c.onInkMuted} center>
            Open {store.the} on this device and update the app.
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

/**
 * A newer version is in the store: a short sheet, once per version. "Not now"
 * and tapping outside both close it until the next release.
 */
export function UpdateAvailableSheet({
  latest,
  store,
  url,
  onClose,
}: {
  latest: string;
  store: StoreWords;
  url: string;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      animationType='fade'
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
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
              paddingBottom: spacing.xl + insets.bottom,
            },
          ]}
          accessibilityViewIsModal
          testID='update-available'>
          <View style={styles.sheetHead}>
            <View style={[styles.sheetIcon, {backgroundColor: c.brandSoft}]}>
              <Icon name='sparkles-outline' size={22} color={c.brandInk} />
            </View>
            <View style={styles.flex}>
              <Text variant='h3' accessibilityRole='header'>
                Update available
              </Text>
              <Text muted>
                Version {latest} is out {store.at} with the latest fixes.
              </Text>
            </View>
          </View>
          <View style={styles.sheetActions}>
            <Button
              label='Update'
              onPress={() => {
                onClose();
                openStore(url);
              }}
            />
            <Button label='Not now' variant='ghost' onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Mount once, after splash and onboarding. Shows nothing when current. */
export function AppUpdateGate() {
  const {status, installed, latest, url, store, dismiss} = useAppUpdate();
  if (status === 'required') {
    return (
      <UpdateRequiredScreen installed={installed} store={store} url={url} />
    );
  }
  if (status === 'available' && latest && url) {
    return (
      <UpdateAvailableSheet
        latest={latest}
        store={store}
        url={url}
        onClose={dismiss}
      />
    );
  }
  return null;
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  body: {flex: 1, padding: spacing.xl, justifyContent: 'space-between'},
  copy: {gap: spacing.lg},
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(95,132,189,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetWrap: {flex: 1, justifyContent: 'flex-end'},
  scrim: {backgroundColor: 'rgba(8,10,13,0.5)'},
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  sheetHead: {flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start'},
  sheetIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetActions: {gap: spacing.sm},
});
