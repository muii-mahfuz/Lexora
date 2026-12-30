import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module';
import { NotesController } from './notes.controller';
import { NotesService } from './notes.service';

@Module({
  imports: [AccessModule],
  controllers: [NotesController],
  providers: [NotesService],
})
export class NotesModule {}
