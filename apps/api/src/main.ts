import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { trustedBrowserOrigins } from './auth/browser-security';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = trustedBrowserOrigins();
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allowed?: boolean) => void,
    ) => {
      callback(null, Boolean(origin && allowedOrigins.includes(origin)));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });
  app.setGlobalPrefix('api/v1');
  await app.listen(process.env.API_PORT ?? 4000);
}
void bootstrap();

