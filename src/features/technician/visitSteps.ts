import {formatDate} from '@/lib/format';
import type {Job} from '@/types/models';

/**
 * A visit, as the crew walks it: four steps, one at a time. The job screen
 * lists them all, checks off the done ones, and puts the only button on the
 * one to do now. The button says what just happened, so its words change as
 * the visit moves:
 *
 *   1. Head out          "I'm on the way" (the customer gets a heads-up)
 *   2. Arrive            "I've arrived", then before photos, saved right
 *                        away, before anyone touches anything
 *   3. Do the work       "The job is complete", then the report: after
 *                        photos, parts, a short note
 *   4. Send the invoice  checked once one is sent, so a paid job has it
 *                        checked before the visit starts
 */
export type StepKey = 'leave' | 'before' | 'work' | 'invoice';
export type StepState = 'done' | 'now' | 'later';

export interface VisitStep {
  key: StepKey;
  title: string;
  detail: string;
  state: StepState;
}

type JobState = Pick<
  Job,
  'status' | 'startedAt' | 'beforeCount' | 'beforePhotos' | 'payment'
>;

const ORDER: StepKey[] = ['leave', 'before', 'work', 'invoice'];

const isOpen = (j: JobState) =>
  j.status === 'scheduled' || j.status === 'on_the_way';

/** The before photos are in. */
export const isStarted = (j: JobState) =>
  Boolean(j.startedAt) ||
  (j.beforeCount ?? 0) > 0 ||
  (j.beforePhotos?.length ?? 0) > 0;

/** Paid, on the schedule, and no before photos yet: start with those. */
export const readyToStart = (j: JobState) =>
  isOpen(j) && j.payment?.status === 'paid' && !isStarted(j);

const TITLE: Record<StepKey, string> = {
  leave: 'Head out',
  before: 'Arrive and take before photos',
  work: 'Do the work',
  invoice: 'Send the invoice',
};

/** Short, for the jobs list: "Next: Take before photos". */
export const NEXT_LABEL: Record<StepKey, string> = {
  leave: 'Head out',
  before: 'Take before photos',
  work: 'Finish the report',
  invoice: 'Send the invoice',
};

function detail(key: StepKey, state: StepState, j: JobState): string {
  switch (key) {
    case 'leave':
      if (state === 'now')
        return 'Tap when you leave. The customer gets a heads-up.';
      return j.status === 'scheduled'
        ? 'Skipped. You were already there.'
        : 'Done.';
    case 'before':
      if (state === 'done') return 'Saved.';
      return 'Before you touch anything. The whole area, then close-ups.';
    case 'work':
      if (state === 'done') return 'Report sent.';
      if (state === 'now')
        return 'Tap when it’s done to add after photos, parts used and a short note.';
      return 'After photos, parts used and a short note.';
    case 'invoice':
      if (j.payment?.status === 'paid') {
        const on = formatDate(j.payment.paidAt);
        return on ? `Paid ${on}.` : 'Paid.';
      }
      if (j.payment?.status === 'due')
        return 'Sent. Waiting on the customer to pay.';
      if (state === 'now') return 'Skip it if their plan covers this visit.';
      return 'After the report, if there is a bill.';
  }
}

export function visitSteps(j: JobState): VisitStep[] {
  if (j.status === 'canceled' || j.status === 'requested') return [];
  const done = j.status === 'done';
  const started = done || isStarted(j);
  const finished: Record<StepKey, boolean> = {
    leave: started || j.status === 'on_the_way',
    before: started,
    work: done,
    invoice: Boolean(j.payment),
  };
  const now = ORDER.find((k) => !finished[k]);
  return ORDER.map((key) => {
    const state: StepState = finished[key]
      ? 'done'
      : key === now
      ? 'now'
      : 'later';
    return {key, title: TITLE[key], detail: detail(key, state, j), state};
  });
}

/** The one step to do now, or null when the visit is all done. */
export const nextStep = (j: JobState): VisitStep | null =>
  visitSteps(j).find((s) => s.state === 'now') ?? null;
