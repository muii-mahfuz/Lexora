import { Inject, Injectable } from '@nestjs/common';

import { SESSION_IDLE_TIMEOUT_MS } from './auth.service';
import { SESSION_REPOSITORY, SessionRepository } from './session.repository';

@Injectable()
export class SessionService {
  constructor(
    @Inject(SESSION_REPOSITORY)
    private readonly sessions: SessionRepository,
  ) {}

  async logout(sessionId: string): Promise<void> {
    await this.sessions.revokeSession(sessionId, new Date());
  }

  /** `active: false` is for a request that the page makes by itself. It does not keep an unattended session open. */
  async authenticate(sessionId: string | undefined, { active = true }: { active?: boolean } = {}): Promise<string | null> {
    if (!sessionId) {
      return null;
    }

    const session = await this.sessions.findSessionById(sessionId);
    const now = new Date();
    if (!session || !session.identityId || session.id !== sessionId || session.revokedAt !== null) {
      return null;
    }

    const idleMs = now.getTime() - session.lastSeenAt.getTime();
    if (!(idleMs >= 0 && idleMs < SESSION_IDLE_TIMEOUT_MS && now < session.expiresAt)) {
      return null;
    }

    if (!active) return session.identityId;
    // Activity must never slide the absolute deadline set at login.
    const touched = await this.sessions.updateLastSeen(sessionId, now, session.expiresAt);
    return touched && new Date() < session.expiresAt ? session.identityId : null;
  }
}

