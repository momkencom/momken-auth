import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix('v1');
  await app.listen(Number(process.env.PORT ?? 3000), '127.0.0.1');
}

await bootstrap();
