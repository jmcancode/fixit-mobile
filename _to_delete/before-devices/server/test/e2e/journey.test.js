// The whole Fix It loop on the emulators: a customer asks for a fix with a
// photo, the owner schedules it, the crew completes it with a visit report,
// and the customer reads and rates it.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { client, configureEnv, makeUser, nextWorkDay, putPhoto, resetEmulators, startApp } from './helpers.js';

configureEnv();
let server, api, customer, tech, admin, requestId;
const state = {};

before(async () => {
  await resetEmulators();
  ({ server, base: state.base } = await startApp());
  api = client(state.base);
  customer = await makeUser('customer', 'Dana Customer');
  tech = await makeUser('tech', 'Marco Crew');
  admin = await makeUser('admin', 'Owen Owner');
});
after(() => server?.close());

test('a new account gets a profile on first sign-in', async () => {
  const me = await api('GET', '/v1/me', { token: customer.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, customer.email);
  assert.deepEqual(me.body.user.roles, { isAdmin: false, isCustomer: true, isTechnician: false });
  assert.equal(me.body.user.plan, null);
});

test('the customer saves their home and name', async () => {
  const res = await api('PATCH', '/v1/me', {
    token: customer.token,
    body: { firstName: 'Dana', lastName: 'Customer', phone: '210-555-0100', home: { line1: '1 Main St', city: 'San Antonio', state: 'TX', zip: '78209', accessNotes: 'Side gate' } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.displayName, 'Dana Customer');
  assert.equal(res.body.user.home.accessNotes, 'Side gate');
});

test('the customer uploads a photo and sends a request', async () => {
  const up = await api('POST', '/v1/uploads/photo', { token: customer.token, body: { contentType: 'image/jpeg' } });
  assert.equal(up.status, 200);
  assert.match(up.body.upload.path, new RegExp(`^fixit/users/${customer.uid}/.+\\.jpg$`));
  assert.equal(up.body.upload.headers['x-goog-content-length-range'], '0,10485760');
  await putPhoto(up.body.upload.path);

  const res = await api('POST', '/v1/me/requests', {
    token: customer.token,
    body: { categoryId: 'plumbing', itemId: 'leaky-faucet', room: 'Kitchen', notes: 'Drips at night', timeWindow: 'mornings', photoPaths: [up.body.upload.path] },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.request.status, 'requested');
  assert.equal(res.body.request.title, 'Dripping or leaky faucet');
  requestId = res.body.request.id;
});

test('the owner sees it waiting and schedules it with the crew', async () => {
  const sum = await api('GET', '/v1/admin/summary', { token: admin.token });
  assert.equal(sum.status, 200);
  assert.equal(sum.body.summary.fixit.needsTime, 1);
  assert.equal(sum.body.summary.waiting[0].type, 'request');
  assert.equal(sum.body.summary.waiting[0].who, 'Dana Customer');

  const crew = await api('GET', '/v1/admin/crew', { token: admin.token });
  assert.equal(crew.status, 200);
  assert.ok(crew.body.crew.crew.some((c) => c.uid === tech.uid));
  assert.ok(crew.body.crew.days.length > 0);

  const date = nextWorkDay();
  const res = await api('PATCH', `/v1/admin/requests/${requestId}`, {
    token: admin.token,
    body: { action: 'schedule', techId: tech.uid, date, windowId: 'w0800', crewNote: 'Bring a cartridge' },
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.request.status, 'scheduled');
  assert.equal(res.body.request.techName, 'Marco');
  assert.equal(res.body.request.windowLabel, '8 to 10 AM');
  assert.equal(res.body.request.customerPhotos.length, 1);
  assert.match(res.body.request.customerPhotos[0].url, /^https?:\/\//);
  state.date = date;
});

test('the same crew member cannot be double-booked in that window', async () => {
  const up = await api('POST', '/v1/me/requests', {
    token: customer.token,
    body: { categoryId: 'electrical', itemId: 'outlet', timeWindow: 'any' },
  });
  assert.equal(up.status, 201, JSON.stringify(up.body));
  const res = await api('PATCH', `/v1/admin/requests/${up.body.request.id}`, {
    token: admin.token,
    body: { action: 'schedule', techId: tech.uid, date: state.date, windowId: 'w0800' },
  });
  assert.equal(res.status, 409);
  assert.match(res.body.error.message, /already has a visit/);
  const cancel = await api('PATCH', `/v1/admin/requests/${up.body.request.id}`, {
    token: admin.token,
    body: { action: 'cancel', reason: 'Duplicate' },
  });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.request.status, 'canceled');
});

test('the crew sees the job with the address and gate notes', async () => {
  const res = await api('GET', '/v1/tech/jobs', { token: tech.token });
  assert.equal(res.status, 200);
  assert.equal(res.body.jobs.length, 1);
  const job = res.body.jobs[0];
  assert.equal(job.id, requestId);
  assert.equal(job.customer.accessNotes, 'Side gate');
  assert.equal(job.crewNote, 'Bring a cartridge');
  assert.match(job.customer.address, /1 Main St/);
});

test('the crew goes on the way and sends the visit report', async () => {
  const otw = await api('POST', `/v1/tech/jobs/${requestId}/on-the-way`, { token: tech.token });
  assert.equal(otw.status, 200);
  assert.equal(otw.body.job.status, 'on_the_way');

  const paths = [];
  for (const purpose of ['tech', 'tech']) {
    const up = await api('POST', '/v1/uploads/photo', { token: tech.token, body: { contentType: 'image/jpeg', purpose } });
    assert.match(up.body.upload.path, new RegExp(`^fixit/tech/${tech.uid}/`));
    await putPhoto(up.body.upload.path);
    paths.push(up.body.upload.path);
  }
  const done = await api('POST', `/v1/tech/jobs/${requestId}/complete`, {
    token: tech.token,
    body: {
      techNotes: 'Replaced the cartridge, no more drip.',
      materials: [{ name: 'Faucet cartridge', spec: '1225', qty: 1, included: true }],
      beforePhotos: [paths[0]],
      afterPhotos: [paths[1]],
    },
  });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.job.status, 'done');
});

test('the customer reads the visit report and rates it', async () => {
  const res = await api('GET', `/v1/me/requests/${requestId}`, { token: customer.token });
  assert.equal(res.status, 200);
  const r = res.body.request;
  assert.equal(r.status, 'done');
  assert.equal(r.techNotes, 'Replaced the cartridge, no more drip.');
  assert.equal(r.materials[0].name, 'Faucet cartridge');
  assert.equal(r.beforePhotos.length, 1);
  assert.equal(r.afterPhotos.length, 1);

  const rate = await api('POST', `/v1/me/requests/${requestId}/rating`, { token: customer.token, body: { rating: 5 } });
  assert.equal(rate.status, 200);
  assert.equal(rate.body.request.rating, 5);
});

test('the audit log records the owner’s changes', async () => {
  const res = await api('GET', '/v1/admin/audit', { token: admin.token });
  assert.equal(res.status, 200);
  const actions = res.body.audit.map((a) => a.action);
  assert.ok(actions.includes('request.schedule'));
  assert.ok(actions.includes('request.cancel'));
  assert.ok(res.body.audit.every((a) => a.actor.uid === admin.uid && a.actor.name === admin.name));
});

test('deleting the account removes the data and the login', async () => {
  const res = await api('DELETE', '/v1/me', { token: customer.token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.removed.requests, 2);
  const again = await api('GET', '/v1/me', { token: customer.token });
  assert.equal(again.status, 401); // revoked: the account no longer exists
});
