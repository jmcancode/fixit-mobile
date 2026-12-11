/**
 * iPhone Duo: layout follows the window size, every screen clears each side
 * by its own inset, and the tabs become a rail when the Duo is open.
 */
import React, {useEffect} from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text, View} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {CONTENT_MAX_WIDTH, isWide, readable} from '../src/lib/layout';
import {Screen} from '../src/components/ui/Screen';
import {tabBar} from '../src/navigation/navTheme';
import {colors} from '../src/theme';

describe('isWide', () => {
  it.each([
    ['closed Duo, upright', 466, 900, false],
    ['closed Duo, sideways', 900, 466, false],
    ['open Duo, upright', 669, 951, true],
    ['open Duo, sideways', 951, 669, true],
    ['open Duo, half of Split View', 475, 669, false],
    ['large iPhone, sideways', 956, 440, false],
    ['large iPhone, upright', 440, 956, false],
  ])('%s (%i x %i)', (_name, width, height, wide) => {
    expect(isWide(width, height)).toBe(wide);
  });
});

/** The edges the native safe-area view was asked to clear. */
function clearedEdges(tree: ReactTestRenderer.ReactTestRenderer): string[] {
  const host = tree.root.findAll(
    (node) =>
      typeof node.type === 'string' &&
      node.props.edges != null &&
      typeof node.props.edges === 'object',
  )[0];
  return Object.keys(host.props.edges).filter(
    (edge) => host.props.edges[edge] !== 'off',
  );
}

async function render(element: React.ReactElement) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(element);
  });
  return tree;
}

describe('Screen', () => {
  it('always clears both sides, on top of the edges asked for', async () => {
    const tree = await render(
      <Screen edges={[]}>
        <Text>Body</Text>
      </Screen>,
    );
    expect(clearedEdges(tree).sort()).toEqual(['left', 'right']);

    const tabbed = await render(
      <Screen>
        <Text>Body</Text>
      </Screen>,
    );
    expect(clearedEdges(tabbed).sort()).toEqual(['left', 'right', 'top']);
  });

  it('leaves the sides to its children when full-bleed', async () => {
    const tree = await render(
      <Screen edges={['top']} fullBleed>
        <Text>Body</Text>
      </Screen>,
    );
    expect(clearedEdges(tree)).toEqual(['top']);
  });

  it('keeps content in a centred readable column', async () => {
    const tree = await render(
      <Screen>
        <Text>Body</Text>
      </Screen>,
    );
    const column = tree.root
      .findAllByType(View)
      .find((v) =>
        [v.props.style]
          .flat(Infinity)
          .some((s) => s && s.maxWidth === CONTENT_MAX_WIDTH),
      );
    expect(column).toBeDefined();
    expect(readable.alignSelf).toBe('center');
  });
});

describe('tab bar', () => {
  it('sits at the bottom on a phone-width window', () => {
    expect(tabBar(colors, false).tabBarPosition).toBe('bottom');
  });

  it('becomes a left rail with labels under the icons when wide', () => {
    const options = tabBar(colors, true);
    expect(options.tabBarPosition).toBe('left');
    expect(options.tabBarLabelPosition).toBe('below-icon');
  });
});

describe('folding and unfolding', () => {
  it('moves the tabs without remounting the screen under them', async () => {
    const Tab = createBottomTabNavigator();
    let mounts = 0;
    function Probe() {
      useEffect(() => {
        mounts += 1;
      }, []);
      return <Text>Half-typed request</Text>;
    }
    const Other = () => <Text>Other</Text>;
    const app = (wide: boolean) => (
      <NavigationContainer>
        <Tab.Navigator screenOptions={tabBar(colors, wide)}>
          <Tab.Screen name='Probe' component={Probe} />
          <Tab.Screen name='Other' component={Other} />
        </Tab.Navigator>
      </NavigationContainer>
    );

    const tree = await render(app(false));
    await act(async () => tree.update(app(true)));
    await act(async () => tree.update(app(false)));

    expect(mounts).toBe(1);
    expect(
      tree.root.findByProps({children: 'Half-typed request'}),
    ).toBeTruthy();
    // The tab bar animates its own layout; stop it before Jest tears down.
    await act(async () => tree.unmount());
  });
});
