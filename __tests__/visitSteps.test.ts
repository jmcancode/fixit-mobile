import {
  isStarted,
  nextStep,
  readyToStart,
  visitSteps,
} from '../src/features/technician/visitSteps';
import type {Job} from '../src/types/models';

type State = Pick<
  Job,
  'status' | 'startedAt' | 'beforeCount' | 'beforePhotos' | 'payment'
>;

const job = (over: Partial<State> = {}): State => ({
  status: 'scheduled',
  startedAt: null,
  beforeCount: 0,
  beforePhotos: [],
  payment: null,
  ...over,
});

const states = (j: State) => visitSteps(j).map((s) => `${s.key}:${s.state}`);
const PAID = {status: 'paid' as const, paidAt: '2026-12-09T15:30:00.000Z'};

test('a scheduled job starts at Head out', () => {
  expect(states(job())).toEqual([
    'leave:now',
    'before:later',
    'work:later',
    'invoice:later',
  ]);
});

test('on the way, the before photos are next', () => {
  expect(nextStep(job({status: 'on_the_way'}))?.key).toBe('before');
});

test('a paid job is ready to start, with the invoice already checked', () => {
  const j = job({status: 'on_the_way', payment: PAID});
  expect(readyToStart(j)).toBe(true);
  expect(states(j)).toEqual([
    'leave:done',
    'before:now',
    'work:later',
    'invoice:done',
  ]);
  expect(visitSteps(j)[3].detail).toMatch(/^Paid /);
});

test('once the before photos are saved, the paid prompt goes away', () => {
  const j = job({
    status: 'on_the_way',
    payment: PAID,
    startedAt: '2026-12-11T15:00:00.000Z',
  });
  expect(isStarted(j)).toBe(true);
  expect(readyToStart(j)).toBe(false);
  expect(nextStep(j)?.key).toBe('work');
});

test('skipping On the way still counts once the photos are in', () => {
  const j = job({beforeCount: 2});
  expect(visitSteps(j)[0]).toMatchObject({
    state: 'done',
    detail: expect.stringMatching(/Skipped/),
  });
  expect(nextStep(j)?.key).toBe('work');
});

test('a due invoice is not paid and does not prompt a start', () => {
  const j = job({status: 'on_the_way', payment: {status: 'due', paidAt: null}});
  expect(readyToStart(j)).toBe(false);
  expect(visitSteps(j)[3].state).toBe('done');
});

test('a finished job without an invoice asks for one, then nothing', () => {
  expect(nextStep(job({status: 'done'}))?.key).toBe('invoice');
  expect(nextStep(job({status: 'done', payment: PAID}))).toBeNull();
});

test('canceled jobs have no steps', () => {
  expect(visitSteps(job({status: 'canceled'}))).toEqual([]);
});
