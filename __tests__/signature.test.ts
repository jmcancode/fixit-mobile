/**
 * Signatures: what counts as enough ink (the server's own test), the path a
 * stroke draws, typed sizes, and the join flow waiting on a signing.
 */
import {
  hasEnoughInk,
  isComplete,
  strokePath,
  typedSize,
} from '../src/lib/signature';
import {awaitSignature, finishSignature} from '../src/lib/agreementFlow';

const scribble = [
  {p: [20, 150, 80, 60, 140, 140, 200, 50, 260, 150]},
  {p: [300, 120, 360, 80, 420, 130, 500, 90]},
];

test('a scribble across the box is a signature; a tick is not', () => {
  expect(hasEnoughInk(scribble)).toBe(true);
  expect(hasEnoughInk([{p: [10, 10, 30, 20]}])).toBe(false);
  expect(hasEnoughInk([])).toBe(false);
});

test('a typed name needs letters', () => {
  const typed = (text: string) =>
    isComplete({
      method: 'type',
      ink: 'blue',
      text,
      font: 'mrs-saint-delafield',
    });
  expect(typed('Jane Doe')).toBe(true);
  expect(typed('J')).toBe(false);
  expect(typed('12')).toBe(false);
  expect(isComplete(null)).toBe(false);
  expect(isComplete({method: 'draw', ink: 'black', strokes: scribble})).toBe(
    true,
  );
});

test('strokes draw as smooth paths, and a tap as a dot', () => {
  expect(strokePath([5, 5])).toBe('M5 5l0.1 0');
  expect(strokePath([0, 0, 10, 10])).toBe('M0 0L10 10');
  expect(strokePath([0, 0, 10, 10, 20, 0])).toBe('M0 0Q10 10 15.0 5.0L20 0');
});

test('typed names shrink to fit, the same as the sites', () => {
  expect(typedSize('Jo')).toBe(84);
  expect(typedSize('Christopher Alexander Montgomery')).toBeLessThan(84);
  expect(typedSize('x'.repeat(60))).toBe(40);
});

test('joining waits for the signing, and leaving counts as not signed', async () => {
  let id = '';
  const signed = awaitSignature((requestId) => {
    id = requestId;
  });
  finishSignature(id, true);
  finishSignature(id, false); // already finished: ignored
  await expect(signed).resolves.toBe(true);

  const left = awaitSignature((requestId) => {
    id = requestId;
  });
  finishSignature(id, false);
  await expect(left).resolves.toBe(false);
  finishSignature(undefined, true); // nothing waiting: fine
});
