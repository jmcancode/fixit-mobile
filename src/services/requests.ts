import {api} from '@/lib/api';
import type {
  FixRequest,
  InvoiceDoc,
  MyDocuments,
  NewRequestInput,
  QuoteDoc,
  Signature,
} from '@/types/models';

export async function listMyRequests(): Promise<FixRequest[]> {
  const {data} = await api.get<{requests: FixRequest[]}>('/me/requests');
  return data.requests;
}

export async function createRequest(
  input: NewRequestInput,
): Promise<FixRequest> {
  const {data} = await api.post<{request: FixRequest}>('/me/requests', input);
  return data.request;
}

/** The visit report: details plus signed photo URLs. */
export async function getMyRequest(id: string): Promise<FixRequest> {
  const {data} = await api.get<{request: FixRequest}>(`/me/requests/${id}`);
  return data.request;
}

export async function rateRequest(
  id: string,
  rating: number,
): Promise<FixRequest> {
  const {data} = await api.post<{request: FixRequest}>(
    `/me/requests/${id}/rating`,
    {rating},
  );
  return data.request;
}

/* Quotes and invoices the crew sent. Invoices are paid on Stripe's page. */

export async function getMyDocuments(): Promise<MyDocuments> {
  const {data} = await api.get<MyDocuments>('/me/documents');
  return data;
}

/**
 * Approve a quote, signed with the saved signature from the plan agreement
 * or one drawn or typed for it. Its invoice comes back, ready to pay.
 */
export async function approveQuote(
  id: string,
  signed:
    | {useSavedSignature: true}
    | {signature: Signature; signerName: string},
): Promise<{quote: QuoteDoc; invoice: InvoiceDoc | null}> {
  const {data} = await api.post<{quote: QuoteDoc; invoice: InvoiceDoc | null}>(
    `/me/estimates/${encodeURIComponent(id)}/approve`,
    signed,
  );
  return data;
}

export async function declineQuote(
  id: string,
  reason?: string,
): Promise<{quote: QuoteDoc}> {
  const {data} = await api.post<{quote: QuoteDoc}>(
    `/me/estimates/${encodeURIComponent(id)}/decline`,
    {reason: reason?.trim() || undefined},
  );
  return data;
}
