import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';
import { TimelineController } from './timeline.controller';
import { TimelineService } from './timeline.service';

@Module({
  imports: [AccessModule],
  controllers: [TimelineController],
  providers: [TimelineService],
})
export class TimelineModule {}
