/**
 * The tab bar: a floating capsule on iPhone, the flat bar on Android, the
 * rail on a wide window. It shrinks while you scroll down, comes back when
 * you scroll up or reach the top, and folding the Duo still keeps screens.
 */
import React, {useEffect} from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AccessibilityInfo, Platform, ScrollView, Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {AppTabBar} from '../src/navigation/AppTabBar';
import {
  TabBarScrollProvider,
  useTabBarState,
} from '../src/navigation/tabBarScroll';
import {tabBar} from '../src/navigation/navTheme';
import {Screen} from '../src/components/ui/Screen';
import {colors} from '../src/theme';

let mockWide = false;
jest.mock('../src/lib/layout', () => ({
  ...jest.requireActual('../src/lib/layout'),
  useLayout: () => ({width: 400, height: 860, wide: mockWide}),
}));

// Reduce Motion on: the bar snaps between sizes, so the test can read it.
jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

const renderBar = (props: BottomTabBarProps) => <AppTabBar {...props} />;
const metrics = {
  frame: {x: 0, y: 0, width: 400, height: 860},
  insets: {top: 59, bottom: 34, left: 0, right: 0},
};
let progress: {__getValue: () => number} | null = null;

function Probe() {
  const bar = useTabBarState();
  progress = bar?.progress as never;
  return (
    <Screen scroll>
      <Text>Half-typed request</Text>
    </Screen>
  );
}

function app() {
  const Tab = createBottomTabNavigator();
  const Other = () => <Text>Other</Text>;
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <NavigationContainer>
        <TabBarScrollProvider>
          <Tab.Navigator
            tabBar={renderBar}
            screenOptions={{...tabBar(colors, mockWide), animation: 'none'}}>
            <Tab.Screen name='Home' component={Probe} />
            <Tab.Screen name='Requests' component={Other} />
          </Tab.Navigator>
        </TabBarScrollProvider>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

async function mount() {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(app());
  });
  // Let the Reduce Motion check resolve.
  await act(async () => {});
  return tree;
}

const tabs = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll(
    (n) =>
      n.props.accessibilityRole === 'tab' &&
      typeof n.props.onPress === 'function',
  );

function scrollTo(tree: ReactTestRenderer.ReactTestRenderer, y: number) {
  const view = tree.root.findByType(ScrollView);
  view.props.onScroll({
    nativeEvent: {
      contentOffset: {x: 0, y},
      contentSize: {width: 400, height: 3000},
      layoutMeasurement: {width: 400, height: 800},
    },
  });
}

afterEach(() => {
  mockWide = false;
});

describe('AppTabBar', () => {
  it('draws one tab per route, with the current one selected', async () => {
    const tree = await mount();
    const found = tabs(tree);
    expect(found.length).toBeGreaterThanOrEqual(2);
    const selected = found.filter((t) => t.props.accessibilityState?.selected);
    expect(selected[0].props.accessibilityLabel).toBe('Home');
    await act(async () => tree.unmount());
  });

  it('shrinks while scrolling down and grows back scrolling up', async () => {
    const tree = await mount();
    expect(progress?.__getValue()).toBe(0);

    await act(async () => scrollTo(tree, 40));
    await act(async () => scrollTo(tree, 120));
    expect(progress?.__getValue()).toBe(1);

    await act(async () => scrollTo(tree, 90));
    expect(progress?.__getValue()).toBe(0);

    await act(async () => scrollTo(tree, 300));
    expect(progress?.__getValue()).toBe(1);
    // Back at the top, it's always full size.
    await act(async () => scrollTo(tree, 0));
    expect(progress?.__getValue()).toBe(0);
    await act(async () => tree.unmount());
  });

  it('ignores the bounce past the end of the content', async () => {
    const tree = await mount();
    await act(async () => scrollTo(tree, 100));
    await act(async () => scrollTo(tree, 2300));
    expect(progress?.__getValue()).toBe(1);
    // Rubber-banding back from 2240 reads as "up" but must not expand.
    await act(async () => scrollTo(tree, 2205));
    expect(progress?.__getValue()).toBe(1);
    await act(async () => tree.unmount());
  });

  it('leaves room at the end of a scrolling screen for the bar', async () => {
    const tree = await mount();
    const view = tree.root.findByType(ScrollView);
    const style = [view.props.contentContainerStyle].flat(Infinity);
    const bottom = style.reduce(
      (acc: number, s: {paddingBottom?: number} | null) =>
        s?.paddingBottom ?? acc,
      0,
    );
    expect(bottom).toBeGreaterThan(80);
    await act(async () => tree.unmount());
  });

  it('is the flat bar on Android', async () => {
    const restore = Platform.OS;
    Platform.OS = 'android';
    const tree = await mount();
    expect(tabs(tree).length).toBeGreaterThanOrEqual(2);
    Platform.OS = restore;
    await act(async () => tree.unmount());
  });

  it('keeps the screen mounted when the Duo unfolds into the rail', async () => {
    let mounts = 0;
    function Counted() {
      useEffect(() => {
        mounts += 1;
      }, []);
      return <Text>Half-typed request</Text>;
    }
    const Tab = createBottomTabNavigator();
    const tree2 = (wide: boolean) => (
      <SafeAreaProvider initialMetrics={metrics}>
        <NavigationContainer>
          <TabBarScrollProvider>
            <Tab.Navigator
              tabBar={renderBar}
              screenOptions={{...tabBar(colors, wide), animation: 'none'}}>
              <Tab.Screen name='Home' component={Counted} />
            </Tab.Navigator>
          </TabBarScrollProvider>
        </NavigationContainer>
      </SafeAreaProvider>
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(tree2(false));
    });
    mockWide = true;
    await act(async () => tree.update(tree2(true)));
    mockWide = false;
    await act(async () => tree.update(tree2(false)));
    expect(mounts).toBe(1);
    await act(async () => tree.unmount());
  });
});
