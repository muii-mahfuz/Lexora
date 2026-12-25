import { Module } from '@nestjs/common';

import {
  ClientsIntakeController,
  REQUEST_CONTEXT_RESOLVER,
  RequestContextResolver,
} from './clients-intake.controller';
import { ClientsIntakeService } from './clients-intake.service';

// Fail-closed default until M1's approved session/cookie middleware is wired in.
const failClosedResolver: RequestContextResolver = {
  async resolve() {
    return {
      sessionIdentityId: null,
      actor: null,
    };
  },
};

@Module({
  controllers: [ClientsIntakeController],
  providers: [
    ClientsIntakeService,
    {
      provide: REQUEST_CONTEXT_RESOLVER,
      useValue: failClosedResolver,
    },
  ],
  exports: [ClientsIntakeService],
})
export class ClientsIntakeModule {}
