import {api} from '@/lib/api';
import type {
  CompleteJobInput,
  DocLineInput,
  InvoiceDoc,
  Job,
  JobDocuments,
  JobPricing,
  QuoteDoc,
} from '@/types/models';

export async function listJobs(): Promise<Job[]> {
  const {data} = await api.get<{jobs: Job[]}>('/tech/jobs');
  return data.jobs;
}

export async function getJob(id: string): Promise<Job> {
  const {data} = await api.get<{job: Job}>(`/tech/jobs/${id}`);
  return data.job;
}

export async function markOnTheWay(id: string): Promise<Job> {
  const {data} = await api.post<{job: Job}>(`/tech/jobs/${id}/on-the-way`);
  return data.job;
}

/** Before photos, saved the moment they're taken. Sending more adds to them. */
export async function startJob(
  id: string,
  beforePhotos: string[],
): Promise<Job> {
  const {data} = await api.post<{job: Job}>(`/tech/jobs/${id}/start`, {
    beforePhotos,
  });
  return data.job;
}

export async function completeJob(
  id: string,
  input: CompleteJobInput,
): Promise<Job> {
  const {data} = await api.post<{job: Job}>(`/tech/jobs/${id}/complete`, input);
  return data.job;
}

/* Quotes and invoices: the crew member on the job prices it and sends it. */

export async function getJobDocuments(
  jobId: string,
): Promise<JobDocuments & {pricing: JobPricing}> {
  const {data} = await api.get<JobDocuments & {pricing: JobPricing}>(
    `/tech/jobs/${jobId}/documents`,
  );
  return data;
}

export async function sendQuote(
  jobId: string,
  input: {items: DocLineInput[]; note?: string},
): Promise<QuoteDoc> {
  const {data} = await api.post<{quote: QuoteDoc}>(
    `/tech/jobs/${jobId}/estimates`,
    input,
  );
  return data.quote;
}

export async function sendInvoice(
  jobId: string,
  input: {items: DocLineInput[]; note?: string},
): Promise<InvoiceDoc> {
  const {data} = await api.post<{invoice: InvoiceDoc}>(
    `/tech/jobs/${jobId}/invoices`,
    input,
  );
  return data.invoice;
}
