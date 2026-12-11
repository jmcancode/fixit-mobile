import React, {useMemo} from 'react';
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
import {readable} from '@/lib/layout';
import {useTabBarScroll} from '@/navigation/tabBarScroll';

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  /** Top and bottom edges to clear. The sides are always cleared. */
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
  background?: string;
  refreshControl?: ScrollViewProps['refreshControl'];
  /**
   * Let children reach the side edges, for a full-bleed header. The screen
   * then leaves the side insets and the readable width to its children.
   */
  fullBleed?: boolean;
  /**
   * Inside a tab, a fixed (non-scrolling) screen keeps its content clear of
   * the floating tab bar. A screen that renders its own list passes false and
   * spreads useTabBarScroll() on the list, so rows scroll under the bar.
   */
  clearTabBar?: boolean;
}

const SIDES: Edge[] = ['left', 'right'];

/**
 * Consistent safe-area screen wrapper. Pass `scroll` for scrollable content.
 *
 * iPhone Duo can put system bars down one side, so its left and right insets
 * often differ. The sides are always cleared, each by its own inset, and on a
 * wide window the content sits in a centred readable column while the
 * background still runs edge to edge.
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top'],
  style,
  contentContainerStyle,
  background,
  refreshControl,
  fullBleed = false,
  clearTabBar = true,
}: ScreenProps) {
  const c = useColors();
  // Inside a tab: report scrolling so the tab bar can shrink, and leave room
  // at the end for the bar, which floats over the content.
  const bar = useTabBarScroll();
  const pad = padded ? styles.padded : undefined;
  const column = fullBleed ? undefined : readable;
  const key = edges.join(',');
  const safeEdges = useMemo<Edge[]>(() => {
    const own = key ? (key.split(',') as Edge[]) : [];
    return fullBleed
      ? own
      : [...own, ...SIDES.filter((side) => !own.includes(side))];
  }, [key, fullBleed]);

  return (
    <SafeAreaView
      edges={safeEdges}
      style={[styles.flex, {backgroundColor: background ?? c.bg}, style]}>
      {scroll ? (
        <ScrollView
          {...bar.scrollProps}
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            column,
            pad,
            contentContainerStyle,
            bar.inset ? {paddingBottom: spacing.xl + bar.inset} : null,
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
        <View
          style={[
            styles.flex,
            column,
            pad,
            clearTabBar && bar.inset ? {paddingBottom: bar.inset} : null,
          ]}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  padded: {paddingHorizontal: spacing.lg},
  scrollContent: {paddingBottom: spacing.xxxl, flexGrow: 1},
});
