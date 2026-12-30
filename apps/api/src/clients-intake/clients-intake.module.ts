import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';

import { ClientsIntakeController } from './clients-intake.controller';
import { ClientsIntakeService } from './clients-intake.service';

@Module({
  imports: [AccessModule],
  controllers: [ClientsIntakeController],
  providers: [ClientsIntakeService],
  exports: [ClientsIntakeService],
})
export class ClientsIntakeModule {}

