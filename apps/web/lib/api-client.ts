export function getUserErrorMessage(
  status: number | undefined,
  fallbackMessage?: string,
): string {
  if (status === 401) {
    return fallbackMessage || 'Your session has expired or you are not signed in. Please sign in and try again.';
  }
  if (status === 403) {
    return fallbackMessage || 'You do not have permission to access this firm or perform this action.';
  }
  if (status === 404) {
    return fallbackMessage || 'The requested record could not be found.';
  }
  if (status === 409) {
    return (
      fallbackMessage ||
      'This record changed state before your action completed. Refresh and try again.'
    );
  }
  return fallbackMessage || 'Something went wrong. Please try again.';
}


export interface ApiClientErrorShape {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
  requestId?: string;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;
  readonly requestId?: string;

  constructor(shape: ApiClientErrorShape) {
    super(getUserErrorMessage(shape.status, shape.message));
    this.name = 'ApiClientError';
    this.status = shape.status;
    this.code = shape.code;
    this.fields = shape.fields;
    this.requestId = shape.requestId;
  }
}

interface NestErrorEnvelope {
  code?: unknown;
  message?: unknown;
  fields?: unknown;
  requestId?: unknown;
}

function asStringRecord(value: unknown): Record<string, string> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(value)) {
    if (typeof val === 'string') {
      result[key] = val;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function parseApiError(status: number, payload: unknown): ApiClientError {
  const envelope: NestErrorEnvelope =
    typeof payload === 'object' && payload !== null
      ? (payload as NestErrorEnvelope)
      : {};

  // Handle NestJS wrapping ApiError inside `message` or directly at top level.
  const nested =
    typeof envelope.message === 'object' && envelope.message !== null
      ? (envelope.message as NestErrorEnvelope)
      : envelope;

  const code = typeof nested.code === 'string' ? nested.code : `HTTP_${status}`;
  const message =
    typeof nested.message === 'string' ? nested.message : undefined;
  const fields = asStringRecord(nested.fields);
  const requestId =
    typeof nested.requestId === 'string' ? nested.requestId : undefined;

  return new ApiClientError({
    status,
    code,
    message: getUserErrorMessage(status, message),
    fields,
    requestId,
  });
}

export async function requestJson<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Check your connection and try again.',
    });
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw parseApiError(response.status, payload);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

