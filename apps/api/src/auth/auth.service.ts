import { randomBytes } from 'node:crypto';

import {
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import {
  AUTH_REPOSITORY,
  AuthRepository,
} from './auth.repository';
import {
  SESSION_REPOSITORY,
  SessionRepository,
} from './session.repository';
import { PasswordService } from './password.service';

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
export const SESSION_IDLE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
export const SESSION_MAX_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

export interface LoginResult {
  sessionId: string;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    @Inject(AUTH_REPOSITORY)
    private readonly authRepository: AuthRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: SessionRepository,
    private readonly passwordService: PasswordService,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const identity =
      await this.authRepository.findIdentityByEmail(normalizedEmail);

    const now = new Date();

    if (!identity || (identity.lockedUntil && identity.lockedUntil > now)) {
      // Keep the expensive verification step even when login is disallowed.
      this.dummyHash ??= this.passwordService.hashPassword(
        randomBytes(32).toString('hex'),
      );
      await this.passwordService.verifyPassword(await this.dummyHash, password);
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordMatches = await this.passwordService.verifyPassword(
      identity.passwordHash,
      password,
    );

    if (!passwordMatches) {
      await this.authRepository.registerFailedLogin(
        identity.id,
        new Date(),
        MAX_LOGIN_ATTEMPTS,
        LOCKOUT_DURATION_MS,
      );

      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    // Verification can overlap a lockout or credential change. The real store
    // must also enforce these checks atomically with reset and issuance.
    const current = await this.authRepository.findIdentityByEmail(normalizedEmail);
    if (!current || current.id !== identity.id ||
        current.passwordHash !== identity.passwordHash ||
        (current.lockedUntil && !(current.lockedUntil <= new Date()))) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }
    await this.authRepository.resetFailedLogins(identity.id);

    const expiresAt = new Date(now.getTime() + SESSION_MAX_LIFETIME_MS);

    const session = await this.sessionRepository.createSession(
      identity.id,
      expiresAt,
      now,
    );

    return {
      sessionId: session.id,
      expiresAt: session.expiresAt,
    };
  }
}
