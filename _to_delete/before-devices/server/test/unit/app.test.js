// Routing, auth and validation smoke tests. Runs against the emulator config so
// no credentials are needed, and every route exercised here answers before it
// touches Firestore.
//
//   npm test

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.CORS_ORIGINS = 'https://fixitsanantonio.com';

const { default: app } = await import('../../src/app.js');

let server;
let base;

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test('health check', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
});

test('customer and crew routes need a token', async () => {
  for (const [method, path] of [
    ['GET', '/v1/me'],
    ['PATCH', '/v1/me'],
    ['DELETE', '/v1/me'],
    ['GET', '/v1/me/requests'],
    ['POST', '/v1/me/requests'],
    ['POST', '/v1/uploads/photo'],
    ['GET', '/v1/tech/jobs'],
  ]) {
    const res = await fetch(base + path, { method });
    assert.equal(res.status, 401, `${method} ${path}`);
    const body = await res.json();
    assert.equal(typeof body.error.message, 'string');
  }
});

test('unknown routes are 404 in the standard error shape', async () => {
  const res = await fetch(`${base}/v1/nope`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.match(body.error.message, /Route not found/);
});

test('malformed JSON is a 400, not a 500', async () => {
  const res = await fetch(`${base}/v1/me/requests`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{nope',
  });
  assert.equal(res.status, 400);
});

test('CORS allows the site and blocks strangers', async () => {
  const ok = await fetch(`${base}/health`, { headers: { origin: 'https://fixitsanantonio.com' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://fixitsanantonio.com');
  const no = await fetch(`${base}/health`, { headers: { origin: 'https://evil.example' } });
  assert.equal(no.headers.get('access-control-allow-origin'), null);
});
