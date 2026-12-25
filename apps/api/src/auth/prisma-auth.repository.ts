import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import type {
  AuthIdentity,
  AuthRepository,
  FailedLoginResult,
} from './auth.repository';
import type { AuthSession } from './session.repository';

interface LockedIdentityRow {
  id: string;
  failed_logins: number;
  locked_until: Date | null;
}

@Injectable()
export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findIdentityByEmail(email: string): Promise<AuthIdentity | null> {
    const normalized = email.trim().toLowerCase();
    const row = await this.prisma.identity.findUnique({
      where: { email: normalized },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        failedLogins: true,
        lockedUntil: true,
      },
    });
    return row;
  }

  async registerFailedLogin(
    identityId: string,
    now: Date,
    maxAttempts: number,
    lockDurationMs: number,
  ): Promise<FailedLoginResult> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedIdentityRow[]>`
        SELECT id, failed_logins, locked_until
        FROM identity
        WHERE id = ${identityId}::uuid
        FOR UPDATE
      `;

      const current = rows[0];
      if (!current) {
        return { failedLogins: 0, lockedUntil: null };
      }

      // Preserve an active lock without resetting or shortening it.
      if (current.locked_until && current.locked_until.getTime() > now.getTime()) {
        return {
          failedLogins: current.failed_logins,
          lockedUntil: current.locked_until,
        };
      }

      // If a previous lock has expired, start a fresh failure window.
      const baseFailures =
        current.locked_until && current.locked_until.getTime() <= now.getTime()
          ? 0
          : current.failed_logins;

      const nextFailures = baseFailures + 1;
      const lockedUntil =
        nextFailures >= maxAttempts
          ? new Date(now.getTime() + lockDurationMs)
          : null;

      await tx.identity.update({
        where: { id: identityId },
        data: {
          failedLogins: nextFailures,
          lockedUntil,
        },
      });

      return { failedLogins: nextFailures, lockedUntil };
    });
  }

  async resetFailedLogins(identityId: string): Promise<void> {
    await this.prisma.identity.update({
      where: { id: identityId },
      data: {
        failedLogins: 0,
        lockedUntil: null,
      },
    });
  }

  async completeSuccessfulLogin(
    identityId: string,
    passwordHash: string,
    now: Date,
    expiresAt: Date,
  ): Promise<AuthSession | null> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{
        id: string;
        password_hash: string;
        locked_until: Date | null;
      }>>`
        SELECT id, password_hash, locked_until
        FROM identity
        WHERE id = ${identityId}::uuid
        FOR UPDATE
      `;
      const current = rows[0];
      if (!current || current.password_hash !== passwordHash ||
          (current.locked_until && current.locked_until.getTime() > now.getTime())) {
        return null;
      }

      await tx.identity.update({
        where: { id: identityId },
        data: { failedLogins: 0, lockedUntil: null },
      });
      return tx.session.create({
        data: { identityId, expiresAt, lastSeenAt: now },
        select: { id: true, identityId: true, expiresAt: true, lastSeenAt: true, revokedAt: true },
      });
    });
  }
}

