import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { apiError } from './api-error';
import { isUuid } from './uuid';

/** A 400 that names each field to fix. */
export function invalid(fields: Record<string, string>, requestId: string): never {
  throw new BadRequestException(apiError('VALIDATION_ERROR', Object.values(fields)[0] ?? 'Check the form and try again.', requestId, fields));
}

export function missing(what: string, requestId: string): never {
  throw new NotFoundException(apiError('NOT_FOUND', `${what} not found`, requestId));
}

export function conflict(code: string, message: string, requestId: string): never {
  throw new ConflictException(apiError(code, message, requestId));
}

/** PostgreSQL fails on a malformed ID, so answer 404 before it gets there. */
export function recordId(value: string, what: string, requestId: string): string {
  return isUuid(value) ? value : missing(what, requestId);
}
