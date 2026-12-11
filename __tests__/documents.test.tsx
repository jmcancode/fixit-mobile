/**
 * Quotes and invoices: what the crew's editor sends, and what the services
 * call for the customer and the admins.
 */
jest.mock('../src/lib/api', () => ({
  api: {get: jest.fn(), post: jest.fn(), patch: jest.fn()},
  toApiError: (e: Error) => ({status: 0, message: e.message}),
  onAdminDenied: () => () => {},
}));
import {api} from '../src/lib/api';
import {sendInvoice, sendQuote} from '../src/services/tech';
import {approveQuote, declineQuote} from '../src/services/requests';
import {
  markInvoicePaid,
  refundInvoice,
  sendOfficeInvoice,
  sendOfficeQuote,
  voidInvoice,
  withdrawQuote,
} from '../src/services/admin';
import {docLabel, docSubline, money} from '../src/features/shared/JobDocuments';
import type {InvoiceDoc} from '../src/types/models';

const mocked = api as unknown as {get: jest.Mock; post: jest.Mock};

beforeEach(() => jest.clearAllMocks());

test('the crew sends a quote and an invoice for the job they’re on', async () => {
  mocked.post.mockResolvedValue({
    data: {quote: {id: 'e1'}, invoice: {id: 'i1'}},
  });
  const items = [{description: 'Faucet', qty: 1, unitPrice: 289.5}];
  await sendQuote('xtm-v1', {items, note: 'Two hours'});
  expect(mocked.post).toHaveBeenCalledWith('/tech/jobs/xtm-v1/estimates', {
    items,
    note: 'Two hours',
  });
  await sendInvoice('r1', {items});
  expect(mocked.post).toHaveBeenCalledWith('/tech/jobs/r1/invoices', {items});
});

test('approving a quote returns its invoice; declining sends a trimmed reason', async () => {
  mocked.post.mockResolvedValueOnce({
    data: {quote: {id: 'e1'}, invoice: {id: 'i1', payUrl: 'https://x'}},
  });
  const res = await approveQuote('e1', {useSavedSignature: true});
  expect(mocked.post).toHaveBeenCalledWith('/me/estimates/e1/approve', {
    useSavedSignature: true,
  });
  expect(res.invoice?.payUrl).toBe('https://x');
  mocked.post.mockResolvedValueOnce({data: {quote: {id: 'e1'}}});
  await declineQuote('e1', '   ');
  expect(mocked.post).toHaveBeenLastCalledWith('/me/estimates/e1/decline', {
    reason: undefined,
  });
});

test('admins withdraw a quote or void an invoice', async () => {
  mocked.post.mockResolvedValue({data: {quote: {}, invoice: {}}});
  await withdrawQuote('e1');
  expect(mocked.post).toHaveBeenCalledWith('/admin/estimates/e1/void');
  await voidInvoice('i/1');
  expect(mocked.post).toHaveBeenCalledWith('/admin/invoices/i%2F1/void');
});

test('money reads like a price', () => {
  expect(money(524)).toBe('$524');
  expect(money(24.5)).toBe('$24.50');
  expect(money(0.1 + 0.2)).toBe('$0.30');
});

test('the office sends on any request, by source and job', async () => {
  mocked.post.mockResolvedValue({
    data: {quote: {id: 'e2'}, invoice: {id: 'i2'}},
  });
  const items = [{description: 'Panel upgrade', qty: 1, unitPrice: 2400}];
  await sendOfficeQuote('xtm', 'q1', {items, note: 'Permit included'});
  expect(mocked.post).toHaveBeenCalledWith('/admin/documents/estimates', {
    source: 'xtm',
    jobId: 'q1',
    items,
    note: 'Permit included',
  });
  await sendOfficeInvoice('fixit', 'r9', {items});
  expect(mocked.post).toHaveBeenLastCalledWith('/admin/documents/invoices', {
    source: 'fixit',
    jobId: 'r9',
    items,
  });
});

test('a refund with no amount refunds the rest; marking paid names how', async () => {
  mocked.post.mockResolvedValue({data: {invoice: {id: 'i1'}}});
  await refundInvoice('i1');
  expect(mocked.post).toHaveBeenLastCalledWith('/admin/invoices/i1/refund', {});
  await refundInvoice('i1', {amount: 100, note: '  Returned part  '});
  expect(mocked.post).toHaveBeenLastCalledWith('/admin/invoices/i1/refund', {
    amount: 100,
    note: 'Returned part',
  });
  await markInvoicePaid('i1', 'check', ' 1042 ');
  expect(mocked.post).toHaveBeenLastCalledWith('/admin/invoices/i1/mark-paid', {
    method: 'check',
    note: '1042',
  });
  await markInvoicePaid('i1', 'cash');
  expect(mocked.post).toHaveBeenLastCalledWith('/admin/invoices/i1/mark-paid', {
    method: 'cash',
  });
});

test('a partly refunded invoice says so; a full refund reads Refunded', () => {
  const inv = {
    kind: 'invoice',
    status: 'paid',
    refunded: 100,
    refunds: [],
    paidAt: '2026-12-11T18:00:00.000Z',
    total: 524,
  } as unknown as InvoiceDoc;
  expect(docLabel(inv)).toBe('Part refunded');
  expect(docSubline(inv)).toMatch(/\$100 refunded$/);
  expect(docLabel({...inv, status: 'refunded', refunded: 524})).toBe(
    'Refunded',
  );
  expect(docLabel({...inv, refunded: 0})).toBe('Paid');
});
