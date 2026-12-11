/**
 * Formatting and scheduling helpers for admin mode. Visits run on the
 * business's clock (config.scheduling.timezone, America/Chicago), whatever
 * time zone the phone is in.
 */
import type {CrewBoard, QuoteStatus, VisitWindow} from '@/types/models';

export const BUSINESS_TZ = 'America/Chicago';

/** "Just now", "12 min", "3 hours", "2 days". */
export function since(iso?: string | null, now = Date.now()): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'}`;
}

export const ago = (iso?: string | null, now = Date.now()) => {
  const s = since(iso, now);
  return !s || s === 'Just now' ? s : `${s} ago`;
};

/** The YYYY-MM-DD day an instant falls on in `tz`. */
export function zonedDay(at: Date | string, tz = BUSINESS_TZ): string {
  const d = typeof at === 'string' ? new Date(at) : at;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** HH:MM (24 hour) right now in `tz`. */
export function zonedHHMM(at: Date, tz = BUSINESS_TZ): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('hour')}:${get('minute')}`;
}

/** "Thu 10" for a YYYY-MM-DD day. */
export function dayLabel(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const wd = d.toLocaleDateString('en-US', {weekday: 'short', timeZone: 'UTC'});
  return `${wd} ${d.getUTCDate()}`;
}

/** "Thursday, Dec 10" for a YYYY-MM-DD day. */
export function dayLong(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** "8:00 AM" in `tz`. */
export function clock(iso?: string | null, tz = BUSINESS_TZ): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: tz,
  });
}

export function money(n?: number | null): string {
  if (n == null) return 'Not set';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
}

export const initials = (name?: string | null) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

export const QUOTE_STATUSES: {id: QuoteStatus; label: string}[] = [
  {id: 'new', label: 'New'},
  {id: 'in_review', label: 'In review'},
  {id: 'scheduled', label: 'Scheduled'},
  {id: 'in_progress', label: 'In progress'},
  {id: 'completed', label: 'Completed'},
  {id: 'cancelled', label: 'Cancelled'},
];

export const quoteLabel = (s: QuoteStatus) =>
  QUOTE_STATUSES.find((q) => q.id === s)?.label ?? 'New';

export interface Slot extends VisitWindow {
  passed: boolean;
  booked: boolean;
  disabled: boolean;
}

/**
 * The windows on `day` for crew member `techId`: which have passed (today,
 * business time) and which are already booked. The request's own current
 * booking counts as free, so it can be kept when only the note changes.
 */
export function slotsFor(
  board: CrewBoard,
  techId: string | null,
  day: string,
  now: Date,
  current?: {
    techId?: string | null;
    day?: string | null;
    windowId?: string | null;
  },
): Slot[] {
  const today = zonedDay(now, board.timezone);
  const hhmm = zonedHHMM(now, board.timezone);
  const member = board.crew.find((m) => m.uid === techId);
  return board.windows.map((w) => {
    const passed = day === today && w.end <= hhmm;
    const mine =
      current?.techId === techId &&
      current?.day === day &&
      current?.windowId === w.id;
    const booked =
      !mine && !!member && (member.booked[day] ?? []).includes(w.id);
    return {...w, passed, booked, disabled: passed || booked};
  });
}

/** Open windows per crew member on a day, for the Schedule tab. */
export function openCount(
  board: CrewBoard,
  techId: string,
  day: string,
  now: Date,
): number {
  return slotsFor(board, techId, day, now).filter((s) => !s.disabled).length;
}
