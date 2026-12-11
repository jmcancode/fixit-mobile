/**
 * Admin mode: who gets it, what the services send, how booking windows are
 * worked out on the business's clock, and the Today screen's states.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {rolesFromProfile} from '../src/lib/auth';
import {
  dayLabel,
  openCount,
  since,
  slotsFor,
  zonedDay,
} from '../src/lib/adminFormat';
import {describeAudit} from '../src/features/admin/AdminActivityScreen';
import type {AdminSummary, CrewBoard, UserProfile} from '../src/types/models';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: () => {},
}));
jest.mock('../src/lib/api', () => ({
  api: {get: jest.fn(), post: jest.fn(), patch: jest.fn()},
  toApiError: (e: Error) => ({status: 0, message: e.message}),
  onAdminDenied: () => () => {},
}));
import {api} from '../src/lib/api';
import * as admin from '../src/services/admin';
import {AdminTodayScreen} from '../src/features/admin/AdminTodayScreen';

const mocked = api as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  patch: jest.Mock;
};

const profile = (roles: Partial<UserProfile['roles']>): UserProfile => ({
  uid: 'u1',
  email: 'u@e.test',
  firstName: 'Ada',
  lastName: 'Owner',
  displayName: 'Ada Owner',
  phone: null,
  roles: {isAdmin: false, isCustomer: true, isTechnician: false, ...roles},
  notify: {push: true, sms: false, email: true},
  home: {},
  plan: null,
});

describe('modes', () => {
  test('a customer only gets customer mode', () => {
    expect(rolesFromProfile(profile({}))).toEqual(['customer']);
  });
  test('crew get crew mode, not admin', () => {
    expect(rolesFromProfile(profile({isTechnician: true}))).toEqual([
      'customer',
      'technician',
    ]);
  });
  test('admins get admin mode, and crew mode to test jobs', () => {
    expect(rolesFromProfile(profile({isAdmin: true}))).toEqual([
      'customer',
      'technician',
      'admin',
    ]);
  });
  test('signed out has customer only', () => {
    expect(rolesFromProfile(null)).toEqual(['customer']);
  });
});

describe('admin services call the admin API', () => {
  beforeEach(() => jest.clearAllMocks());

  test('booking a visit sends crew, day and window', async () => {
    mocked.patch.mockResolvedValue({data: {request: {id: 'r1'}}});
    await admin.scheduleVisit('r1', {
      techId: 't1',
      date: '2026-12-10',
      windowId: 'w0800',
      crewNote: 'Bring a cartridge',
    });
    expect(mocked.patch).toHaveBeenCalledWith('/admin/requests/r1', {
      action: 'schedule',
      techId: 't1',
      date: '2026-12-10',
      windowId: 'w0800',
      crewNote: 'Bring a cartridge',
    });
  });

  test('canceling trims the reason and leaves out an empty one', async () => {
    mocked.patch.mockResolvedValue({data: {request: {id: 'r1'}}});
    await admin.cancelRequest('r1', '   ');
    expect(mocked.patch).toHaveBeenCalledWith('/admin/requests/r1', {
      action: 'cancel',
      reason: undefined,
    });
  });

  test('ids are encoded into the path', async () => {
    mocked.get.mockResolvedValue({data: {thread: {}}});
    await admin.getThread('a/b');
    expect(mocked.get).toHaveBeenCalledWith('/admin/xtm/messages/a%2Fb');
  });

  test('replying posts the body', async () => {
    mocked.post.mockResolvedValue({data: {thread: {replies: []}}});
    await admin.replyToMessage('m1', 'On our way Friday.');
    expect(mocked.post).toHaveBeenCalledWith('/admin/xtm/messages/m1/replies', {
      body: 'On our way Friday.',
    });
  });

  test('moving a quote sends only the status', async () => {
    mocked.patch.mockResolvedValue({data: {quote: {id: 'q1'}}});
    await admin.setQuoteStatus('q1', 'in_review');
    expect(mocked.patch).toHaveBeenCalledWith('/admin/xtm/quotes/q1', {
      status: 'in_review',
    });
  });
});

describe('booking windows run on the business clock', () => {
  const board: CrewBoard = {
    timezone: 'America/Chicago',
    windows: [
      {id: 'w0800', label: '8 to 10 AM', start: '08:00', end: '10:00'},
      {id: 'w1000', label: '10 AM to 12', start: '10:00', end: '12:00'},
      {id: 'w1300', label: '1 to 3 PM', start: '13:00', end: '15:00'},
    ],
    days: ['2026-12-10', '2026-12-11'],
    crew: [
      {
        uid: 'marco',
        name: 'Marco Ruiz',
        firstName: 'Marco',
        booked: {'2026-12-10': ['w1000']},
      },
      {uid: 'luis', name: 'Luis Vega', firstName: 'Luis', booked: {}},
    ],
  };
  // 11:30 AM in San Antonio on Dec 10 (17:30 UTC).
  const now = new Date('2026-12-10T17:30:00Z');

  test('the business day is Chicago’s, not UTC’s', () => {
    expect(zonedDay(new Date('2026-12-11T03:00:00Z'), 'America/Chicago')).toBe(
      '2026-12-10',
    );
  });

  test('past and booked windows are closed; the rest are open', () => {
    const slots = slotsFor(board, 'marco', '2026-12-10', now);
    expect(slots.map((s) => [s.id, s.passed, s.booked])).toEqual([
      ['w0800', true, false],
      ['w1000', false, true],
      ['w1300', false, false],
    ]);
  });

  test('the request’s own booking counts as free when moving it', () => {
    const slots = slotsFor(board, 'marco', '2026-12-10', now, {
      techId: 'marco',
      day: '2026-12-10',
      windowId: 'w1000',
    });
    expect(slots.find((s) => s.id === 'w1000')?.disabled).toBe(false);
  });

  test('open counts per crew member', () => {
    expect(openCount(board, 'marco', '2026-12-10', now)).toBe(1);
    expect(openCount(board, 'luis', '2026-12-10', now)).toBe(2);
    expect(openCount(board, 'luis', '2026-12-11', now)).toBe(3);
  });

  test('labels', () => {
    expect(dayLabel('2026-12-10')).toBe('Thu 10');
    expect(since('2026-12-10T17:00:00Z', now.getTime())).toBe('30 min');
    expect(since('2026-12-08T17:30:00Z', now.getTime())).toBe('2 days');
  });
});

test('admin log lines read as plain sentences', () => {
  const base = {
    id: 'a',
    label: '',
    actor: {uid: 'u', name: 'Ada'},
    at: '2026-12-10T00:00:00Z',
  };
  expect(
    describeAudit({
      ...base,
      action: 'content.publish',
      target: 'fixitContent/faq',
      details: {},
    }),
  ).toBe('published the FAQ');
  expect(
    describeAudit({
      ...base,
      action: 'roles.set',
      target: 'users/x',
      details: {isTechnician: true},
    }),
  ).toBe('added someone to the crew');
  expect(
    describeAudit({
      ...base,
      action: 'xtm.quote.status',
      target: 'quoteRequests/q',
      details: {after: 'in_review'},
    }),
  ).toBe('moved a quote to in review');
});

/** Every string on screen, ignoring props (some hold circular refs). */
const textOf = (node: unknown): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  return textOf((node as {children?: unknown}).children);
};

