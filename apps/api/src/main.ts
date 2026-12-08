import 'dotenv/config';
import 'reflect-metadata';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { validateEncryptionKey } from './auth/secret-vault.js';
import { resolveListenHost } from './server-host.js';

async function bootstrap(): Promise<void> {
  if (process.env.NODE_ENV === 'production') validateEncryptionKey();
  const app = await NestFactory.create(AppModule);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      xFrameOptions: false,
      strictTransportSecurity:
        process.env.NODE_ENV === 'production'
          ? { maxAge: 15_552_000, includeSubDomains: false, preload: false }
          : false,
    }),
  );
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.path.startsWith('/v1/auth')) {
      response.setHeader('Cache-Control', 'no-store');
    }
    next();
  });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.enableShutdownHooks();
  app.setGlobalPrefix('v1', { exclude: ['/'] });
  await app.listen(Number(process.env.PORT ?? 3000), resolveListenHost());
}

await bootstrap();
