export interface AuthSession {
  id: string;
  identityId: string;
  expiresAt: Date;
  lastSeenAt: Date;
  revokedAt: Date | null;
}

export interface SessionRepository {
  createSession(
    identityId: string,
    expiresAt: Date,
    lastSeenAt: Date,
  ): Promise<AuthSession>;

  findSessionById(sessionId: string): Promise<AuthSession | null>;

  updateLastSeen(
    sessionId: string,
    lastSeenAt: Date,
    expiresAt: Date,
  ): Promise<boolean>;

  revokeSession(sessionId: string, revokedAt: Date): Promise<void>;
}

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');

