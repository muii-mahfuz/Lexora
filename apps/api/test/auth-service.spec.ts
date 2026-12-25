import {
  AuthIdentity,
  AuthRepository,
  FailedLoginResult,
} from '../src/auth/auth.repository';
import {
  AuthSession,
  SessionRepository,
} from '../src/auth/session.repository';
import {
  AuthService,
  LOCKOUT_DURATION_MS,
  MAX_LOGIN_ATTEMPTS,
  SESSION_MAX_LIFETIME_MS,
} from '../src/auth/auth.service';
import { PasswordService } from '../src/auth/password.service';

class FakeAuthRepository implements AuthRepository {
  identity: AuthIdentity | null = null;
  resetCount = 0;

  constructor(private readonly sessions: FakeSessionRepository) {}

  async findIdentityByEmail(email: string): Promise<AuthIdentity | null> {
    if (this.identity?.email === email) {
      return this.identity;
    }
    return null;
  }

  async registerFailedLogin(
    identityId: string,
    now: Date,
    maxAttempts: number,
    lockDurationMs: number,
  ): Promise<FailedLoginResult> {
    if (!this.identity || this.identity.id !== identityId) {
      throw new Error('Identity not found');
    }

    const priorLock = this.identity.lockedUntil;
    if (priorLock && priorLock > now) {
      return { failedLogins: this.identity.failedLogins, lockedUntil: priorLock };
    }
    const failedLogins = priorLock ? 1 : this.identity.failedLogins + 1;
    const lockedUntil =
      failedLogins >= maxAttempts
        ? new Date(now.getTime() + lockDurationMs)
        : null;

    this.identity = {
      ...this.identity,
      failedLogins,
      lockedUntil,
    };

    return { failedLogins, lockedUntil };
  }

  async resetFailedLogins(identityId: string): Promise<void> {
    if (this.identity?.id === identityId) {
      this.identity = {
        ...this.identity,
        failedLogins: 0,
        lockedUntil: null,
      };
      this.resetCount += 1;
    }
  }

  async completeSuccessfulLogin(
    identityId: string,
    passwordHash: string,
    now: Date,
    expiresAt: Date,
  ): Promise<AuthSession | null> {
    const current = this.identity;
    if (!current || current.id !== identityId || current.passwordHash !== passwordHash ||
        (current.lockedUntil && current.lockedUntil > now)) return null;
    this.identity = { ...current, failedLogins: 0, lockedUntil: null };
    this.resetCount += 1;
    return this.sessions.createSession(identityId, expiresAt, now);
  }
}

class FakeSessionRepository implements SessionRepository {
  sessions: AuthSession[] = [];

  async createSession(
    identityId: string,
    expiresAt: Date,
    lastSeenAt: Date,
  ): Promise<AuthSession> {
    const session: AuthSession = {
      id: 'test-session-id',
      identityId,
      expiresAt,
      lastSeenAt,
      revokedAt: null,
    };

    this.sessions.push(session);
    return session;
  }

  async findSessionById(sessionId: string): Promise<AuthSession | null> {
    return this.sessions.find((session) => session.id === sessionId) ?? null;
  }

