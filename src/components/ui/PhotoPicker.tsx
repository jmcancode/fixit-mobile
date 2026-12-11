import React from 'react';
import {
  ActionSheetIOS,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {
  Asset,
  launchCamera,
  launchImageLibrary,
} from 'react-native-image-picker';
import {radius, spacing, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import type {LocalPhoto} from '@/services/uploads';
import {Text} from './Text';

interface PhotoPickerProps {
  photos: LocalPhoto[];
  onChange: (photos: LocalPhoto[]) => void;
  max?: number;
  label?: string;
}

// Resized on device so uploads are quick on a phone connection. JPEG output
// also converts iPhone HEIC photos.
const PICK = {
  mediaType: 'photo' as const,
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 0.8 as const,
  includeBase64: false,
};

const toLocal = (a: Asset): LocalPhoto | null =>
  a.uri ? {uri: a.uri, type: a.type} : null;

export function PhotoPicker({
  photos,
  onChange,
  max = 6,
  label = 'Add photo',
}: PhotoPickerProps) {
  const c = useColors();
  const room = max - photos.length;

  const add = async (source: 'camera' | 'library') => {
    const res =
      source === 'camera'
        ? await launchCamera({...PICK, saveToPhotos: false})
        : await launchImageLibrary({...PICK, selectionLimit: room});
    if (res.didCancel) return;
    if (res.errorCode) {
      Alert.alert(
        'Photos unavailable',
        res.errorCode === 'camera_unavailable'
          ? 'This device has no camera. Choose from your library instead.'
          : 'Allow photo access in Settings to attach pictures.',
      );
      return;
    }
    const picked = (res.assets ?? [])
      .map(toLocal)
      .filter(Boolean) as LocalPhoto[];
    onChange([...photos, ...picked].slice(0, max));
  };

  const choose = () => {
    haptic('selection');
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Take photo', 'Choose from library', 'Cancel'],
          cancelButtonIndex: 2,
        },
        (i) => {
          if (i === 0) void add('camera');
          if (i === 1) void add('library');
        },
      );
    } else {
      Alert.alert(label, undefined, [
        {text: 'Take photo', onPress: () => void add('camera')},
        {text: 'Choose from library', onPress: () => void add('library')},
        {text: 'Cancel', style: 'cancel'},
      ]);
    }
  };

  return (
    <View style={styles.grid}>
      {photos.map((p, i) => (
        <View key={p.uri} style={styles.tile}>
          <Image
            source={{uri: p.uri}}
            style={styles.image}
            accessibilityIgnoresInvertColors
          />
          <Pressable
            accessibilityRole='button'
            accessibilityLabel={`Remove photo ${i + 1}`}
            hitSlop={8}
            onPress={() => onChange(photos.filter((_, j) => j !== i))}
            style={[styles.remove, {backgroundColor: c.ink}]}>
            <Icon name='close' size={14} color={c.onInk} />
          </Pressable>
        </View>
      ))}
      {room > 0 ? (
        <Pressable
          accessibilityRole='button'
          accessibilityLabel={label}
          onPress={choose}
          style={[
            styles.tile,
            styles.add,
            {borderColor: c.borderStrong, backgroundColor: c.surfaceAlt},
          ]}>
          <Icon name='camera-outline' size={24} color={c.brandInk} />
          <Text variant='caption' color={c.brandInk}>
            {label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const TILE = 96;

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  image: {width: '100%', height: '100%'},
  add: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  remove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
