import {api} from '@/lib/api';
import type {
  BillingInterval,
  PortalFlow,
  SubscriptionSession,
} from '@/types/models';

/**
 * POST /v1/billing/subscription: start an open plan, monthly or yearly (or
 * pick up a checkout that wasn't finished). Returns what Stripe's PaymentSheet
 * needs. The price is Stripe's, never the app's.
 */
export async function startSubscription(
  plan = 'essential',
  interval: BillingInterval = 'month',
): Promise<SubscriptionSession> {
  const {data} = await api.post<{subscription: SubscriptionSession}>(
    '/billing/subscription',
    {plan, interval},
  );
  return data.subscription;
}

/**
 * POST /v1/billing/portal: Stripe's page for switching plans, the card or
 * bank, invoices and canceling. `flow` opens straight to one of those.
 */
export async function billingPortalUrl(flow?: PortalFlow): Promise<string> {
  const {data} = await api.post<{portal: {url: string}}>(
    '/billing/portal',
    flow ? {flow} : {},
  );
  return data.portal.url;
}
