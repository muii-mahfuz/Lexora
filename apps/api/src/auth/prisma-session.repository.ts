import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import type { AuthSession, SessionRepository } from './session.repository';

@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createSession(
    identityId: string,
    expiresAt: Date,
    lastSeenAt: Date,
  ): Promise<AuthSession> {
    return this.prisma.session.create({
      data: {
        identityId,
        expiresAt,
        lastSeenAt,
      },
      select: {
        id: true,
        identityId: true,
        expiresAt: true,
        lastSeenAt: true,
        revokedAt: true,
      },
    });
  }

  async findSessionById(sessionId: string): Promise<AuthSession | null> {
    return this.prisma.session.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        identityId: true,
        expiresAt: true,
        lastSeenAt: true,
        revokedAt: true,
      },
    });
  }

  async updateLastSeen(
    sessionId: string,
    lastSeenAt: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    // Conditional update prevents reviving an expired or revoked session.
    const updated = await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        revokedAt: null,
        expiresAt: { gt: lastSeenAt },
      },
      data: {
        lastSeenAt,
        expiresAt,
      },
    });
    return updated.count === 1;
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        revokedAt: null,
      },
      data: {
        revokedAt,
      },
    });
  }
}

