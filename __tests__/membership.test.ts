/**
 * Joining Essential with Stripe's PaymentSheet, and photo uploads that carry
 * the size limit the server signed.
 */
import {
  initPaymentSheet,
  initStripe,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';

jest.mock('../src/services/billing', () => ({
  startSubscription: jest.fn(async () => ({
    subscriptionId: 'sub_1',
    clientSecret: 'pi_secret_1',
    customerId: 'cus_1',
    publishableKey: 'pk_test_1',
    merchantName: 'XTM Construction',
  })),
}));
jest.mock('../src/services/account', () => ({getMe: jest.fn()}));
jest.mock('../src/lib/api', () => ({
  api: {post: jest.fn()},
  toApiError: (e: Error) => ({status: 0, message: e.message}),
}));

import {getMe} from '../src/services/account';
import {startSubscription} from '../src/services/billing';
import {
  isMember,
  joinPlan,
  listenForStripeRedirects,
} from '../src/lib/membership';
import {handleURLCallback} from '@stripe/stripe-react-native';
import {Linking} from 'react-native';
import {api} from '../src/lib/api';
import {MAX_PHOTO_BYTES, uploadPhoto} from '../src/services/uploads';

const me = getMe as jest.Mock;
const active = {plan: {id: 'essential', status: 'active'}};

beforeEach(() => jest.clearAllMocks());

test('PaymentSheet gets the server’s key, customer and first-invoice secret', async () => {
  me.mockResolvedValue(active);
  const result = await joinPlan({
    plan: 'essential',
    interval: 'month',
    email: 'dana@e.test',
    name: 'Dana Reyes',
    waitMs: 10,
  });
  expect(initStripe).toHaveBeenCalledWith(
    expect.objectContaining({publishableKey: 'pk_test_1'}),
  );
  expect(initPaymentSheet).toHaveBeenCalledWith(
    expect.objectContaining({
      merchantDisplayName: 'XTM Construction',
      customerId: 'cus_1',
      paymentIntentClientSecret: 'pi_secret_1',
      returnURL: 'fixitsa://stripe-redirect',
      defaultBillingDetails: {email: 'dana@e.test', name: 'Dana Reyes'},
    }),
  );
  expect(presentPaymentSheet).toHaveBeenCalled();
  expect(result.outcome).toBe('joined');
});

test('a yearly plan offers Apple Pay, Google Pay and a bank account when the server allows them', async () => {
  (startSubscription as jest.Mock).mockResolvedValueOnce({
    subscriptionId: 'sub_2',
    clientSecret: 'pi_secret_2',
    customerId: 'cus_1',
    publishableKey: 'pk_test_1',
    merchantName: 'XTM Construction',
    plan: 'plus',
    planName: 'Plus',
    interval: 'year',
    amount: 1200,
    allowsBankDebit: true,
    applePayMerchantId: 'merchant.com.xtm.test',
    googlePay: true,
    testMode: true,
  });
  me.mockResolvedValue({plan: {id: 'plus', interval: 'year', status: 'active'}});
  await joinPlan({plan: 'plus', interval: 'year', waitMs: 10});
  expect(startSubscription).toHaveBeenCalledWith('plus', 'year');
  expect(initStripe).toHaveBeenCalledWith(
    expect.objectContaining({merchantIdentifier: 'merchant.com.xtm.test'}),
  );
  expect(initPaymentSheet).toHaveBeenCalledWith(
    expect.objectContaining({
      allowsDelayedPaymentMethods: true,
      applePay: {
        merchantCountryCode: 'US',
        // Apple's rule for subscriptions: say it repeats, and how often.
        cartItems: [
          {
            paymentType: 'Recurring',
            label: 'XTM Home Plan Plus',
            amount: '1200.00',
            intervalUnit: 'year',
            intervalCount: 1,
          },
          {paymentType: 'Immediate', label: 'XTM Construction', amount: '1200.00'},
        ],
      },
      googlePay: {merchantCountryCode: 'US', currencyCode: 'USD', testEnv: true},
    }),
  );
});

test('without Apple Pay set up, the sheet leaves it off', async () => {
  me.mockResolvedValue(active);
  await joinPlan({plan: 'essential', interval: 'month', waitMs: 10});
  const args = (initPaymentSheet as jest.Mock).mock.calls[0][0];
  expect(args.applePay).toBeUndefined();
  expect(args.allowsDelayedPaymentMethods).toBe(false);
  expect(
    (initStripe as jest.Mock).mock.calls[0][0].merchantIdentifier,
  ).toBeUndefined();
});

test('closing the sheet is not an error', async () => {
  (presentPaymentSheet as jest.Mock).mockResolvedValueOnce({
    error: {code: 'Canceled', message: 'Canceled'},
  });
  const result = await joinPlan({plan: 'essential', interval: 'month', waitMs: 10});
  expect(result.outcome).toBe('canceled');
  expect(me).not.toHaveBeenCalled();
});

test('a declined card surfaces Stripe’s message', async () => {
  (presentPaymentSheet as jest.Mock).mockResolvedValueOnce({
    error: {code: 'Failed', message: 'Your card was declined.'},
  });
  await expect(joinPlan({plan: 'essential', interval: 'month', waitMs: 10})).rejects.toThrow(
    'Your card was declined.',
  );
});

test('the app waits for Stripe’s webhook before saying “member”', async () => {
  me.mockResolvedValue({plan: {id: 'essential', status: 'incomplete'}});
  const result = await joinPlan({plan: 'essential', interval: 'month', waitMs: 10});
  expect(result.outcome).toBe('processing');
  expect(
    isMember(
      result.outcome === 'processing' ? (result.profile as never) : null,
    ),
  ).toBe(false);
});

describe('photo uploads', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  test('send the exact headers the signed URL covers', async () => {
    const put = jest.fn(async () => ({ok: true, status: 200}));
    global.fetch = jest.fn(async (url: string, init?: {method?: string}) =>
      init?.method === 'PUT'
        ? put(url, init)
        : {blob: async () => ({size: 1024})},
    ) as never;
    (api.post as jest.Mock).mockResolvedValue({
      data: {
        upload: {
          uploadUrl: 'https://storage.test/signed',
          path: 'fixit/users/u1/a.jpg',
          contentType: 'image/jpeg',
          headers: {
            'Content-Type': 'image/jpeg',
            'x-goog-content-length-range': '0,10485760',
          },
          maxBytes: MAX_PHOTO_BYTES,
        },
      },
    });
    const path = await uploadPhoto(
      {uri: 'file:///a.jpg', type: 'image/jpeg'},
      'request',
    );
    expect(path).toBe('fixit/users/u1/a.jpg');
    expect(put).toHaveBeenCalledWith(
      'https://storage.test/signed',
      expect.objectContaining({
        method: 'PUT',
        headers: {
          'Content-Type': 'image/jpeg',
          'x-goog-content-length-range': '0,10485760',
        },
      }),
    );
  });

  test('refuse a photo over 10 MB before asking the server', async () => {
    global.fetch = jest.fn(async () => ({
      blob: async () => ({size: MAX_PHOTO_BYTES + 1}),
    })) as never;
    await expect(
      uploadPhoto({uri: 'file:///big.jpg', type: 'image/jpeg'}, 'request'),
    ).rejects.toThrow('over 10 MB');
    expect(api.post).not.toHaveBeenCalled();
  });
});

test('Stripe redirects back into the app are handed to Stripe, nothing else is', async () => {
  let onUrl: (e: {url: string}) => void = () => {};
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(null);
  jest.spyOn(Linking, 'addEventListener').mockImplementation((_type, fn) => {
    onUrl = fn as typeof onUrl;
    return {remove: jest.fn()} as never;
  });
  const stop = listenForStripeRedirects();
  onUrl({url: 'fixitsa://stripe-redirect?payment_intent=pi_1'});
  onUrl({url: 'https://fixitsanantonio.com/plans'});
  expect(handleURLCallback).toHaveBeenCalledTimes(1);
  expect(handleURLCallback).toHaveBeenCalledWith(
    'fixitsa://stripe-redirect?payment_intent=pi_1',
  );
  stop();
});
