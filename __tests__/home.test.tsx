/**
 * Home: what Up next picks, which plan card shows for each plan state, and
 * the visit counts on the member card.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {
  PlanCard,
  planState,
  repairNote,
} from '../src/features/customer/PlanCard';
import {nextUp} from '../src/features/customer/HomeSections';
import type {
  FixRequest,
  Membership,
  PlanTier,
  PlanUsage,
} from '../src/types/models';

const essential: PlanTier = {
  id: 'essential',
  name: 'Essential',
  blurb: 'For a short list of small fixes.',
  priceMonthly: 75,
  priceAnnual: 900,
  visitsPerYear: 4,
  maintenanceVisitsPerYear: 2,
  repairVisitsPerYear: 2,
  emergencyResponseHours: 24,
  outsideWorkDiscountPercent: 10,
  features: [],
  available: true,
};

const request = (over: Partial<FixRequest>): FixRequest => ({
  id: 'r',
  status: 'requested',
  categoryId: 'plumbing',
  categoryName: 'Plumbing',
  itemId: 'leaky-faucet',
  title: 'Dripping or leaky faucet',
  room: '',
  notes: '',
  timeWindow: 'any',
  scheduledStart: null,
  techName: null,
  techNotes: '',
  materials: [],
  rating: null,
  createdAt: null,
  completedAt: null,
  ...over,
});

const membership = (over: Partial<Membership> = {}): Membership => ({
  id: 'essential',
  name: 'Essential',
  status: 'active',
  interval: 'month',
  amount: 75,
  renewsAt: '2027-01-11T15:00:00.000Z',
  cancelAtPeriodEnd: false,
  startedAt: '2026-09-11T15:00:00.000Z',
  usage: {
    periodStart: '2026-09-11T15:00:00.000Z',
    resetsAt: '2027-09-11T15:00:00.000Z',
    seasonal: {included: 2, used: 1, booked: 0},
    repair: {included: 2, used: 0, booked: 1},
  },
  ...over,
});

const noop = () => {};
const handlers = {
  onManage: noop,
  onFixPayment: noop,
  onBilling: noop,
  onSeePlans: noop,
  onCheck: noop,
};

async function render(el: React.ReactElement) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(el);
  });
  return tree;
}

const textOf = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string)
    .join(' | ');

test('Up next is the soonest booked visit, else the newest waiting request', () => {
  const list = [
    request({id: 'new', status: 'requested'}),
    request({
      id: 'later',
      status: 'scheduled',
      scheduledStart: '2026-12-20T14:00:00Z',
    }),
    request({
      id: 'soon',
      status: 'scheduled',
      scheduledStart: '2026-12-15T14:00:00Z',
    }),
    request({id: 'old', status: 'done'}),
  ];
  expect(nextUp(list)?.id).toBe('soon');
  expect(nextUp([list[0], list[3]])?.id).toBe('new');
  expect(nextUp([request({status: 'done'})])).toBeNull();
  expect(nextUp(null)).toBeNull();
});

test('each plan status maps to one card', () => {
  expect(planState('active')).toBe('member');
  expect(planState('trialing')).toBe('member');
  expect(planState('past_due')).toBe('attention');
  expect(planState('unpaid')).toBe('attention');
  expect(planState('paused')).toBe('paused');
  expect(planState('incomplete')).toBe('pending');
  expect(planState('canceled')).toBe('none');
  expect(planState(null)).toBe('none');
});

test('the member card shows price, renewal and visits taken', async () => {
  const tree = await render(
    <PlanCard
      plan={{id: 'essential', status: 'active', interval: 'month'}}
      membership={membership()}
      loadingUsage={false}
      tiers={[essential]}
      {...handlers}
    />,
  );
  const text = textOf(tree);
  expect(text).toContain('Essential');
  expect(text).toContain('Active');
  expect(text).toContain('$75 a month.');
  expect(text).toContain('Seasonal visits');
  expect(text).toContain('1 of 2');
  expect(text).toContain('Includes 1 visit on the calendar.');
  expect(text).toContain('Manage plan');
});

test('a failed payment turns the card into one task', async () => {
  const tree = await render(
    <PlanCard
      plan={{id: 'essential', status: 'past_due'}}
      membership={membership({status: 'past_due'})}
      loadingUsage={false}
      tiers={[essential]}
      graceDays={10}
      {...handlers}
    />,
  );
  const text = textOf(tree);
  expect(text).toContain('Update payment');
  expect(text).toContain('within 10 days');
  expect(text).not.toContain('Manage plan');
});

test('without a plan, the card offers the open plan and the home check', async () => {
  const onCheck = jest.fn();
  const tree = await render(
    <PlanCard
      plan={null}
      membership={null}
      loadingUsage={false}
      tiers={[essential]}
      {...handlers}
      onCheck={onCheck}
    />,
  );
  const text = textOf(tree);
  expect(text).toContain('Open now');
  expect(text).toContain('$75');
  expect(text).toContain('2 seasonal visits a year');
  expect(text).toContain('See plans');
  const label = 'Not sure? Take the 30-second home check';
  const check = tree.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      typeof n.props.onPress === 'function' &&
      n.findAll((x) => x.props.children === label).length > 0,
  );
  await act(async () => check.props.onPress());
  expect(onCheck).toHaveBeenCalled();
});

// The Plan Terms: repair visits open after the first seasonal visit, then a
// quarter at a time.
const usage = (over: Partial<PlanUsage> = {}): PlanUsage => ({
  periodStart: '2026-09-11T15:00:00.000Z',
  resetsAt: '2027-09-11T15:00:00.000Z',
  inspectionDone: true,
  seasonal: {included: 2, used: 1, booked: 0},
  repair: {
    included: 2,
    used: 0,
    booked: 0,
    unlocked: 1,
    nextUnlockAt: '2027-03-11T15:00:00.000Z',
    nextUnlocked: 2,
  },
  ...over,
});

test('the repair note says when more visits open', () => {
  expect(repairNote(usage(), 'America/Chicago')).toBe(
    '1 more repair visit opens March 11.',
  );
  expect(
    repairNote(
      usage({
        repair: {
          included: 6,
          used: 0,
          booked: 0,
          unlocked: 3,
          nextUnlockAt: '2027-06-11T15:00:00.000Z',
          nextUnlocked: 5,
        },
      }),
      'America/Chicago',
    ),
  ).toBe('2 more repair visits open June 11.');
  expect(repairNote(usage({inspectionDone: false}), 'America/Chicago')).toBe(
    'Repair visits open after your first seasonal visit.',
  );
  // All open, or a server from before unlocks: nothing to say.
  expect(
    repairNote(usage({repair: {included: 2, used: 0, booked: 0, unlocked: 2}})),
  ).toBeNull();
  expect(
    repairNote(usage({repair: {included: 2, used: 0, booked: 0}})),
  ).toBeNull();
});

test('the member card shows when the next repair visit opens', async () => {
  const tree = await render(
    <PlanCard
      plan={{id: 'essential', status: 'active', interval: 'month'}}
      membership={membership({usage: usage()})}
      loadingUsage={false}
      tiers={[essential]}
      timeZone='America/Chicago'
      {...handlers}
    />,
  );
  expect(textOf(tree)).toContain('1 more repair visit opens March 11.');
  const meter = tree.root.find(
    (n) =>
      typeof n.props.accessibilityLabel === 'string' &&
      n.props.accessibilityLabel.startsWith('Repair visits'),
  );
  expect(meter.props.accessibilityLabel).toContain('1 open so far');
});
