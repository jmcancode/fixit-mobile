import {Linking} from 'react-native';
import {
  handleURLCallback,
  initPaymentSheet,
  initStripe,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
import {getMe} from '@/services/account';
import {startSubscription} from '@/services/billing';
import type {PlatformPay} from '@stripe/stripe-react-native';
import type {
  BillingInterval,
  MemberStatus,
  SubscriptionSession,
  UserProfile,
} from '@/types/models';

/**
 * What the Apple Pay sheet shows. Apple asks subscriptions to say they repeat
 * and how often ("$75.00 a month"), then the business and the total due now.
 * The string values are the SDK's enums; Stripe's Jest mock doesn't ship them.
 */
export function applePayCart(
  s: SubscriptionSession,
): PlatformPay.CartSummaryItem[] | undefined {
  if (s.amount == null) return undefined;
  const amount = s.amount.toFixed(2);
  return [
    {
      paymentType: 'Recurring',
      label: `XTM Home Plan ${s.planName ?? ''}`.trim(),
      amount,
      intervalUnit: s.interval === 'year' ? 'year' : 'month',
      intervalCount: 1,
    },
    {paymentType: 'Immediate', label: s.merchantName, amount},
  ] as unknown as PlatformPay.CartSummaryItem[];
}

/** Registered in Info.plist and AndroidManifest for 3-D Secure and bank redirects. */
export const STRIPE_RETURN_URL = 'fixitsa://stripe-redirect';

/**
 * Hand bank and 3-D Secure redirects back to Stripe so PaymentSheet can
 * finish. Call once at startup; returns the unsubscribe.
 */
export function listenForStripeRedirects(): () => void {
  const handle = (url: string | null) => {
    if (url?.startsWith('fixitsa://stripe-redirect')) {
      handleURLCallback(url).catch(() => {});
    }
  };
  Linking.getInitialURL().then(handle, () => {});
  const sub = Linking.addEventListener('url', ({url}) => handle(url));
  return () => sub.remove();
}

export const ACTIVE: MemberStatus[] = ['active', 'trialing'];

export const isMember = (p: UserProfile | null | undefined) =>
  !!p?.plan?.status && ACTIVE.includes(p.plan.status);

export type JoinResult =
  | {outcome: 'joined'; profile: UserProfile}
  | {outcome: 'processing'; profile: UserProfile | null}
  | {outcome: 'canceled'};

/**
 * Any open plan, monthly or yearly, through Stripe's PaymentSheet:
 *   1. the server creates (or reuses) the subscription and hands back the
 *      first invoice's client secret, Stripe's publishable key and customer;
 *   2. PaymentSheet takes a card, Apple Pay, Google Pay or a bank account
 *      (whichever the server allows) and confirms that payment;
 *   3. Stripe's webhook marks the member active on the server, which we wait
 *      for, so the app never says "member" before Stripe does.
 */
export async function joinPlan(opts: {
  plan: string;
  interval: BillingInterval;
  email?: string | null;
  name?: string | null;
  waitMs?: number;
}): Promise<JoinResult> {
  const s = await startSubscription(opts.plan, opts.interval);
  await initStripe({
    publishableKey: s.publishableKey,
    urlScheme: 'fixitsa',
    ...(s.applePayMerchantId ? {merchantIdentifier: s.applePayMerchantId} : {}),
  });

  const init = await initPaymentSheet({
    merchantDisplayName: s.merchantName,
    customerId: s.customerId,
    paymentIntentClientSecret: s.clientSecret,
    returnURL: STRIPE_RETURN_URL,
    // Bank debits confirm in a few days; the plan shows once Stripe says so.
    allowsDelayedPaymentMethods: Boolean(s.allowsBankDebit),
    ...(s.applePayMerchantId
      ? {
          applePay: {
            merchantCountryCode: 'US',
            cartItems: applePayCart(s),
          },
        }
      : {}),
    ...(s.googlePay
      ? {
          googlePay: {
            merchantCountryCode: 'US',
            currencyCode: 'USD',
            testEnv: s.testMode !== false,
          },
        }
      : {}),
    defaultBillingDetails: {
      email: opts.email ?? undefined,
      name: opts.name ?? undefined,
    },
  });
  if (init.error) throw new Error(init.error.message);

  const paid = await presentPaymentSheet();
  if (paid.error) {
    if (paid.error.code === 'Canceled') return {outcome: 'canceled'};
    throw new Error(paid.error.message);
  }

  const profile = await waitForMembership(opts.waitMs ?? 20_000);
  return profile && isMember(profile)
    ? {outcome: 'joined', profile}
    : {outcome: 'processing', profile};
}

/** Poll the profile until Stripe's webhook has made it active, or time out. */
export async function waitForMembership(
  timeoutMs: number,
  every = 1500,
): Promise<UserProfile | null> {
  const until = Date.now() + timeoutMs;
  let last: UserProfile | null = null;
  do {
    try {
      last = await getMe();
      if (isMember(last)) return last;
    } catch {
      // keep trying until the deadline
    }
    if (Date.now() + every > until) break;
    await new Promise<void>((r) => setTimeout(() => r(), every));
  } while (Date.now() < until);
  return last;
}

export const MEMBER_LABEL: Record<MemberStatus, string> = {
  active: 'Active',
  trialing: 'Active',
  past_due: 'Payment didn’t go through',
  unpaid: 'Payment didn’t go through',
  incomplete: 'Checkout not finished',
  incomplete_expired: 'Checkout expired',
  paused: 'Paused',
  canceled: 'Canceled',
};
