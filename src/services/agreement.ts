import {Platform} from 'react-native';
import {api} from '@/lib/api';
import type {
  Agreement,
  AgreementDocument,
  AgreementState,
  BillingInterval,
  Signature,
} from '@/types/models';

/**
 * The Home Maintenance Plan Agreement (fixit-server agreement.service). It's
 * signed before the first payment, drawn or typed, and the signature on the
 * member's current agreement approves quotes while the plan is open.
 */

/** GET /v1/me/agreement: the current agreement, saved signature, needsSignature. */
export async function getMyAgreement(): Promise<AgreementState> {
  const {data} = await api.get<AgreementState>('/me/agreement');
  return data;
}

/**
 * GET /v1/me/agreement/preview: the agreement to read before signing. A
 * member gets the plan they have; anyone else names the plan and billing.
 */
export async function previewAgreement(opts?: {
  plan?: string;
  interval?: BillingInterval;
}): Promise<{document: AgreementDocument; consent: string}> {
  const {data} = await api.get<{document: AgreementDocument; consent: string}>(
    '/me/agreement/preview',
    {params: opts?.plan ? {plan: opts.plan, interval: opts.interval} : {}},
  );
  return data;
}

/** POST /v1/me/agreement: sign it. */
export async function signAgreement(body: {
  plan?: string;
  interval?: BillingInterval;
  signature: Signature;
  signerName: string;
}): Promise<{agreement: Agreement; member: boolean}> {
  const {data} = await api.post<{agreement: Agreement; member: boolean}>(
    '/me/agreement',
    {
      ...body,
      consent: true,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    },
  );
  return data;
}

/** GET /v1/me/agreements/:id: one signed agreement, in full. */
export async function getAgreement(id: string): Promise<Agreement> {
  const {data} = await api.get<{agreement: Agreement}>(
    `/me/agreements/${encodeURIComponent(id)}`,
  );
  return data.agreement;
}
