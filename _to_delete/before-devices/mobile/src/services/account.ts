import {api} from '@/lib/api';
import type {ProfilePatch, UserProfile} from '@/types/models';

/** GET /v1/me — creates the profile on first call. */
export async function getMe(): Promise<UserProfile> {
  const {data} = await api.get<{user: UserProfile}>('/me');
  return data.user;
}

/** PATCH /v1/me — roles can't be set from here; the server ignores them. */
export async function updateMe(patch: ProfilePatch): Promise<UserProfile> {
  const {data} = await api.patch<{user: UserProfile}>('/me', patch);
  return data.user;
}

/**
 * DELETE /v1/me — deletes the profile, every request and photo, then the login
 * (shared with xtm-construction.com). The caller signs out afterwards.
 */
export async function deleteAccount(): Promise<void> {
  await api.delete('/me');
}
