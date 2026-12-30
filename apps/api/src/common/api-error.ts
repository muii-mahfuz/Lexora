import type { ApiError } from '@lexora/shared';

export function apiError(code: string, message: string, requestId: string, fields?: Record<string, string>): ApiError {
  return { code, message, ...(fields ? { fields } : {}), requestId };
}
