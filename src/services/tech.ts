import {api} from '@/lib/api';
import type {CompleteJobInput, Job} from '@/types/models';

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

export async function completeJob(
  id: string,
  input: CompleteJobInput,
): Promise<Job> {
  const {data} = await api.post<{job: Job}>(`/tech/jobs/${id}/complete`, input);
  return data.job;
}
