import {api} from '@/lib/api';
import type {
  AdminMemberDetail,
  AdminRequest,
  AdminRequestRow,
  AdminSummary,
  AuditEntry,
  AdminJobDocuments,
  CrewBoard,
  DocLineInput,
  InvoiceDoc,
  PaidMethod,
  Member,
  OutreachAudience,
  OutreachKind,
  OutreachMessage,
  OutreachReach,
  OutreachSend,
  PersonMatch,
  QuoteDoc,
  QuoteStatus,
  RequestStatus,
  XtmMessage,
  XtmQuote,
  XtmQuoteDetail,
  XtmThread,
} from '@/types/models';

/**
 * Admin mode. Every call goes to fixit-server's /v1/admin routes, which check
 * the `admin` claim on the token (the same claim xtm-construction.com's rules
 * check) and that the session hasn't been revoked.
 */

const id = (v: string) => encodeURIComponent(v);

export async function getSummary(): Promise<AdminSummary> {
  const {data} = await api.get<{summary: AdminSummary}>('/admin/summary');
  return data.summary;
}

export async function listAdminRequests(
  status: RequestStatus,
): Promise<AdminRequestRow[]> {
  const {data} = await api.get<{requests: AdminRequestRow[]}>(
    '/admin/requests',
    {params: {status}},
  );
  return data.requests;
}

export async function getAdminRequest(
  requestId: string,
): Promise<AdminRequest> {
  const {data} = await api.get<{request: AdminRequest}>(
    `/admin/requests/${id(requestId)}`,
  );
  return data.request;
}

export interface ScheduleInput {
  techId: string;
  date: string; // YYYY-MM-DD, business time
  windowId: string;
  crewNote?: string;
}

export async function scheduleVisit(
  requestId: string,
  input: ScheduleInput,
): Promise<AdminRequest> {
  const {data} = await api.patch<{request: AdminRequest}>(
    `/admin/requests/${id(requestId)}`,
    {action: 'schedule', ...input},
  );
  return data.request;
}

export async function cancelRequest(
  requestId: string,
  reason?: string,
): Promise<AdminRequest> {
  const {data} = await api.patch<{request: AdminRequest}>(
    `/admin/requests/${id(requestId)}`,
    {action: 'cancel', reason: reason?.trim() || undefined},
  );
  return data.request;
}

export async function getCrewBoard(): Promise<CrewBoard> {
  const {data} = await api.get<{crew: CrewBoard}>('/admin/crew');
  return data.crew;
}

export async function listMembers(): Promise<Member[]> {
  const {data} = await api.get<{members: Member[]}>('/admin/members');
  return data.members;
}

/** One account, member or not: contact, home, plan, visits, requests, phones. */
export async function getMember(uid: string): Promise<AdminMemberDetail> {
  const {data} = await api.get<{user: AdminMemberDetail}>(
    `/admin/users/${id(uid)}`,
  );
  return data.user;
}

export async function listQuotes(): Promise<XtmQuote[]> {
  const {data} = await api.get<{quotes: XtmQuote[]}>('/admin/xtm/quotes');
  return data.quotes;
}

/** One quote with its booked crew visit and the reports from past visits. */
export async function getQuote(quoteId: string): Promise<XtmQuoteDetail> {
  const {data} = await api.get<{quote: XtmQuoteDetail}>(
    `/admin/xtm/quotes/${id(quoteId)}`,
  );
  return data.quote;
}

/**
 * Book (or move) a crew visit for a quote, on the same crew calendar as Fix It
 * visits. The quote moves to Scheduled and the crew member gets the job.
 */
export async function scheduleQuote(
  quoteId: string,
  input: ScheduleInput,
): Promise<XtmQuoteDetail> {
  const {data} = await api.post<{quote: XtmQuoteDetail}>(
    `/admin/xtm/quotes/${id(quoteId)}/schedule`,
    input,
  );
  return data.quote;
}

export async function setQuoteStatus(
  quoteId: string,
  status: QuoteStatus,
): Promise<XtmQuote> {
  const {data} = await api.patch<{quote: XtmQuote}>(
    `/admin/xtm/quotes/${id(quoteId)}`,
    {status},
  );
  return data.quote;
}

export async function listMessages(): Promise<XtmMessage[]> {
  const {data} = await api.get<{messages: XtmMessage[]}>('/admin/xtm/messages');
  return data.messages;
}

export async function getThread(messageId: string): Promise<XtmThread> {
  const {data} = await api.get<{thread: XtmThread}>(
    `/admin/xtm/messages/${id(messageId)}`,
  );
  return data.thread;
}

