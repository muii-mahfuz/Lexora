import { Module } from '@nestjs/common';

import {
  REQUEST_CONTEXT_RESOLVER,
} from '../clients-intake/clients-intake.controller';
import { AuthController } from './auth.controller';
import { AuthContextService } from './auth-context.service';
import { AuthRequestContextResolver } from './auth-request-context.resolver';
import { AUTH_REPOSITORY } from './auth.repository';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { PrismaAuthRepository } from './prisma-auth.repository';
import { PrismaSessionRepository } from './prisma-session.repository';
import { SESSION_REPOSITORY } from './session.repository';
import { SessionService } from './session.service';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthContextService,
    AuthRequestContextResolver,
    PasswordService,
    SessionService,
    PrismaAuthRepository,
    PrismaSessionRepository,
    { provide: AUTH_REPOSITORY, useExisting: PrismaAuthRepository },
    { provide: SESSION_REPOSITORY, useExisting: PrismaSessionRepository },
    { provide: REQUEST_CONTEXT_RESOLVER, useExisting: AuthRequestContextResolver },
  ],
  exports: [AuthContextService, PasswordService, SessionService, REQUEST_CONTEXT_RESOLVER],
})
export class AuthModule {}
