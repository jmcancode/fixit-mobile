import React from 'react';
import {
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {Edge, SafeAreaView} from 'react-native-safe-area-context';
import {spacing, useColors} from '@/theme';

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
  background?: string;
  refreshControl?: ScrollViewProps['refreshControl'];
}

/** Consistent safe-area screen wrapper. Pass `scroll` for scrollable content. */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top'],
  style,
  contentContainerStyle,
  background,
  refreshControl,
}: ScreenProps) {
  const c = useColors();
  const pad = padded ? styles.padded : undefined;
  return (
    <SafeAreaView
      edges={edges}
      style={[styles.flex, {backgroundColor: background ?? c.bg}, style]}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            pad,
            contentContainerStyle,
          ]}
          keyboardShouldPersistTaps='handled'
          showsVerticalScrollIndicator={false}
          // The SafeAreaView already clears the status bar when it owns the top
          // edge; stop iOS adding the inset a second time.
          contentInsetAdjustmentBehavior={
            edges.includes('top') ? 'never' : 'automatic'
          }
          refreshControl={refreshControl}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, pad]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  padded: {paddingHorizontal: spacing.lg},
  scrollContent: {paddingBottom: spacing.xxxl, flexGrow: 1},
});
