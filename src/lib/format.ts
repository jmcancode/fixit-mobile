/** Display helpers. Dates arrive from fixit-server as ISO strings. */

/** $75 for whole dollars, $899.50 when there are cents. */
export function formatPrice(amount: number, currency = 'usd'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    ...(Number.isInteger(amount)
      ? {maximumFractionDigits: 0}
      : {minimumFractionDigits: 2, maximumFractionDigits: 2}),
  }).format(amount);
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/\D/g, '')}`;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDate(iso)} · ${d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

const DAY = 86_400_000;
const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** How long ago, the way a list shows it: Now, 5m, 3h, Yesterday, Tue, Dec 8. */
export function timeAgo(iso?: string | null, now = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins}m`;
  const days = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
  if (days <= 0) return `${Math.floor(mins / 60)}h`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en-US', {weekday: 'short'});
  return d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
}

/** Which group a date falls in on a newest-first list. */
export function recency(
  iso?: string | null,
  now = new Date(),
): 'Today' | 'This week' | 'Earlier' {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return 'Earlier';
  const days = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
  if (days <= 0) return 'Today';
  return days < 7 ? 'This week' : 'Earlier';
}

export const TIME_WINDOW_LABEL: Record<string, string> = {
  mornings: 'Mornings',
  afternoons: 'Afternoons',
  any: 'Any time',
};
