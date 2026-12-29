import type { ApiErrorBody } from '../types/auth';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export interface ExistingArtistHint {
  id: string;
  artistId: string;
  fullName: string;
  phoneNumber: string;
  preferredGenre: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Array<{ field: string; message: string }>;
  existingArtist?: ExistingArtistHint;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Array<{ field: string; message: string }>,
    existingArtist?: ExistingArtistHint
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.existingArtist = existingArtist;
  }
}

let onUnauthorizedCallback: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorizedCallback = handler;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRedirect?: boolean;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, headers, skipAuthRedirect = false, ...rest } = options;

  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...rest,
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const errBody = payload as (ApiErrorBody & {
      error: ApiErrorBody['error'] & { existingArtist?: ExistingArtistHint };
    }) | null;
    const message =
      errBody?.error?.message ||
      (response.status === 503
        ? 'Database connection is unavailable. Please configure MongoDB Atlas and try again.'
        : 'Unable to complete the request. Please try again.');
    const code = errBody?.error?.code || 'REQUEST_FAILED';

    if (response.status === 401 && !skipAuthRedirect && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }

    throw new ApiError(
      message,
      response.status,
      code,
      errBody?.error?.details,
      errBody?.error?.existingArtist
    );
  }

  return payload as T;
}
