import type { Role } from '@lexora/shared';
import { requestJson } from './api-client';

export interface SafeAuthContext {
  identity: { id: string; fullName: string; email: string };
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    membershipId: string;
    role: Role;
    permissions: string[];
  }>;
}

export function login(email: string, password: string): Promise<SafeAuthContext> {
  return requestJson<SafeAuthContext>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function getCurrentUser(): Promise<SafeAuthContext> {
  return requestJson<SafeAuthContext>('/api/v1/me');
}

export function logout(): Promise<void> {
  return requestJson<void>('/api/v1/auth/logout', { method: 'POST' });
}
