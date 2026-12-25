import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { ClientsIntakeController } from './clients-intake.controller';
import { ClientsIntakeService } from './clients-intake.service';

@Module({
  imports: [AuthModule],
  controllers: [ClientsIntakeController],
  providers: [ClientsIntakeService],
  exports: [ClientsIntakeService],
})
export class ClientsIntakeModule {}

