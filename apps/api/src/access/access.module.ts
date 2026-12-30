import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { AccessGuard } from './access-guard';

@Module({
  imports: [AuthModule],
  providers: [AccessGuard],
  exports: [AccessGuard],
})
export class AccessModule {}
