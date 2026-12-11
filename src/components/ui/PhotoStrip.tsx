import React from 'react';
import {Image, ScrollView, StyleSheet} from 'react-native';
import {radius, spacing} from '@/theme';
import type {Photo} from '@/types/models';

/** Read-only row of server photos (signed URLs). */
export function PhotoStrip({
  photos,
  size = 112,
}: {
  photos?: Photo[];
  size?: number;
}) {
  if (!photos?.length) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {photos.map((p) => (
        <Image
          key={p.path}
          source={{uri: p.url}}
          style={[styles.image, {width: size, height: size}]}
          accessibilityIgnoresInvertColors
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {gap: spacing.sm},
  image: {borderRadius: radius.md},
});
