/**
 * Request a fix: pick a listed item, or Something else in the member's own
 * words, under a category or on its own.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import fallback from '../src/content/fallback.json';
import type {Content} from '../src/types/models';

const mockContent = structuredClone(fallback) as unknown as Content;

jest.mock('../src/providers/ContentProvider', () => ({
  useContent: () => mockContent,
}));
jest.mock('../src/services/requests', () => ({
  createRequest: jest.fn(async () => ({id: 'r1'})),
}));
jest.mock('../src/services/uploads', () => ({
  uploadPhotos: jest.fn(async () => []),
}));
jest.mock('../src/lib/toast', () => ({
  toastSuccess: jest.fn(),
  toastError: jest.fn(),
}));

import {NewRequestScreen} from '../src/features/customer/NewRequestScreen';
import {Button, Chip, Input} from '../src/components/ui';
import {createRequest} from '../src/services/requests';

const replace = jest.fn();
const plumbing = mockContent.checklist.categories[0];

async function render() {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <NewRequestScreen
        {...({navigation: {replace}, route: {params: undefined}} as any)}
      />,
    );
  });
  return tree;
}

const words = (node: unknown): string =>
  typeof node === 'string' || typeof node === 'number'
    ? String(node)
    : Array.isArray(node)
    ? node.map(words).join('')
    : node && typeof node === 'object' && 'props' in node
    ? words((node as {props: {children?: unknown}}).props.children)
    : '';

const press = async (fn: () => void) => act(async () => fn());
const chip = (t: ReactTestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAllByType(Chip).find((n) => n.props.label === label)!;
const option = (t: ReactTestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAll(
    (n) =>
      n.props.accessibilityRole === 'radio' &&
      typeof n.props.onPress === 'function' &&
      words(n) === label,
  )[0];
const describe = (t: ReactTestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Input)
    .filter((n) => n.props.label === 'Describe it in a few words');
const send = (t: ReactTestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Button).find((b) => b.props.label === 'Send request')!;

beforeEach(() => jest.clearAllMocks());

test('every category ends with Something else, and a Something else chip follows them', async () => {
  const t = await render();
  const labels = t.root.findAllByType(Chip).map((n) => n.props.label);
  expect(labels[labels.length - 1]).toBe('Something else');
  expect(option(t, 'Something else')).toBeTruthy();
  expect(describe(t)).toHaveLength(0);
});

test('a listed item sends without a title', async () => {
  const t = await render();
  await press(() => option(t, plumbing.items[0].label).props.onPress());
  expect(send(t).props.disabled).toBe(false);
  await press(() => send(t).props.onPress());
  expect(createRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      categoryId: plumbing.id,
      itemId: plumbing.items[0].id,
      title: undefined,
    }),
  );
});

test('Something else in a category needs words, then keeps the category', async () => {
  const t = await render();
  await press(() => option(t, 'Something else').props.onPress());
  expect(describe(t)).toHaveLength(1);
  expect(send(t).props.disabled).toBe(true);

  await press(() => describe(t)[0].props.onChangeText('  Low water pressure '));
  expect(send(t).props.disabled).toBe(false);
  await press(() => send(t).props.onPress());
  expect(createRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      categoryId: plumbing.id,
      itemId: 'custom',
      title: 'Low water pressure',
    }),
  );
  expect(replace).toHaveBeenCalledWith('RequestDetail', {requestId: 'r1'});
});

test('the Something else chip skips the list and keeps typed words', async () => {
  const t = await render();
  await press(() => option(t, 'Something else').props.onPress());
  await press(() => describe(t)[0].props.onChangeText('Gate won’t latch'));
  await press(() => chip(t, 'Something else').props.onPress());

  expect(option(t, plumbing.items[0].label)).toBeUndefined();
  expect(describe(t)[0].props.value).toBe('Gate won’t latch');
  await press(() => send(t).props.onPress());
  expect(createRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      categoryId: 'custom',
      itemId: 'custom',
      title: 'Gate won’t latch',
    }),
  );
});
