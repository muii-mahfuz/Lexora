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
import { PasswordService } from './password.service';

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
export const SESSION_IDLE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
export const SESSION_MAX_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

export interface LoginResult {
  identityId: string;
  sessionId: string;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    @Inject(AUTH_REPOSITORY)
    private readonly authRepository: AuthRepository,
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

    const expiresAt = new Date(now.getTime() + SESSION_MAX_LIFETIME_MS);
    const session = await this.authRepository.completeSuccessfulLogin(
      identity.id,
      identity.passwordHash,
      now,
      expiresAt,
    );
    if (!session) throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);

    return {
      identityId: session.identityId,
      sessionId: session.id,
      expiresAt: session.expiresAt,
    };
  }
}