describe('Today screen', () => {
  const nav = {navigate: jest.fn()};
  const empty: AdminSummary = {
    generatedAt: '2026-12-10T17:30:00Z',
    timezone: 'America/Chicago',
    fixit: {
      openRequests: 0,
      needsTime: 0,
      visitsToday: 0,
      doneThisWeek: 0,
      members: {
        active: 0,
        pastDue: 0,
        newThisMonth: 0,
        canceledThisMonth: 0,
        monthlyRecurring: 0,
      },
    },
    xtm: {
      openQuotes: 0,
      newQuotes: 0,
      inProgress: 0,
      completed: 0,
      waitingMessages: 0,
    },
    waiting: [],
    today: [],
    membersByMonth: [],
    pipeline: [],
    activity: [],
  };

  const render = async () => {
    const Screen = AdminTodayScreen as unknown as React.ComponentType<any>;
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Screen navigation={nav} route={{key: 'k', name: 'AdminToday'}} />,
      );
    });
    return textOf(tree.toJSON());
  };

  test('first run says nothing is waiting, with no made-up numbers', async () => {
    mocked.get.mockResolvedValueOnce({data: {summary: empty}});
    const text = await render();
    expect(text).toContain('Nothing waiting');
    expect(text).toContain('You’re all caught up.');
    expect(text).toContain('No visits booked today.');
    expect(text).toContain('$0 a month');
  });

  test('work from both businesses is listed', async () => {
    mocked.get.mockResolvedValueOnce({
      data: {
        summary: {
          ...empty,
          fixit: {...empty.fixit, needsTime: 1},
          xtm: {...empty.xtm, newQuotes: 1, openQuotes: 1},
          waiting: [
            {
              type: 'request',
              id: 'r1',
              title: 'Dripping or leaky faucet',
              detail: 'Plumbing · Kitchen',
              who: 'Dana Reyes',
              since: '2026-12-10T12:00:00Z',
            },
            {
              type: 'quote',
              id: 'q1',
              title: 'Kitchen remodel',
              detail: '$40k to $60k',
              who: 'Tom Alvarez',
              since: '2026-12-10T12:00:00Z',
            },
          ],
        },
      },
    });
    const text = await render();
    expect(text).toContain('Dripping or leaky faucet');
    expect(text).toContain('Kitchen remodel');
    expect(text).toContain('2 waiting on you');
  });

  test('a failed load offers a retry instead of empty numbers', async () => {
    mocked.get.mockRejectedValueOnce(new Error('Admin access required'));
    const text = await render();
    expect(text).toContain('Couldn’t load today');
    expect(text).toContain('Admin access required');
    expect(text).toContain('Try again');
  });
});
