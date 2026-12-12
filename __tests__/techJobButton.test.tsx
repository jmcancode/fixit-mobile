/**
 * The job screen's one button says what just happened, and changes as the
 * visit moves: I'm on the way, I've arrived, The job is complete, Send the
 * invoice.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

let mockJob: Record<string, unknown> = {};

jest.mock('../src/hooks/useRefreshOnFocus', () => ({
  useRefreshOnFocus: jest.fn(),
}));
jest.mock('../src/services/tech', () => ({
  getJob: jest.fn(async () => mockJob),
  getJobDocuments: jest.fn(async () => ({quotes: [], invoices: []})),
  markOnTheWay: jest.fn(async () => ({status: 'on_the_way'})),
}));
jest.mock('../src/lib/toast', () => ({
  toastSuccess: jest.fn(),
  toastError: jest.fn(),
}));

import {TechJobDetailScreen} from '../src/features/technician/TechJobDetailScreen';
import {Button} from '../src/components/ui';

const job = (over: Record<string, unknown>) => ({
  id: 'j1',
  title: 'Door that sticks or won’t latch',
  categoryName: 'Doors and windows',
  room: 'Front door',
  status: 'scheduled',
  scheduledStart: '2026-12-12T15:00:00.000Z',
  timeWindow: 'any',
  notes: '',
  customer: null,
  customerPhotos: [],
  beforePhotos: [],
  afterPhotos: [],
  beforeCount: 0,
  startedAt: null,
  payment: null,
  ...over,
});

async function primary(over: Record<string, unknown>) {
  mockJob = job(over);
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <TechJobDetailScreen
        {...({
          navigation: {navigate: jest.fn()},
          route: {params: {jobId: 'j1'}},
        } as any)}
      />,
    );
  });
  return tree.root.findAllByType(Button).map((b) => b.props.label)[0];
}

test('scheduled: I’m on the way', async () => {
  expect(await primary({status: 'scheduled'})).toBe('I’m on the way');
});

test('on the way: I’ve arrived', async () => {
  expect(await primary({status: 'on_the_way'})).toBe('I’ve arrived');
});

test('before photos saved: The job is complete', async () => {
  expect(
    await primary({
      status: 'on_the_way',
      startedAt: '2026-12-12T15:10:00.000Z',
      beforeCount: 2,
    }),
  ).toBe('The job is complete');
});

test('report sent: Send the invoice', async () => {
  expect(await primary({status: 'done'})).toBe('Send the invoice');
});
