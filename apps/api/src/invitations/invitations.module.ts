import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';
import { AuthModule } from '../auth/auth.module';
import { InvitationsController } from './invitations.controller';
import { LocalInvitationDelivery } from './invitation-delivery';
import { InvitationsService } from './invitations.service';

@Module({
  imports: [AccessModule, AuthModule],
  controllers: [InvitationsController],
  providers: [LocalInvitationDelivery, InvitationsService],
})
export class InvitationsModule {}
