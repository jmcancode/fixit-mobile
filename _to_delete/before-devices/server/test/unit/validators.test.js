import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateObject } from '../../src/utils/validator.js';
import { completeJobSchema, createRequestSchema } from '../../src/validators/schemas.js';

test('a request defaults its time window and photos', () => {
  const { value, errors } = validateObject(createRequestSchema, {
    categoryId: 'plumbing',
    itemId: 'leaky-faucet',
  });
  assert.deepEqual(errors, {});
  assert.equal(value.timeWindow, 'any');
  assert.deepEqual(value.photoPaths, []);
});

test('a request needs a category and an item', () => {
  const { errors } = validateObject(createRequestSchema, {});
  assert.ok(errors.categoryId);
  assert.ok(errors.itemId);
});

test('a visit report needs notes and at least one after photo', () => {
  const { errors } = validateObject(completeJobSchema, { afterPhotos: [] });
  assert.ok(errors.techNotes);
  assert.ok(errors.afterPhotos);
});

test('materials are checked line by line', () => {
  const ok = validateObject(completeJobSchema, {
    techNotes: 'Replaced the switch.',
    afterPhotos: ['fixit/tech/u1/a.jpg'],
    materials: [{ name: 'Single-pole switch', qty: 1, included: true }],
  });
  assert.deepEqual(ok.errors, {});

  const bad = validateObject(completeJobSchema, {
    techNotes: 'x',
    afterPhotos: ['fixit/tech/u1/a.jpg'],
    materials: [{ name: 'Wire nuts', qty: 0 }],
  });
  assert.match(bad.errors.materials, /qty/);
});
