export interface AuthIdentity {
  id: string;
  email: string;
  passwordHash: string;
  failedLogins: number;
  lockedUntil: Date | null;
}

export interface FailedLoginResult {
  failedLogins: number;
  lockedUntil: Date | null;
}

export interface AuthRepository {
  findIdentityByEmail(email: string): Promise<AuthIdentity | null>;

  registerFailedLogin(
    identityId: string,
    now: Date,
    maxAttempts: number,
    lockDurationMs: number,
  ): Promise<FailedLoginResult>;

  resetFailedLogins(identityId: string): Promise<void>;
}

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');
