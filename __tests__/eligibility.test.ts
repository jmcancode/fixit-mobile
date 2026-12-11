import {eligibility, countInCategory, itemKey} from '../src/lib/eligibility';
import fallback from '../src/content/fallback.json';
import type {Checklist} from '../src/types/models';

const checklist = fallback.checklist as Checklist;
const all = checklist.categories.flatMap((c) =>
  c.items.map((i) => ({key: itemKey(c.id, i.id), ...i})),
);
const yearly = all.filter((i) => i.kind !== 'once');
const once = all.filter((i) => i.kind === 'once');
const pick = (list: typeof all, n: number) =>
  new Set(list.slice(0, n).map((i) => i.key));

test('counts down to the threshold with items that keep coming back', () => {
  expect(eligibility(checklist, pick(yearly, 0))).toMatchObject({
    met: false,
    remaining: 3,
    message: 'Check 3 more and a plan makes sense.',
    notes: [],
  });
  expect(eligibility(checklist, pick(yearly, 2)).message).toBe(
    'Check 1 more and a plan makes sense.',
  );
});

test('meets the threshold at 3 and stays met above it', () => {
  expect(eligibility(checklist, pick(yearly, 3))).toMatchObject({
    met: true,
    remaining: 0,
    message: 'A plan covers this every year.',
  });
  expect(eligibility(checklist, pick(yearly, 7)).met).toBe(true);
});

test('one-time fixes do not count and get the quote note', () => {
  const result = eligibility(checklist, pick(once, 4));
  expect(result).toMatchObject({total: 0, once: 4, met: false, remaining: 3});
  expect(result.notes).toEqual([
    'We quote one-time fixes for your first visit, at your member rate.',
  ]);
});

test('adds up what the ticked yearly items cost booked one at a time', () => {
  const ticked = pick(yearly, 3);
  const expected = yearly
    .slice(0, 3)
    .reduce((sum, i) => sum + (i.estimate ?? 0), 0);
  const result = eligibility(checklist, ticked);
  expect(result.estimate).toBe(expected);
  expect(result.notes).toEqual([
    `Booked one at a time, that list runs about $${expected} a year.`,
  ]);
});

test('older content without kinds counts every item, with no notes', () => {
  const older: Checklist = {
    ...checklist,
    onceMessage: undefined,
    valueMessage: undefined,
    categories: checklist.categories.map((c) => ({
      ...c,
      items: c.items.map(({id, label}) => ({id, label})),
    })),
  };
  const result = eligibility(older, pick(once, 3));
  expect(result).toMatchObject({total: 3, met: true, notes: []});
});

test('a missing threshold from the server falls back to 3', () => {
  const broken = {...checklist, threshold: 0};
  expect(eligibility(broken, pick(yearly, 2)).met).toBe(false);
  expect(eligibility(broken, pick(yearly, 3)).met).toBe(true);
});

test('counts checks per category for the chip badges', () => {
  const plumbing = checklist.categories[0];
  const checked = new Set([
    itemKey(plumbing.id, plumbing.items[0].id),
    itemKey(plumbing.id, plumbing.items[1].id),
  ]);
  expect(countInCategory(checklist, plumbing.id, checked)).toBe(2);
  expect(countInCategory(checklist, 'nope', checked)).toBe(0);
});

test('bundled fallback has the owner checklist: 5 categories, 26 items, 17 yearly', () => {
  const {categories} = checklist;
  expect(categories).toHaveLength(5);
  expect(all).toHaveLength(26);
  expect(yearly).toHaveLength(17);
  expect(new Set(all.map((i) => i.key)).size).toBe(all.length);
});
