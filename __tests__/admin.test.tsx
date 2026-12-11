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
import {AdminMemberScreen} from '../src/features/admin/AdminMemberScreen';
import {AdminQuoteScreen} from '../src/features/admin/AdminQuoteScreen';
import type {
  AdminMemberDetail,
  InvoiceDoc,
  JobPricing,
  QuoteDoc,
  XtmQuoteDetail,
} from '../src/types/models';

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
  notify: {push: true, promos: false, sms: false, email: true},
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

  test('booking a quote visit posts crew, day and window', async () => {
    mocked.post.mockResolvedValue({data: {quote: {id: 'q1'}}});
    await admin.scheduleQuote('q1', {
      techId: 't1',
      date: '2026-12-15',
      windowId: 'w0800',
      crewNote: 'Gate code 4411',
    });
    expect(mocked.post).toHaveBeenCalledWith('/admin/xtm/quotes/q1/schedule', {
      techId: 't1',
      date: '2026-12-15',
      windowId: 'w0800',
      crewNote: 'Gate code 4411',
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

describe('Member screen', () => {
  const nav = {navigate: jest.fn()};
  const mia: AdminMemberDetail = {
    uid: 'mia1',
    name: 'Mia Member',
    firstName: 'Mia',
    lastName: 'Member',
    email: 'mia@e.test',
    phone: '210-555-0142',
    joinedAt: '2026-12-01T15:00:00Z',
    lastSignInAt: '2026-12-10T15:00:00Z',
    signInMethods: ['apple.com', 'password'],
    roles: {isAdmin: false, isCustomer: true, isTechnician: false},
    home: {line1: '12 Oak St', city: 'San Antonio', accessNotes: 'Gate 4321'},
    notify: {push: true, promos: false, email: true, sms: false},
    pushReady: false,
    membership: {
      plan: 'essential',
      planName: 'Essential',
      interval: 'month',
      status: 'active',
      amount: 75,
      amountMonthly: 75,
      currentPeriodEnd: '2027-01-09T00:00:00Z',
      cancelAtPeriodEnd: false,
      startedAt: '2026-12-09T00:00:00Z',
      stripeCustomerId: 'cus_1',
      livemode: false,
    },
    visits: {thisYear: 1, perYear: 4},
    requests: [
      {
        id: 'r1',
        status: 'done',
        title: 'Dripping or leaky faucet',
        categoryName: 'Plumbing',
        room: 'Kitchen',
        timeWindow: 'morning',
        photoCount: 0,
        customer: {uid: 'mia1', name: 'Mia Member', plan: 'active'},
        techName: 'Ray',
        assignedTechId: 't1',
        scheduledStart: null,
        scheduledEnd: null,
        windowLabel: null,
        createdAt: '2026-12-02T15:00:00Z',
        completedAt: '2026-12-05T18:00:00Z',
      },
    ],
    devices: [
      {
        platform: 'ios',
        brand: 'Apple',
        model: 'iPhone 18 Pro',
        osVersion: '27.0',
        appVersion: '1.0.1',
        buildNumber: '1',
        isEmulator: true,
        permissions: {notifications: 'granted', location: 'skipped'},
        firstSeenAt: '2026-12-01T15:00:00Z',
        lastSeenAt: '2026-12-10T15:00:00Z',
      },
    ],
  };

  const render = async () => {
    const Screen = AdminMemberScreen as unknown as React.ComponentType<any>;
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Screen
          navigation={nav}
          route={{key: 'k', name: 'AdminMember', params: {uid: 'mia1'}}}
        />,
      );
    });
    return tree;
  };

  beforeEach(() => jest.clearAllMocks());

  test('loads the member by id and shows plan, home, requests and phones', async () => {
    mocked.get.mockResolvedValueOnce({data: {user: mia}});
    const text = textOf((await render()).toJSON());
    expect(mocked.get).toHaveBeenCalledWith('/admin/users/mia1');
    expect(text).toContain('Mia Member');
    expect(text).toContain('Essential, monthly');
    expect(text).toContain('$75 / month');
    expect(text).toContain('1 of 4');
    expect(text).toContain('12 Oak St, San Antonio');
    expect(text).toContain('Gate 4321');
    expect(text).toContain('Dripping or leaky faucet');
    expect(text).toContain('On, but no phone registered');
    expect(text).toContain('Apple, Email');
    expect(text).toContain('iPhone 18 Pro (simulator)');
    expect(text).toContain('Location not now');
  });

  test('a request opens the request', async () => {
    mocked.get.mockResolvedValueOnce({data: {user: mia}});
    const tree = await render();
    const row = tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        textOf(n.props.title ?? '') === 'Dripping or leaky faucet',
    )[0];
    await act(async () => row.props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('AdminRequest', {requestId: 'r1'});
  });

  test('a failed load offers a retry', async () => {
    mocked.get.mockRejectedValueOnce(new Error('Account not found'));
    const text = textOf((await render()).toJSON());
    expect(text).toContain('Couldn’t load this member');
    expect(text).toContain('Account not found');
  });
});

describe('Outreach screen', () => {
  const {AdminOutreachScreen} = require('../src/features/admin/AdminOutreachScreen');
  const {Alert} = require('react-native');

  const settle = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 300)); // the reach count waits 250ms
    });

  const render = async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<AdminOutreachScreen />);
    });
    await settle();
    return tree;
  };

  const type = async (tree: ReactTestRenderer.ReactTestRenderer, label: string, value: string) => {
    const input = tree.root.find(
      (n) => n.props.label === label && typeof n.props.onChangeText === 'function',
    );
    await act(async () => input.props.onChangeText(value));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mocked.get.mockResolvedValue({data: {outreach: []}});
    mocked.post.mockImplementation(async (path: string) =>
      path === '/admin/outreach/preview'
        ? {data: {reach: {accounts: 10, people: 7, phones: 9}}}
        : {
            data: {
              outreach: {
                id: 's1',
                title: 'Closed Monday',
                body: 'Freeze',
                audience: 'everyone',
                audienceLabel: 'Everyone with the app',
                kind: 'update',
                open: 'app',
                url: null,
                status: 'sent',
                sentBy: {uid: 'u1', name: 'Ada Owner'},
                people: 7,
                phones: 9,
                delivered: 9,
                failed: 0,
                createdAt: '2026-12-11T15:00:00Z',
              },
            },
          },
    );
  });

  test('counts who it reaches before anything is sent', async () => {
    const text = textOf((await render()).toJSON());
    expect(mocked.post).toHaveBeenCalledWith('/admin/outreach/preview', {
      audience: 'everyone',
      kind: 'update',
    });
    expect(text).toContain('Reaches 7 people on 9 devices. 3 more have push off or no device set up.');
    expect(text).toContain('Nothing sent yet.');
  });

  test('sending asks first, then sends once with its id', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await type(tree, 'Title', 'Closed Monday');
    await type(tree, 'Message', 'We’re closed for the freeze.');
    const sendButton = tree.root.find(
      (n) => n.props.label === 'Send to 7 people' && typeof n.props.onPress === 'function',
    );
    await act(async () => sendButton.props.onPress());
    expect(alert).toHaveBeenCalledWith(
      'Send to 7 people?',
      'It goes out now and can’t be taken back.',
      expect.any(Array),
    );
    const confirm = (alert.mock.calls[0][2] as {text: string; onPress?: () => void}[]).find(
      (b) => b.text === 'Send',
    );
    await act(async () => confirm?.onPress?.());
    expect(mocked.post).toHaveBeenCalledWith(
      '/admin/outreach',
      expect.objectContaining({
        title: 'Closed Monday',
        body: 'We’re closed for the freeze.',
        audience: 'everyone',
        kind: 'update',
        open: 'app',
        sendId: expect.stringMatching(/^[a-z0-9]{8,}$/),
      }),
    );
    alert.mockRestore();
  });

  test('offers say who they can’t reach', async () => {
    mocked.post.mockResolvedValue({data: {reach: {accounts: 10, people: 0, phones: 0}}});
    const tree = await render();
    const kind = tree.root.find(
      (n) => n.props.value === 'update' && typeof n.props.onChange === 'function',
    );
    await act(async () => kind.props.onChange('offer'));
    await settle();
    expect(textOf(tree.toJSON())).toContain(
      'No one in this group has turned on Offers and news yet.',
    );
  });

  test('the admin log reads a send in plain words', () => {
    expect(
      describeAudit({
        id: 'a',
        action: 'outreach.send',
        label: 'sent a push',
        target: 'fixitOutreach/s1',
        details: {title: 'Closed Monday'},
      } as never),
    ).toBe('sent a push: “Closed Monday”');
  });
});

