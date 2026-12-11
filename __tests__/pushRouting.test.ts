import {pushTarget} from '@/lib/pushRouting';

describe('pushTarget', () => {
  it('opens an XTM quote over the Quotes list, in admin mode', () => {
    expect(pushTarget({type: 'admin-quote', quoteId: 'q1'})).toEqual({
      kind: 'screen',
      role: 'admin',
      tab: {screen: 'AdminTabs', params: {screen: 'AdminXtm', params: {view: 'quotes'}}},
      screen: 'AdminQuote',
      params: {quoteId: 'q1'},
    });
  });

  it('opens a message thread with the sender name for the header', () => {
    expect(pushTarget({type: 'admin-message', messageId: 'c1', name: 'Ana'})).toMatchObject({
      role: 'admin',
      screen: 'AdminThread',
      params: {messageId: 'c1', name: 'Ana'},
    });
  });

  it('opens a Fix It request or member for admins', () => {
    expect(pushTarget({type: 'admin-request', requestId: 'r1'})).toMatchObject({
      role: 'admin',
      screen: 'AdminRequest',
      params: {requestId: 'r1'},
    });
    expect(pushTarget({type: 'admin-member', uid: 'u1', name: 'Ana'})).toMatchObject({
      role: 'admin',
      tab: {screen: 'AdminTabs', params: {screen: 'AdminFixIt', params: {view: 'members'}}},
      screen: 'AdminMember',
      params: {uid: 'u1', name: 'Ana'},
    });
  });

  it('opens the request detail and Account for customers', () => {
    expect(pushTarget({type: 'request', requestId: 'r1'})).toMatchObject({
      role: 'customer',
      screen: 'RequestDetail',
      params: {requestId: 'r1'},
    });
    expect(pushTarget({type: 'billing'})).toEqual({
      kind: 'screen',
      role: 'customer',
      tab: {screen: 'CustomerTabs', params: {screen: 'Account'}},
    });
  });

  it('opens a job, or the jobs list when one left the list', () => {
    expect(pushTarget({type: 'job', jobId: 'j1'})).toMatchObject({
      role: 'technician',
      screen: 'TechJobDetail',
    });
    expect(pushTarget({type: 'jobs'})).toEqual({
      kind: 'screen',
      role: 'technician',
      tab: {screen: 'TechTabs', params: {screen: 'TechJobs'}},
    });
  });

  it('opens XTM work in the app, never the dashboard', () => {
    const url = 'https://xtm-construction.com/dashboard';
    expect(pushTarget({type: 'xtm-update', url, quoteId: 'q1'})).toEqual({
      kind: 'screen',
      role: 'customer',
      tab: {screen: 'CustomerTabs', params: {screen: 'Requests'}},
      screen: 'Project',
      params: {projectId: 'q1'},
    });
    expect(pushTarget({type: 'xtm-update', url, messageId: 'c1'})).toEqual({
      kind: 'screen',
      role: 'customer',
      tab: {
        screen: 'CustomerTabs',
        params: {screen: 'Requests', params: {view: 'messages'}},
      },
      screen: 'Thread',
      params: {messageId: 'c1'},
    });
    // From an older server, with only the dashboard link: Notifications.
    expect(pushTarget({type: 'xtm-update', url})).toMatchObject({
      role: 'customer',
      tab: {screen: 'CustomerTabs', params: {screen: 'Home'}},
      screen: 'Notifications',
    });
  });

  it('sends an Outreach link to the browser, https only', () => {
    expect(pushTarget({type: 'outreach', url: 'https://fixitsanantonio.com'})).toEqual({
      kind: 'link',
      url: 'https://fixitsanantonio.com',
    });
    expect(pushTarget({type: 'outreach', url: 'http://fixitsanantonio.com'})).toBeNull();
  });

  it('Outreach opens Plans, or just the app', () => {
    expect(pushTarget({type: 'outreach', open: 'plans'})).toMatchObject({
      role: 'customer',
      tab: {screen: 'CustomerTabs', params: {screen: 'Plans'}},
    });
    expect(pushTarget({type: 'outreach', open: 'app'})).toBeNull();
  });

  it('ignores pushes it cannot open', () => {
    expect(pushTarget(undefined)).toBeNull();
    expect(pushTarget({type: 'admin-quote'})).toBeNull();
    expect(pushTarget({type: 'admin-quote', quoteId: '  '})).toBeNull();
    expect(pushTarget({type: 'something-new', id: 'x'})).toBeNull();
  });
});