export async function replyToMessage(
  messageId: string,
  body: string,
): Promise<XtmThread> {
  const {data} = await api.post<{thread: XtmThread}>(
    `/admin/xtm/messages/${id(messageId)}/replies`,
    {body},
  );
  return data.thread;
}

export async function getAuditLog(): Promise<AuditEntry[]> {
  const {data} = await api.get<{audit: AuditEntry[]}>('/admin/audit');
  return data.audit;
}

// ---- Outreach: custom pushes ----

export async function listOutreach(): Promise<OutreachSend[]> {
  const {data} = await api.get<{outreach: OutreachSend[]}>('/admin/outreach');
  return data.outreach;
}

export async function previewOutreach(input: {
  audience: OutreachAudience;
  kind: OutreachKind;
  uid?: string;
}): Promise<OutreachReach> {
  const {data} = await api.post<{reach: OutreachReach}>(
    '/admin/outreach/preview',
    input,
  );
  return data.reach;
}

/** To the signed-in admin's own phones only. */
export async function testOutreach(
  message: OutreachMessage,
): Promise<{phones: number; delivered: number}> {
  const {data} = await api.post<{test: {phones: number; delivered: number}}>(
    '/admin/outreach/test',
    message,
  );
  return data.test;
}

/** The same `sendId` never sends twice, so a retry after a timeout is safe. */
export async function sendOutreach(
  input: OutreachMessage & {
    sendId: string;
    audience: OutreachAudience;
    kind: OutreachKind;
    uid?: string;
  },
): Promise<OutreachSend> {
  const {data} = await api.post<{outreach: OutreachSend}>(
    '/admin/outreach',
    input,
  );
  return data.outreach;
}

export async function findPerson(email: string): Promise<PersonMatch> {
  const {data} = await api.get<{user: PersonMatch}>('/admin/users/lookup', {
    params: {email},
  });
  return data.user;
}

/* Quotes and invoices on a job: an XTM quote request or a Fix It request. */

export async function getDocuments(
  source: 'xtm' | 'fixit',
  jobId: string,
): Promise<AdminJobDocuments> {
  const {data} = await api.get<AdminJobDocuments>(
    `/admin/documents?source=${source}&jobId=${id(jobId)}`,
  );
  return {...data, pricing: data.pricing ?? null};
}

/** Send a quote as the office, on any request (booked or not). */
export async function sendOfficeQuote(
  source: 'xtm' | 'fixit',
  jobId: string,
  input: {items: DocLineInput[]; note?: string},
): Promise<QuoteDoc> {
  const {data} = await api.post<{quote: QuoteDoc}>('/admin/documents/estimates', {
    source,
    jobId,
    ...input,
  });
  return data.quote;
}

/** Send an invoice as the office, on any request (booked or not). */
export async function sendOfficeInvoice(
  source: 'xtm' | 'fixit',
  jobId: string,
  input: {items: DocLineInput[]; note?: string},
): Promise<InvoiceDoc> {
  const {data} = await api.post<{invoice: InvoiceDoc}>('/admin/documents/invoices', {
    source,
    jobId,
    ...input,
  });
  return data.invoice;
}

/** Refund a paid invoice back to how they paid. No amount: all that's left. */
export async function refundInvoice(
  invoiceId: string,
  input: {amount?: number; note?: string} = {},
): Promise<InvoiceDoc> {
  const {data} = await api.post<{invoice: InvoiceDoc}>(
    `/admin/invoices/${id(invoiceId)}/refund`,
    {
      ...(input.amount !== undefined ? {amount: input.amount} : {}),
      ...(input.note?.trim() ? {note: input.note.trim()} : {}),
    },
  );
  return data.invoice;
}

/** Paid outside Stripe: cash, check or another way. */
export async function markInvoicePaid(
  invoiceId: string,
  method: PaidMethod,
  note?: string,
): Promise<InvoiceDoc> {
  const {data} = await api.post<{invoice: InvoiceDoc}>(
    `/admin/invoices/${id(invoiceId)}/mark-paid`,
    {method, ...(note?.trim() ? {note: note.trim()} : {})},
  );
  return data.invoice;
}

/** Withdraw a quote still waiting on the customer. */
export async function withdrawQuote(quoteId: string): Promise<QuoteDoc> {
  const {data} = await api.post<{quote: QuoteDoc}>(
    `/admin/estimates/${id(quoteId)}/void`,
  );
  return data.quote;
}

/** Void an unpaid invoice (in Stripe too). A paid one is refunded instead. */
export async function voidInvoice(invoiceId: string): Promise<InvoiceDoc> {
  const {data} = await api.post<{invoice: InvoiceDoc}>(
    `/admin/invoices/${id(invoiceId)}/void`,
  );
  return data.invoice;
}
