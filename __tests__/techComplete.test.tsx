/**
 * Finish the report: after photos are optional once the job has before
 * photos; without any, the crew takes at least one.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

let mockBefore: {path: string; url: string}[] = [];

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  usePreventRemove: jest.fn(),
}));
jest.mock('../src/services/tech', () => ({
  getJob: jest.fn(async () => ({
    id: 'j1',
    beforePhotos: mockBefore,
    beforeCount: mockBefore.length,
    payment: null,
  })),
  completeJob: jest.fn(async () => ({})),
}));
jest.mock('../src/services/uploads', () => ({
  uploadPhotos: jest.fn(async () => []),
}));
jest.mock('../src/lib/toast', () => ({
  toastSuccess: jest.fn(),
  toastError: jest.fn(),
}));

import {TechCompleteScreen} from '../src/features/technician/TechCompleteScreen';
import {Button} from '../src/components/ui';

async function render() {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <TechCompleteScreen
        {...({
          navigation: {goBack: jest.fn(), dispatch: jest.fn()},
          route: {params: {jobId: 'j1', title: 'Door that sticks'}},
        } as any)}
      />,
    );
  });
  return tree;
}

const next = (t: ReactTestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Button)[0];

test('with before photos, the after photos can be skipped', async () => {
  mockBefore = [{path: 'fixit/tech/u1/b.jpg', url: 'https://x.test/b.jpg'}];
  const t = await render();
  expect(next(t).props.label).toBe('Skip after photos');
  expect(next(t).props.disabled).toBe(false);
});

test('without before photos, an after photo is required', async () => {
  mockBefore = [];
  const t = await render();
  expect(next(t).props.label).toBe('Next');
  expect(next(t).props.disabled).toBe(true);
});
