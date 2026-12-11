/**
 * The plans screen: monthly or yearly, join any open plan (agreement first,
 * then payment), and members switch plans in Stripe's billing portal instead
 * of paying twice.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import fallback from '../src/content/fallback.json';
import type {Content} from '../src/types/models';

const mockContent = structuredClone(fallback) as unknown as Content;
let mockProfile: unknown = null;

jest.mock('../src/providers/ContentProvider', () => ({
  useContent: () => mockContent,
}));
jest.mock('../src/lib/auth', () => ({
  useAuth: () => ({
    user: {email: 'dana@e.test'},
    profile: mockProfile,
    setProfile: jest.fn(),
  }),
}));
jest.mock('../src/features/auth/GuestPrompt', () => ({
  useRequireAccount: () => (_why: string, go: () => void) => go(),
}));
jest.mock('../src/lib/membership', () => ({
  ...jest.requireActual('../src/lib/membership'),
  joinPlan: jest.fn(async () => ({outcome: 'canceled'})),
}));
// Joining opens the agreement; here it's signed at once unless a test says not.
const mockNavigate = jest.fn();
let mockSigned = true;
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({navigate: mockNavigate}),
}));
jest.mock('../src/lib/agreementFlow', () => ({
  awaitSignature: jest.fn(async (open: (id: string) => void) => {
    open('req-1');
    return mockSigned;
  }),
}));
jest.mock('../src/services/billing', () => ({
  billingPortalUrl: jest.fn(
    async () => 'https://billing.stripe.com/p/session/test',
  ),
}));

import {PlansScreen} from '../src/features/customer/PlansScreen';
import {joinPlan} from '../src/lib/membership';
import {billingPortalUrl} from '../src/services/billing';

async function render() {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<PlansScreen />);
  });
  return tree;
}
// Every Text's words, nested Text included (a price and its "/ month").
const words = (node: unknown): string =>
  typeof node === 'string' || typeof node === 'number'
    ? String(node)
    : Array.isArray(node)
    ? node.map(words).join('')
    : node && typeof node === 'object' && 'props' in node
    ? words((node as {props: {children?: unknown}}).props.children)
    : '';
const texts = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAllByType(Text).map((t) => words(t.props.children));
const press = async (
  tree: ReactTestRenderer.ReactTestRenderer,
  label: string,
) => {
  const node = tree.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      texts({root: n} as never).some((x) => x === label),
  );
  await act(async () => node.props.onPress());
};

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = null;
  mockSigned = true;
  mockContent.plans.tiers.forEach((t) => (t.available = t.id !== 'premier'));
});

test('yearly shows each open plan’s yearly price and joins on that interval', async () => {
  const tree = await render();
  expect(texts(tree)).toContain('$75 / month');
  await press(tree, 'Yearly');
  expect(texts(tree)).toContain('$900 / year');
  expect(texts(tree)).toContain('$1,200 / year');
  await press(tree, 'Join Plus');
  expect(mockNavigate).toHaveBeenCalledWith('Agreement', {
    mode: 'sign',
    plan: 'plus',
    interval: 'year',
    requestId: 'req-1',
  });
  expect(joinPlan).toHaveBeenCalledWith(
    expect.objectContaining({plan: 'plus', interval: 'year'}),
  );
  expect(texts(tree)).not.toContain('Join Premier');
});

test('leaving the agreement without signing takes no payment', async () => {
  mockSigned = false;
  const tree = await render();
  await press(tree, 'Join Essential');
  expect(mockNavigate).toHaveBeenCalledWith(
    'Agreement',
    expect.objectContaining({plan: 'essential'}),
  );
  expect(joinPlan).not.toHaveBeenCalled();
});

test('a member switches plans in the billing portal', async () => {
  mockProfile = {plan: {id: 'essential', interval: 'month', status: 'active'}};
  const tree = await render();
  expect(texts(tree)).toContain('Your plan');
  expect(texts(tree)).not.toContain('Yearly');
  await press(tree, 'Switch to Plus');
  expect(billingPortalUrl).toHaveBeenCalledWith('change_plan');
  expect(joinPlan).not.toHaveBeenCalled();
});
