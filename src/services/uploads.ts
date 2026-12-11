import {api} from '@/lib/api';

export type UploadPurpose = 'request' | 'tech';

export interface LocalPhoto {
  uri: string;
  type?: string; // mime type from the picker
}

const ALLOWED = ['image/jpeg', 'image/png', 'image/heic'];

/** Same cap the server signs into the upload URL (10 MB). */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

interface SignedUpload {
  uploadUrl: string;
  path: string;
  contentType: string;
  // Headers the signature covers, including the size range. Sending anything
  // different makes Cloud Storage refuse the upload.
  headers?: Record<string, string>;
  maxBytes?: number;
}

/**
 * Photos never go through the API body. Ask fixit-server for a short-lived
 * signed URL, PUT the file straight to Cloud Storage, and return the storage
 * path to send with the request or visit report.
 */
export async function uploadPhoto(
  photo: LocalPhoto,
  purpose: UploadPurpose,
): Promise<string> {
  const contentType = ALLOWED.includes(photo.type ?? '')
    ? (photo.type as string)
    : 'image/jpeg';

  const file = await fetch(photo.uri);
  const blob = await file.blob();
  const limit = MAX_PHOTO_BYTES;
  if (blob.size > limit) {
    throw new Error(
      'That photo is over 10 MB. Pick a smaller one or take a new photo.',
    );
  }

  const {data} = await api.post<{upload: SignedUpload}>('/uploads/photo', {
    contentType,
    purpose,
  });
  const up = data.upload;
  if (up.maxBytes && blob.size > up.maxBytes) {
    throw new Error('That photo is too large to upload.');
  }

  const put = await fetch(up.uploadUrl, {
    method: 'PUT',
    headers: up.headers ?? {'Content-Type': contentType},
    body: blob,
  });
  if (!put.ok) throw new Error(`Photo upload failed (${put.status})`);
  return up.path;
}

/** Upload in order; one failure fails the batch so nothing half-saves. */
export async function uploadPhotos(
  photos: LocalPhoto[],
  purpose: UploadPurpose,
): Promise<string[]> {
  const paths: string[] = [];
  for (const p of photos) paths.push(await uploadPhoto(p, purpose));
  return paths;
}
