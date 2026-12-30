import { Controller, Get, Module } from '@nestjs/common';

import { ClientsIntakeModule } from './clients-intake/clients-intake.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { InvitationsModule } from './invitations/invitations.module';
import { MattersModule } from './matters/matters.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { CourtDatesModule } from './court-dates/court-dates.module';
import { DocumentsModule } from './documents/documents.module';
import { NotesModule } from './notes/notes.module';
import { NotificationsModule } from './notifications/notifications.module';
import { TasksModule } from './tasks/tasks.module';
import { TimelineModule } from './timeline/timeline.module';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [PrismaModule, AuthModule, ClientsIntakeModule, InvitationsModule, MattersModule, DashboardModule, TasksModule, CourtDatesModule, DocumentsModule, NotesModule, NotificationsModule, TimelineModule],
  controllers: [HealthController],
})
export class AppModule {}