describe('Quote screen', () => {
  const crewBoard: CrewBoard = {
    timezone: 'America/Chicago',
    windows: [
      {id: 'w0800', label: '8 to 10 AM', start: '08:00', end: '10:00'},
      {id: 'w1000', label: '10 AM to 12', start: '10:00', end: '12:00'},
    ],
    days: ['2099-12-15'],
    crew: [{uid: 'marco', name: 'Marco Ruiz', firstName: 'Marco', booked: {}}],
  };
  const quote = (over: Partial<XtmQuoteDetail> = {}): XtmQuoteDetail => ({
    id: 'q1',
    name: 'Dana Customer',
    email: 'dana@x.test',
    phone: '2105550100',
    serviceType: 'Plumbing',
    timeframe: 'future',
    title: 'Kitchen Work',
    project: 'Replace the kitchen faucet and disposal',
    address: '22100 Akin Path, San Antonio, TX 78261',
    targetDate: null,
    hasAccount: true,
    status: 'new',
    visit: null,
    reports: [],
    createdAt: '2026-12-11T14:23:00Z',
    ...over,
  });

  let docs: {quotes: QuoteDoc[]; invoices: InvoiceDoc[]} = {quotes: [], invoices: []};
  let pricing: JobPricing;
  const navigate = jest.fn();

  const render = async (q: XtmQuoteDetail) => {
    mocked.get.mockImplementation(async (url: string) =>
      url === '/admin/crew'
        ? {data: {crew: crewBoard}}
        : url.startsWith('/admin/documents')
        ? {data: {quotes: docs.quotes, invoices: docs.invoices, pricing}}
        : {data: {quote: q}},
    );
    const Screen = AdminQuoteScreen as unknown as React.ComponentType<any>;
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Screen
          navigation={{navigate}}
          route={{key: 'k', name: 'AdminQuote', params: {quoteId: 'q1'}}}
        />,
      );
    });
    return tree;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    docs = {quotes: [], invoices: []};
    pricing = {title: 'Kitchen Work', customerName: 'Dana Customer', canSend: true, hasAccount: true, discountPercent: 0};
  });

  test('a new quote offers a site visit and never shows a budget', async () => {
    const text = textOf((await render(quote())).toJSON());
    expect(mocked.get).toHaveBeenCalledWith('/admin/xtm/quotes/q1');
    expect(text).toContain('Kitchen Work');
    expect(text).toContain('Book a site visit');
    expect(text).toContain('Marco');
    expect(text).not.toContain('Budget');
  });

  test('a booked quote shows the visit and offers to move it', async () => {
    const text = textOf(
      (
        await render(
          quote({
            status: 'scheduled',
            visit: {
              id: 'v1',
              status: 'scheduled',
              assignedTechId: 'marco',
              techName: 'Marco',
              scheduledStart: '2099-12-15T14:00:00Z',
              scheduledEnd: '2099-12-15T16:00:00Z',
              windowId: 'w0800',
              windowLabel: '8 to 10 AM',
              crewNote: 'Gate code 4411',
              onTheWayAt: null,
            },
          }),
        )
      ).toJSON(),
    );
    expect(text).toContain('Site visit');
    expect(text).toContain('8 to 10 AM');
    expect(text).toContain('With Marco.');
    expect(text).toContain('Gate code 4411');
    expect(text).toContain('Move this visit');
  });

  test('a cancelled quote has to be reopened before booking', async () => {
    const text = textOf((await render(quote({status: 'cancelled'}))).toJSON());
    expect(text).not.toContain('Book a site visit');
    expect(text).toContain('Move this quote back to In review to book a visit.');
  });

  test('the crew’s report shows once a visit is done', async () => {
    const text = textOf(
      (
        await render(
          quote({
            status: 'in_review',
            reports: [
              {
                id: 'v0',
                techName: 'Marco',
                scheduledStart: '2026-12-10T14:00:00Z',
                windowLabel: '8 to 10 AM',
                completedAt: '2026-12-10T15:40:00Z',
                techNotes: 'Faucet is a Moen 7594.',
                materials: [],
                beforePhotos: [],
                afterPhotos: [],
              },
            ],
          }),
        )
      ).toJSON(),
    );
    expect(text).toContain('Visit report');
    expect(text).toContain('Faucet is a Moen 7594.');
  });

  test('quotes and invoices the crew sent show with their status', async () => {
    const base = {
      source: 'xtm' as const,
      jobId: 'q1',
      crewJobId: 'xtm-v1',
      title: 'Kitchen Work',
      items: [{description: 'Faucet', qty: 1, unitPrice: 289.5, amount: 289.5}],
      subtotal: 289.5,
      discountPercent: 0,
      discount: 0,
      total: 289.5,
      note: '',
      customerName: 'Dana Customer',
      from: 'Marco',
      sentAt: '2026-12-11T15:00:00Z',
    };
    docs = {
      quotes: [
        {
          ...base,
          id: 'e1',
          kind: 'quote',
          number: 'Q-E1',
          status: 'approved',
          decidedAt: '2026-12-11T16:00:00Z',
          declineReason: null,
          invoiceId: 'i1',
        },
      ],
      invoices: [
        {
          ...base,
          id: 'i1',
          kind: 'invoice',
          number: 'XTM-0001',
          status: 'paid',
          dueAt: null,
          paidAt: '2026-12-12T15:00:00Z',
          estimateId: 'e1',
          payUrl: null,
          receiptUrl: 'https://invoice.stripe.com/i/x',
          pdfUrl: null,
        },
      ],
    };
    const text = textOf((await render(quote({status: 'in_review'}))).toJSON());
    expect(mocked.get).toHaveBeenCalledWith('/admin/documents?source=xtm&jobId=q1');
    expect(text).toContain('Q-E1');
    expect(text).toContain('XTM-0001');
    expect(text).toContain('Approved');
    expect(text).toContain('Paid');
    expect(text).toContain('$289.50');
  });

  test('with nothing sent, the office can send a quote or an invoice itself', async () => {
    const tree = await render(quote());
    const text = textOf(tree.toJSON());
    expect(text).toContain('Nothing sent yet');
    expect(text).toContain('New quote');
    expect(text).toContain('New invoice');
    await act(async () => {
      tree.root.findByProps({accessibilityLabel: 'New invoice'}).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('AdminNewDocument', {source: 'xtm', jobId: 'q1', kind: 'invoice'});
  });

  test('with no one to send to, there’s nothing to send', async () => {
    pricing = {...pricing, canSend: false};
    const text = textOf((await render(quote())).toJSON());
    expect(text).toContain('no customer account or email');
    expect(text).not.toContain('New quote');
  });
});

