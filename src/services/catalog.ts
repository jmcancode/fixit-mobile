import {api} from '@/lib/api';
import type {Content} from '@/types/models';

/** GET /v1/content — everything the owner can edit in Firestore, in one call. */
export async function getContent(): Promise<Content> {
  const {data} = await api.get<{content: Content}>('/content');
  return data.content;
}