  async updateLastSeen(
    sessionId: string,
    lastSeenAt: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    const updated = this.sessions.some((session) => session.id === sessionId);
    this.sessions = this.sessions.map((session) => session.id === sessionId
      ? { ...session, lastSeenAt, expiresAt }
      : session);
    return updated;
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<void> {
    this.sessions = this.sessions.map((session) =>
      session.id === sessionId ? { ...session, revokedAt } : session,
    );
  }
}

describe('AuthService', () => {
  let authRepository: FakeAuthRepository;
  let sessionRepository: FakeSessionRepository;
  let passwordService: PasswordService;
  let service: AuthService;

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-25T10:00:00.000Z'));

    sessionRepository = new FakeSessionRepository();
    authRepository = new FakeAuthRepository(sessionRepository);
    passwordService = new PasswordService();

    const passwordHash = await passwordService.hashPassword(
      'SecurePassword123',
    );

    authRepository.identity = {
      id: 'identity-1',
      email: 'user@example.com',
      passwordHash,
      failedLogins: 0,
      lockedUntil: null,
    };

    service = new AuthService(authRepository, passwordService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts a new failure window exactly at expiry without a separate reset', async () => {
    const identity = authRepository.identity;
    if (!identity) {
      throw new Error('Missing fixture');
    }
    authRepository.identity = { ...identity, lockedUntil: new Date(), failedLogins: 5 };
    await expect(service.login(identity.email, 'incorrect'))
      .rejects.toThrow('Invalid email or password.');
    expect(authRepository.identity).toMatchObject({ failedLogins: 1, lockedUntil: null });
    expect(authRepository.resetCount).toBe(0);
  });

  it('sends each overlapping failure to the atomic counter and never extends a lock', async () => {
    jest.spyOn(passwordService, 'verifyPassword').mockResolvedValue(false);
    await Promise.all(Array.from({ length: 6 }, async () => {
      await expect(service.login('user@example.com', 'incorrect'))
        .rejects.toThrow('Invalid email or password.');
    }));
    const until = new Date(Date.now() + LOCKOUT_DURATION_MS);
    jest.advanceTimersByTime(LOCKOUT_DURATION_MS - 1);
    await expect(service.login('user@example.com', 'incorrect'))
      .rejects.toThrow('Invalid email or password.');
    expect(authRepository.identity).toMatchObject({ failedLogins: 5, lockedUntil: until });
    expect(sessionRepository.sessions).toHaveLength(0);
  });

  it.each(['locked', 'changed', 'removed'])(
    'denies a credential that was %s during verification', async (change) => {
      const identity = authRepository.identity;
      if (!identity) {
        throw new Error('Missing fixture');
      }
      jest.spyOn(passwordService, 'verifyPassword').mockImplementationOnce(async () => {
        if (change === 'removed') {
          authRepository.identity = null;
        } else if (change === 'locked') {
          authRepository.identity = { ...identity, lockedUntil: new Date(Date.now() + 1) };
        } else {
          authRepository.identity = { ...identity, passwordHash: 'changed' };
        }
        return true;
      });
      await expect(service.login(identity.email, 'input'))
        .rejects.toThrow('Invalid email or password.');
      expect(authRepository.resetCount).toBe(0);
      expect(sessionRepository.sessions).toHaveLength(0);
    },
  );

  it('should normalize email and create a session on successful login', async () => {
    const result = await service.login(
      ' USER@EXAMPLE.COM ',
      'SecurePassword123',
    );

    expect(result.sessionId).toBe('test-session-id');
    expect(result.expiresAt.getTime()).toBe(
      Date.now() + SESSION_MAX_LIFETIME_MS,
    );
    expect(sessionRepository.sessions).toHaveLength(1);
    expect(authRepository.identity?.failedLogins).toBe(0);
  });

  it('should reject an incorrect password', async () => {
    await expect(
      service.login('user@example.com', 'WrongPassword123'),
    ).rejects.toThrow('Invalid email or password.');

    expect(sessionRepository.sessions).toHaveLength(0);
    expect(authRepository.identity?.failedLogins).toBe(1);
  });

  it('should reject an unknown email', async () => {
    const verify = jest.spyOn(passwordService, 'verifyPassword');
    await expect(
      service.login('unknown@example.com', 'SecurePassword123'),
    ).rejects.toThrow('Invalid email or password.');

    expect(sessionRepository.sessions).toHaveLength(0);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(authRepository.identity?.failedLogins).toBe(0);
  });

  it('does not trim a submitted password', async () => {
    await expect(service.login('user@example.com', ' SecurePassword123 '))
      .rejects.toThrow('Invalid email or password.');
    expect(sessionRepository.sessions).toHaveLength(0);
  });

  it('should lock the account after five failed attempts', async () => {
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt += 1) {
      await expect(
        service.login('user@example.com', 'WrongPassword123'),
      ).rejects.toThrow('Invalid email or password.');
    }

    expect(authRepository.identity?.failedLogins).toBe(5);
    expect(authRepository.identity?.lockedUntil?.getTime()).toBe(
      Date.now() + LOCKOUT_DURATION_MS,
    );

    await expect(
      service.login('user@example.com', 'SecurePassword123'),
    ).rejects.toThrow('Invalid email or password.');

    expect(sessionRepository.sessions).toHaveLength(0);
  });

  it('should allow login after the lockout period expires', async () => {
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt += 1) {
      await expect(
        service.login('user@example.com', 'WrongPassword123'),
      ).rejects.toThrow('Invalid email or password.');
    }

    jest.advanceTimersByTime(LOCKOUT_DURATION_MS + 1);

    const result = await service.login(
      'user@example.com',
      'SecurePassword123',
    );

    expect(result.sessionId).toBe('test-session-id');
    expect(authRepository.identity?.failedLogins).toBe(0);
  });
});

