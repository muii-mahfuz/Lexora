import { Controller, Get, Module } from '@nestjs/common';

import { ClientsIntakeModule } from './clients-intake/clients-intake.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { InvitationsModule } from './invitations/invitations.module';
import { MattersModule } from './matters/matters.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { TasksModule } from './tasks/tasks.module';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [PrismaModule, AuthModule, ClientsIntakeModule, InvitationsModule, MattersModule, DashboardModule, TasksModule],
  controllers: [HealthController],
})
export class AppModule {}

