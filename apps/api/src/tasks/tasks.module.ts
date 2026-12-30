import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';
import { FirmTasksController } from './firm-tasks.controller';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [AccessModule],
  controllers: [TasksController, FirmTasksController],
  providers: [TasksService],
})
export class TasksModule {}
