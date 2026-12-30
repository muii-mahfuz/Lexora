import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';
import { CalendarController } from './calendar.controller';
import { CasesController } from './cases.controller';
import { CasesService } from './cases.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [AccessModule],
  controllers: [CalendarController, CasesController, EventsController],
  providers: [CasesService, EventsService],
})
export class CourtDatesModule {}
