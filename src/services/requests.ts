import {api} from '@/lib/api';
import type {FixRequest, NewRequestInput} from '@/types/models';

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
