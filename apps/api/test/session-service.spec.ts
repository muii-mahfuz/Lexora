import { AuthSession, SessionRepository } from '../src/auth/session.repository';
import { SessionService } from '../src/auth/session.service';

describe('SessionService', () => {
  const now = Date.UTC(2026, 11, 25);
  const hour = 3600000;
  const session: AuthSession = {
    id: 'current',
    identityId: 'identity',
    lastSeenAt: new Date(now - 8 * hour + 1),
    expiresAt: new Date(now + 1),
    revokedAt: null,
  };
  const repository: jest.Mocked<SessionRepository> = {
    findSessionById: jest.fn(),
    updateLastSeen: jest.fn(),
    createSession: jest.fn(),
    revokeSession: jest.fn(),
  };
  const service = new SessionService(repository);

  beforeEach(() => {
    jest.useFakeTimers({ now });
    jest.resetAllMocks();
    repository.findSessionById.mockResolvedValue(session);
    repository.updateLastSeen.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('touches a valid session without extending its deadline', async () => {
    await expect(service.authenticate(session.id)).resolves.toBe('identity');
    expect(repository.updateLastSeen).toHaveBeenCalledWith(
      session.id, new Date(now), session.expiresAt,
    );
  });

  it('does not count a request the page made by itself as activity', async () => {
    await expect(service.authenticate(session.id, { active: false })).resolves.toBe('identity');
    expect(repository.updateLastSeen).not.toHaveBeenCalled();
    jest.setSystemTime(now + 8 * hour);
    await expect(service.authenticate(session.id, { active: false })).resolves.toBeNull();
  });

  it.each([
    null,
    { ...session, identityId: '' },
    { ...session, expiresAt: new Date(NaN) },
    { ...session, lastSeenAt: new Date(now + 1) },
    { ...session, revokedAt: new Date(now) },
    { ...session, expiresAt: new Date(now) },
    { ...session, lastSeenAt: new Date(now - 8 * hour) },
    { ...session, lastSeenAt: new Date(NaN) },
    { ...session, id: 'unrelated' },
  ])('never refreshes invalid session %#', async (row) => {
    repository.findSessionById.mockResolvedValue(row);
    await expect(service.authenticate(session.id)).resolves.toBeNull();
    expect(repository.updateLastSeen).not.toHaveBeenCalled();
  });

  it('rejects absent credentials before querying', async () => {
    await expect(service.authenticate(undefined)).resolves.toBeNull();
    expect(repository.findSessionById).not.toHaveBeenCalled();
  });

  it('fails closed if the absolute deadline passes during the activity write', async () => {
    repository.updateLastSeen.mockImplementationOnce(async () => {
      jest.advanceTimersByTime(1);
      return true;
    });
    await expect(service.authenticate(session.id)).resolves.toBeNull();
  });

  it('fails closed when the conditional activity update loses a revoke race', async () => {
    repository.updateLastSeen.mockResolvedValueOnce(false);
    await expect(service.authenticate(session.id)).resolves.toBeNull();
  });

  it('revokes only the current session and denies replay', async () => {
    const rows = new Map([
      [session.id, session],
      ['other', { ...session, id: 'other' }],
    ]);
    repository.findSessionById.mockImplementation(async (id) => rows.get(id) ?? null);
    repository.revokeSession.mockImplementation(async (id, revokedAt) => {
      const row = rows.get(id);
      if (row) {
        rows.set(id, { ...row, revokedAt });
      }
    });
    await service.logout(session.id);
    expect(repository.revokeSession).toHaveBeenCalledWith(session.id, new Date(now));
    await expect(service.authenticate(session.id)).resolves.toBeNull();
    await expect(service.authenticate('other')).resolves.toBe(session.identityId);
  });

  it('does not report success if revocation fails', async () => {
    repository.revokeSession.mockRejectedValue(new Error('Unavailable'));
    await expect(service.logout(session.id)).rejects.toThrow('Unavailable');
  });
});

