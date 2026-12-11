import {recency, timeAgo} from '@/lib/format';

// Fri, Dec 11 2026, 1:00 PM local.
const now = new Date(2026, 11, 11, 13, 0);
const at = (d: number, h: number, m = 0) =>
  new Date(2026, 11, d, h, m).toISOString();

describe('timeAgo', () => {
  it('reads like a list: now, minutes, hours, yesterday, weekday, date', () => {
    expect(timeAgo(at(11, 13, 0), now)).toBe('Now');
    expect(timeAgo(at(11, 12, 55), now)).toBe('5m');
    expect(timeAgo(at(11, 9, 30), now)).toBe('3h');
    expect(timeAgo(at(10, 22, 0), now)).toBe('Yesterday');
    expect(timeAgo(at(8, 9, 0), now)).toBe('Tue');
    expect(timeAgo(at(1, 9, 0), now)).toBe('Dec 1');
    expect(timeAgo(null, now)).toBe('');
  });

  it('groups a newest-first list', () => {
    expect(recency(at(11, 8), now)).toBe('Today');
    expect(recency(at(10, 23), now)).toBe('This week');
    expect(recency(at(5, 9), now)).toBe('This week');
    expect(recency(at(4, 9), now)).toBe('Earlier');
    expect(recency(null, now)).toBe('Earlier');
  });
});
