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

export const TIME_WINDOW_LABEL: Record<string, string> = {
  mornings: 'Mornings',
  afternoons: 'Afternoons',
  any: 'Any time',
};
