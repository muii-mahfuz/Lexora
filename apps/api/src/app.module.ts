import { Controller, Get, Module } from '@nestjs/common';

import { ClientsIntakeModule } from './clients-intake/clients-intake.module';
import { PrismaModule } from './common/prisma/prisma.module';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [PrismaModule, ClientsIntakeModule],
  controllers: [HealthController],
})
export class AppModule {}
