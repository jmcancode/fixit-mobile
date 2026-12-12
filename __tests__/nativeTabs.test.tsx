/**
 * iOS tabs are the native tab bar (UITabBarController), so on iPhone Duo iOS
 * puts them in the status column on the right. Android keeps the JS bar.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AccessibilityInfo, Platform, Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {BottomTabs, BottomTabsScreen} from 'react-native-screens';
import {AppTabs, type TabSpec} from '../src/navigation/AppTabs';
import {statusColumnFor} from '../src/lib/layout';
import {
  barInset,
  nativeBarInset,
  useTabBarScroll,
} from '../src/navigation/tabBarScroll';

// Jest's default window is 750 pt wide, which reads as wide. Phone-width
// windows here: an iPhone upright and the closed Duo (466 pt).
jest.mock('../src/lib/layout', () => ({
  ...jest.requireActual('../src/lib/layout'),
  useLayout: () => ({width: 466, height: 678, wide: false}),
}));

jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

let seenInset = -1;
function Home() {
  seenInset = useTabBarScroll().inset;
  return <Text>Home screen</Text>;
}
const Requests = () => <Text>Requests screen</Text>;

type Params = {Home: undefined; Requests: undefined};
const TABS: TabSpec<Params>[] = [
  {
    name: 'Home',
    component: Home,
    icon: ['home', 'home-outline'],
    symbol: ['house.fill', 'house'],
  },
  {
    name: 'Requests',
    component: Requests,
    icon: ['construct', 'construct-outline'],
    symbol: ['wrench.and.screwdriver.fill', 'wrench.and.screwdriver'],
  },
];

type Insets = {top: number; bottom: number; left: number; right: number};
const PHONE: Insets = {top: 62, bottom: 34, left: 0, right: 0};
// Closed Duo: 466 pt wide, the status column 84 pt down the right side.
const DUO: Insets = {top: 0, bottom: 20, left: 0, right: 84};

function app(insets: Insets) {
  return (
    <SafeAreaProvider
      initialMetrics={{frame: {x: 0, y: 0, width: 466, height: 678}, insets}}>
      <NavigationContainer>
        <AppTabs tabs={TABS} />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

async function mount(insets: Insets) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(app(insets));
  });
  await act(async () => {});
  return tree;
}

const has = (tree: ReactTestRenderer.ReactTestRenderer, text: string) =>
  tree.root.findAll((n) => n.props.children === text).length > 0;

afterEach(() => {
  seenInset = -1;
});

describe('statusColumnFor', () => {
  it.each([
    ['iPhone upright', 0, 0, null],
    ['Face ID iPhone sideways (Dynamic Island both sides)', 59, 59, null],
    ['Duo, column on the right', 0, 84, 'right'],
    ['Duo, column on the left', 84, 0, 'left'],
  ])('%s', (_name, left, right, column) => {
    expect(statusColumnFor({left, right})).toBe(column);
  });
});

describe('native iOS tabs', () => {
  it('draws one native tab per route, the first selected, with SF Symbols', async () => {
    const tree = await mount(PHONE);
    const screens = tree.root.findAllByType(BottomTabsScreen);
    expect(screens.map((s) => s.props.title)).toEqual(['Home', 'Requests']);
    expect(screens.map((s) => s.props.isFocused)).toEqual([true, false]);
    expect(screens[0].props.icon).toEqual({
      ios: {type: 'sfSymbol', name: 'house'},
    });
    expect(screens[0].props.selectedIcon).toEqual({
      type: 'sfSymbol',
      name: 'house.fill',
    });
    await act(async () => tree.unmount());
  });

  it('follows a tap in the native bar, and keeps visited tabs mounted', async () => {
    const tree = await mount(PHONE);
    expect(has(tree, 'Home screen')).toBe(true);
    // Lazy: a tab renders once it's opened.
    expect(has(tree, 'Requests screen')).toBe(false);

    const keys = tree.root
      .findAllByType(BottomTabsScreen)
      .map((s) => s.props.tabKey);
    const tapNative = (tabKey: string) =>
      tree.root
        .findByType(BottomTabs)
        .props.onNativeFocusChange({nativeEvent: {tabKey}});

    await act(async () => tapNative(keys[1]));
    let screens = tree.root.findAllByType(BottomTabsScreen);
    expect(screens.map((s) => s.props.isFocused)).toEqual([false, true]);
    expect(has(tree, 'Requests screen')).toBe(true);

    await act(async () => tapNative(keys[0]));
    screens = tree.root.findAllByType(BottomTabsScreen);
    expect(screens.map((s) => s.props.isFocused)).toEqual([true, false]);
    expect(has(tree, 'Requests screen')).toBe(true);
    await act(async () => tree.unmount());
  });

  it('on an iPhone, leaves room at the bottom for the bar', async () => {
    const tree = await mount(PHONE);
    expect(seenInset).toBe(barInset(PHONE.bottom));
    expect(seenInset).toBeGreaterThan(80);
    await act(async () => tree.unmount());
  });

  it('on the Duo, only clears the home indicator: the bar is beside the content', async () => {
    const tree = await mount(DUO);
    expect(tree.root.findAllByType(BottomTabs)).toHaveLength(1);
    expect(seenInset).toBe(nativeBarInset(DUO));
    expect(seenInset).toBe(DUO.bottom + 12);
    await act(async () => tree.unmount());
  });
});

describe('Android', () => {
  it('keeps the JS tab bar', async () => {
    const restore = Platform.OS;
    Platform.OS = 'android';
    const tree = await mount(PHONE);
    expect(tree.root.findAllByType(BottomTabs)).toHaveLength(0);
    const tabs = tree.root.findAll(
      (n) =>
        n.props.accessibilityRole === 'tab' &&
        typeof n.props.onPress === 'function',
    );
    expect(tabs.length).toBeGreaterThanOrEqual(2);
    Platform.OS = restore;
    await act(async () => tree.unmount());
  });
});
