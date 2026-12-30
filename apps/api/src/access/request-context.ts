import type { Actor } from './access-policy';

export interface RequestAuthContext {
  sessionIdentityId: string | null;
  sessionId?: string;
  actor: Actor | null;
  requestId?: string;
}

/** Turns a request into the signed-in person and their Active membership in the requested firm. */
export interface RequestContextResolver {
  resolve(request: unknown, organizationId: string): Promise<RequestAuthContext>;
}

export const REQUEST_CONTEXT_RESOLVER = Symbol('REQUEST_CONTEXT_RESOLVER');
