import {api} from '@/lib/api';
import type {
  AdminRequest,
  AdminRequestRow,
  AdminSummary,
  AuditEntry,
  CrewBoard,
  Member,
  QuoteStatus,
  RequestStatus,
  XtmMessage,
  XtmQuote,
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

export async function listQuotes(): Promise<XtmQuote[]> {
  const {data} = await api.get<{quotes: XtmQuote[]}>('/admin/xtm/quotes');
  return data.quotes;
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
