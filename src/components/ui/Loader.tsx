import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {useColors} from '@/theme';

export function Loader({full = true}: {full?: boolean}) {
  const c = useColors();
  return (
    <View
      style={[styles.wrap, full && styles.full]}
      accessibilityLabel='Loading'>
      <ActivityIndicator color={c.brandInk} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {padding: 24, alignItems: 'center', justifyContent: 'center'},
  full: {flex: 1},
});
