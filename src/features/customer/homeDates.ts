/**
 * Date words for Home, in the business's time zone (config.scheduling) where
 * the device's Intl supports it, so a visit booked for Tuesday reads Tuesday
 * wherever the phone is set.
 */
function fmt(
  iso: string,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string,
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (timeZone) {
    try {
      return d.toLocaleString('en-US', {...options, timeZone});
    } catch {
      // An engine without that zone: the device's own clock is close enough.
    }
  }
  return d.toLocaleString('en-US', options);
}

/** "January 11". */
export function longDate(iso?: string | null, timeZone?: string): string {
  return iso ? fmt(iso, {month: 'long', day: 'numeric'}, timeZone) : '';
}

/** The parts of a visit's date tile and line: DEC · 15 · Tuesday · 8:00 AM. */
export function visitDay(iso: string, timeZone?: string) {
  return {
    month: fmt(iso, {month: 'short'}, timeZone).toUpperCase(),
    day: fmt(iso, {day: 'numeric'}, timeZone),
    weekday: fmt(iso, {weekday: 'long'}, timeZone),
    time: fmt(iso, {hour: 'numeric', minute: '2-digit'}, timeZone),
  };
}
