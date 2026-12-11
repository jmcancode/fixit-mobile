import type {Checklist} from '@/types/models';
import {formatPrice} from '@/lib/format';

/**
 * The owner's rule: tick `threshold` items that keep coming back (3 by
 * default) and a plan fits. One-time fixes don't count: the plan doesn't cover
 * what was broken before it started, so they get a quote for the first visit.
 * The threshold, the kinds, the estimates and every message come from
 * fixitContent/checklist.
 */
export const itemKey = (categoryId: string, itemId: string) =>
  `${categoryId}.${itemId}`;

export function eligibility(
  checklist: Checklist,
  checked: Set<string>,
  currency = 'usd',
) {
  const threshold = checklist.threshold || 3;
  let total = 0;
  let once = 0;
  let estimate = 0;
  for (const c of checklist.categories) {
    for (const i of c.items) {
      if (!checked.has(itemKey(c.id, i.id))) continue;
      if (i.kind === 'once') once += 1;
      else {
        total += 1;
        if (typeof i.estimate === 'number') estimate += i.estimate;
      }
    }
  }
  const met = total >= threshold;
  const remaining = Math.max(threshold - total, 0);
  const message = met
    ? checklist.metMessage
    : checklist.notMetMessage.replace('{remaining}', String(remaining));
  const notes = [
    once > 0 && checklist.onceMessage ? checklist.onceMessage : null,
    estimate > 0 && checklist.valueMessage
      ? checklist.valueMessage.replace('{total}', formatPrice(estimate, currency))
      : null,
  ].filter((n): n is string => Boolean(n));
  return {total, once, estimate, threshold, met, remaining, message, notes};
}

export function countInCategory(
  checklist: Checklist,
  categoryId: string,
  checked: Set<string>,
): number {
  const category = checklist.categories.find((c) => c.id === categoryId);
  if (!category) return 0;
  return category.items.filter((i) => checked.has(itemKey(categoryId, i.id)))
    .length;
}
