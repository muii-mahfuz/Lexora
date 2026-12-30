import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';
import { CasesController } from './cases.controller';
import { CasesService } from './cases.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [AccessModule],
  controllers: [CasesController, EventsController],
  providers: [CasesService, EventsService],
})
export class CourtDatesModule {}
